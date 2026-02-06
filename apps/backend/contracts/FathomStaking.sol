// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title FathomStaking
 * @notice Time-locked staking for governance and fee distribution
 * @dev Longer locks = higher multiplier for voting power and fee share
 */
contract FathomStaking is Initializable, OwnableUpgradeable, UUPSUpgradeable, ReentrancyGuardUpgradeable {

    // ============ State Variables ============

    IERC20 public fathomToken;
    IERC20 public wethToken; // WETH for fee rewards
    address public treasury;
    address public constant BURN_ADDRESS = 0x000000000000000000000000000000000000dEaD;

    // Lock periods (in seconds)
    uint256 public constant LOCK_1_DAY = 1 days;
    uint256 public constant LOCK_3_DAYS = 3 days;
    uint256 public constant LOCK_7_DAYS = 7 days;
    uint256 public constant LOCK_14_DAYS = 14 days;
    uint256 public constant LOCK_30_DAYS = 30 days;

    // Multipliers (scaled by 100, so 100 = 1x, 200 = 2x)
    uint256 public constant MULTIPLIER_1_DAY = 100;     // 1.0x
    uint256 public constant MULTIPLIER_3_DAYS = 110;    // 1.1x
    uint256 public constant MULTIPLIER_7_DAYS = 130;    // 1.3x
    uint256 public constant MULTIPLIER_14_DAYS = 160;   // 1.6x
    uint256 public constant MULTIPLIER_30_DAYS = 200;   // 2.0x

    // Fee distribution percentages (in basis points)
    uint256 public stakerFeePercent;
    uint256 public treasuryFeePercent;
    uint256 public burnFeePercent;

    // Total weighted stake (stake amount × multiplier)
    uint256 public totalWeightedStake;

    // Unclaimed fees accumulated (in WETH)
    uint256 public unclaimedFees;

    // Fee per weighted stake unit (scaled by 1e18) - tracks WETH rewards
    uint256 public feePerWeightedStake;

    struct Stake {
        uint256 amount;           // FTHM staked
        uint256 lockPeriod;       // Lock duration in seconds
        uint256 unlockTime;       // When stake can be withdrawn
        uint256 multiplier;       // Voting/reward multiplier (scaled by 100)
        uint256 weightedAmount;   // amount × multiplier / 100
        uint256 feeDebt;          // Used for fee distribution accounting
    }

    // user => Stake[]
    mapping(address => Stake[]) public userStakes;

    // Total staked by user (actual FTHM, not weighted)
    mapping(address => uint256) public totalStaked;

    // ============ Events ============

    event Staked(
        address indexed user,
        uint256 indexed stakeIndex,
        uint256 amount,
        uint256 lockPeriod,
        uint256 multiplier,
        uint256 unlockTime
    );

    event Unstaked(
        address indexed user,
        uint256 indexed stakeIndex,
        uint256 amount
    );

    event FeesDistributed(
        uint256 totalFees,
        uint256 toStakers,
        uint256 toTreasury,
        uint256 toBurn
    );

    event FeesDistributedWETH(
        uint256 totalFees,
        uint256 toStakers,
        uint256 toTreasury,
        uint256 toBurn
    );

    event FeesClaimed(address indexed user, uint256 amount);

    event ParametersUpdated(
        uint256 stakerPercent,
        uint256 treasuryPercent,
        uint256 burnPercent
    );

    event TreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);

    // ============ Initialization ============

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(
        address _fathomToken,
        address _treasury,
        address _wethToken
    ) public initializer {
        __Ownable_init(msg.sender);
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();

        require(_fathomToken != address(0), "Invalid token");
        require(_treasury != address(0), "Invalid treasury");
        require(_wethToken != address(0), "Invalid WETH token");

        fathomToken = IERC20(_fathomToken);
        // WETH on Base: 0x4200000000000000000000000000000000000006
        // Can be configured for different networks or testing
        wethToken = IERC20(_wethToken);
        treasury = _treasury;

        // Initialize fee percentages
        stakerFeePercent = 6000;  // 60%
        treasuryFeePercent = 2500; // 25%
        burnFeePercent = 1500;     // 15%
    }

    // ============ Staking Functions ============

    // Minimum stake amount to prevent dust attacks (1 FTHM)
    uint256 public constant MIN_STAKE_AMOUNT = 1e18;

    /**
     * @notice Stake FTHM tokens with time lock
     * @param amount Amount to stake (minimum 1 FTHM)
     * @param lockPeriod Lock duration (1, 3, 7, 14, or 30 days)
     */
    function stake(uint256 amount, uint256 lockPeriod) external virtual nonReentrant {
        require(amount >= MIN_STAKE_AMOUNT, "Amount below minimum");
        require(
            lockPeriod == LOCK_1_DAY ||
            lockPeriod == LOCK_3_DAYS ||
            lockPeriod == LOCK_7_DAYS ||
            lockPeriod == LOCK_14_DAYS ||
            lockPeriod == LOCK_30_DAYS,
            "Invalid lock period"
        );

        // Get multiplier based on lock period
        uint256 multiplier = _getMultiplier(lockPeriod);
        uint256 weightedAmount = (amount * multiplier) / 100;

        // Update state BEFORE external call (CEI pattern)
        uint256 unlockTime = block.timestamp + lockPeriod;

        // SECURITY: Fee debt prevents last-minute entry attacks
        // When you stake, you owe fees accumulated up to this point (feeDebt)
        // You only earn fees distributed AFTER you stake, not before
        // This prevents gaming by staking right before a fee distribution
        userStakes[msg.sender].push(Stake({
            amount: amount,
            lockPeriod: lockPeriod,
            unlockTime: unlockTime,
            multiplier: multiplier,
            weightedAmount: weightedAmount,
            feeDebt: (weightedAmount * feePerWeightedStake) / 1e18
        }));

        totalStaked[msg.sender] += amount;
        totalWeightedStake += weightedAmount;

        // Transfer tokens LAST
        require(
            fathomToken.transferFrom(msg.sender, address(this), amount),
            "Transfer failed"
        );

        emit Staked(
            msg.sender,
            userStakes[msg.sender].length - 1,
            amount,
            lockPeriod,
            multiplier,
            unlockTime
        );
    }

    /**
     * @notice Unstake tokens after lock period
     * @param stakeIndex Index of the stake to unstake
     * @dev SECURITY: Lock period prevents early exit attacks
     * @dev Users can keep tokens staked after lock period ends - they just can't unstake until then
     * @dev After lock period, users can unstake anytime (no forced exit)
     */
    function unstake(uint256 stakeIndex) external nonReentrant {
        require(stakeIndex < userStakes[msg.sender].length, "Invalid stake index");

        Stake storage userStake = userStakes[msg.sender][stakeIndex];
        require(userStake.amount > 0, "Already unstaked");
        // SECURITY: Enforce lock period - prevents early exit attacks
        require(block.timestamp >= userStake.unlockTime, "Still locked");

        uint256 amount = userStake.amount;
        uint256 weightedAmount = userStake.weightedAmount;

        // Claim any pending fees first (in WETH)
        _claimFees(msg.sender, stakeIndex);

        // Update state BEFORE transfer (CEI pattern)
        userStake.amount = 0;
        userStake.weightedAmount = 0;
        totalStaked[msg.sender] -= amount;
        totalWeightedStake -= weightedAmount;

        // Transfer FATHOM staked tokens LAST
        require(fathomToken.transfer(msg.sender, amount), "Transfer failed");

        emit Unstaked(msg.sender, stakeIndex, amount);
    }

    // ============ Fee Distribution ============

    /**
     * @notice Distribute WETH fees to stakers, treasury, and burn
     * @param amount Total WETH fees to distribute
     * @dev Stakers stake FATHOM but receive rewards in WETH
     * @dev This is the primary fee distribution function - fees are always in WETH
     */
    function distributeFeesWETH(uint256 amount) external onlyOwner nonReentrant {
        require(amount > 0, "Amount must be > 0");
        require(totalWeightedStake > 0, "No stakers");

        // Transfer WETH fees to contract first
        require(
            wethToken.transferFrom(msg.sender, address(this), amount),
            "WETH transfer failed"
        );

        // Calculate splits
        uint256 toStakers = (amount * stakerFeePercent) / 10000;
        uint256 toTreasury = (amount * treasuryFeePercent) / 10000;
        uint256 toBurn = amount - toStakers - toTreasury;

        // Update fee accounting for stakers (in WETH)
        // feePerWeightedStake tracks WETH rewards per weighted stake unit
        feePerWeightedStake += (toStakers * 1e18) / totalWeightedStake;
        unclaimedFees += toStakers;

        // Distribute to treasury and burn (in WETH)
        if (toTreasury > 0) {
            wethToken.transfer(treasury, toTreasury);
        }
        if (toBurn > 0) {
            wethToken.transfer(BURN_ADDRESS, toBurn);
        }

        emit FeesDistributedWETH(amount, toStakers, toTreasury, toBurn);
    }

    /**
     * @notice Legacy FATHOM distribution function - DEPRECATED
     * @dev This function is disabled to prevent accounting corruption
     * @dev Fees are always in WETH, use distributeFeesWETH instead
     * @param amount Unused - function always reverts
     */
    function distributeFees(uint256 amount) external pure {
        revert("Use distributeFeesWETH - fees are in WETH, not FATHOM");
    }


    /**
     * @notice Claim accumulated fees for a specific stake
     * @param stakeIndex Index of the stake to claim fees for
     */
    function claimFees(uint256 stakeIndex) external nonReentrant {
        require(stakeIndex < userStakes[msg.sender].length, "Invalid stake index");
        _claimFees(msg.sender, stakeIndex);
    }

    /**
     * @notice Claim fees for all stakes
     */
    function claimAllFees() external nonReentrant {
        uint256 totalClaimed = 0;

        for (uint256 i = 0; i < userStakes[msg.sender].length; i++) {
            Stake storage userStake = userStakes[msg.sender][i];
            if (userStake.amount > 0) {
                uint256 pending = _pendingFees(userStake);
                if (pending > 0) {
                    userStake.feeDebt = (userStake.weightedAmount * feePerWeightedStake) / 1e18;
                    totalClaimed += pending;
                }
            }
        }

        if (totalClaimed > 0) {
            unclaimedFees -= totalClaimed;
            // Pay rewards in WETH (stakers receive WETH rewards)
            require(wethToken.transfer(msg.sender, totalClaimed), "WETH transfer failed");
            emit FeesClaimed(msg.sender, totalClaimed);
        }
    }

    /**
     * @notice Internal function to claim fees for a stake
     */
    function _claimFees(address user, uint256 stakeIndex) internal {
        Stake storage userStake = userStakes[user][stakeIndex];
        require(userStake.amount > 0, "No active stake");

        uint256 pending = _pendingFees(userStake);

        if (pending > 0) {
            userStake.feeDebt = (userStake.weightedAmount * feePerWeightedStake) / 1e18;
            unclaimedFees -= pending;
            // Pay rewards in WETH (stakers receive WETH rewards)
            require(wethToken.transfer(user, pending), "WETH transfer failed");
            emit FeesClaimed(user, pending);
        }
    }

    /**
     * @notice Calculate pending fees for a stake
     * @dev SECURITY: Only returns fees earned AFTER staking (accumulated - feeDebt)
     * @dev This prevents last-minute entry attacks - you only get fees from distributions after you stake
     * @dev Works correctly even if fees are distributed every 4 hours with 24-hour lock periods
     * @dev Example: If you stake at hour 0, and fees distribute at hour 4, 8, 12, etc.
     *      - You get fees from hour 4+ distributions only (not hour 0-4)
     *      - Fee debt captures the state at hour 0, so you only earn from future distributions
     */
    function _pendingFees(Stake storage userStake) internal view returns (uint256) {
        if (userStake.amount == 0) return 0;

        // Total fees accumulated for this weighted stake amount
        uint256 accumulated = (userStake.weightedAmount * feePerWeightedStake) / 1e18;

        // Only return fees earned AFTER staking (subtract the debt from before staking)
        if (accumulated <= userStake.feeDebt) return 0;

        return accumulated - userStake.feeDebt;
    }

    /**
     * @notice Get multiplier for lock period
     */
    function _getMultiplier(uint256 lockPeriod) internal pure returns (uint256) {
        if (lockPeriod == LOCK_1_DAY) return MULTIPLIER_1_DAY;
        if (lockPeriod == LOCK_3_DAYS) return MULTIPLIER_3_DAYS;
        if (lockPeriod == LOCK_7_DAYS) return MULTIPLIER_7_DAYS;
        if (lockPeriod == LOCK_14_DAYS) return MULTIPLIER_14_DAYS;
        if (lockPeriod == LOCK_30_DAYS) return MULTIPLIER_30_DAYS;
        revert("Invalid lock period");
    }

    // ============ View Functions ============

    /**
     * @notice Get user's total voting power (sum of all weighted stakes)
     */
    function getVotingPower(address user) external view returns (uint256) {
        uint256 power = 0;
        for (uint256 i = 0; i < userStakes[user].length; i++) {
            if (userStakes[user][i].amount > 0) {
                power += userStakes[user][i].weightedAmount;
            }
        }
        return power;
    }

    /**
     * @notice Get pending fees for a specific stake
     */
    function pendingFees(address user, uint256 stakeIndex) external view returns (uint256) {
        require(stakeIndex < userStakes[user].length, "Invalid stake index");
        return _pendingFees(userStakes[user][stakeIndex]);
    }

    /**
     * @notice Get total pending fees for all user stakes
     */
    function totalPendingFees(address user) external view returns (uint256) {
        uint256 total = 0;
        for (uint256 i = 0; i < userStakes[user].length; i++) {
            total += _pendingFees(userStakes[user][i]);
        }
        return total;
    }

    /**
     * @notice Get stake count for user
     */
    function getStakeCount(address user) external view returns (uint256) {
        return userStakes[user].length;
    }

    /**
     * @notice Get specific stake details
     */
    function getStake(address user, uint256 stakeIndex) external view returns (
        uint256 amount,
        uint256 lockPeriod,
        uint256 unlockTime,
        uint256 multiplier,
        uint256 weightedAmount,
        uint256 pendingRewards
    ) {
        require(stakeIndex < userStakes[user].length, "Invalid stake index");
        Stake storage s = userStakes[user][stakeIndex];

        return (
            s.amount,
            s.lockPeriod,
            s.unlockTime,
            s.multiplier,
            s.weightedAmount,
            _pendingFees(s)
        );
    }

    /**
     * @notice Get all stakes for a user
     */
    function getAllStakes(address user) external view returns (
        uint256[] memory amounts,
        uint256[] memory unlockTimes,
        uint256[] memory multipliers,
        uint256[] memory pendingRewards
    ) {
        uint256 count = userStakes[user].length;
        amounts = new uint256[](count);
        unlockTimes = new uint256[](count);
        multipliers = new uint256[](count);
        pendingRewards = new uint256[](count);

        for (uint256 i = 0; i < count; i++) {
            Stake storage s = userStakes[user][i];
            amounts[i] = s.amount;
            unlockTimes[i] = s.unlockTime;
            multipliers[i] = s.multiplier;
            pendingRewards[i] = _pendingFees(s);
        }

        return (amounts, unlockTimes, multipliers, pendingRewards);
    }

    // ============ Admin Functions ============

    /**
     * @notice Update fee distribution percentages
     * @dev Must sum to 10000 (100%)
     */
    function updateFeeDistribution(
        uint256 _stakerPercent,
        uint256 _treasuryPercent,
        uint256 _burnPercent
    ) external onlyOwner {
        require(
            _stakerPercent + _treasuryPercent + _burnPercent == 10000,
            "Must sum to 100%"
        );

        stakerFeePercent = _stakerPercent;
        treasuryFeePercent = _treasuryPercent;
        burnFeePercent = _burnPercent;

        emit ParametersUpdated(_stakerPercent, _treasuryPercent, _burnPercent);
    }

    /**
     * @notice Update treasury address
     * @param _treasury New treasury address
     */
    function setTreasury(address _treasury) external onlyOwner {
        require(_treasury != address(0), "Invalid address");
        address oldTreasury = treasury;
        treasury = _treasury;
        emit TreasuryUpdated(oldTreasury, _treasury);
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}

    // ============ Storage Gap for Upgrade Safety ============

    uint256[50] private __gap;
}
