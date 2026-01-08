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
    address public treasury;
    address public constant BURN_ADDRESS = 0x000000000000000000000000000000000000dEaD;

    // Lock periods (in seconds)
    uint256 public constant LOCK_7_DAYS = 7 days;
    uint256 public constant LOCK_30_DAYS = 30 days;
    uint256 public constant LOCK_90_DAYS = 90 days;

    // Multipliers (scaled by 100, so 100 = 1x, 150 = 1.5x, 200 = 2x)
    uint256 public constant MULTIPLIER_7_DAYS = 100;   // 1x
    uint256 public constant MULTIPLIER_30_DAYS = 150;  // 1.5x
    uint256 public constant MULTIPLIER_90_DAYS = 200;  // 2x

    // Fee distribution percentages (in basis points)
    uint256 public stakerFeePercent = 6000;  // 60%
    uint256 public treasuryFeePercent = 2500; // 25%
    uint256 public burnFeePercent = 1500;     // 15%

    // Total weighted stake (stake amount × multiplier)
    uint256 public totalWeightedStake;

    // Unclaimed fees accumulated
    uint256 public unclaimedFees;

    // Fee per weighted stake unit (scaled by 1e18)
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

    event FeesClaimed(address indexed user, uint256 amount);

    event ParametersUpdated(
        uint256 stakerPercent,
        uint256 treasuryPercent,
        uint256 burnPercent
    );

    // ============ Initialization ============

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(
        address _fathomToken,
        address _treasury
    ) public initializer {
        __Ownable_init(msg.sender);
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();

        require(_fathomToken != address(0), "Invalid token");
        require(_treasury != address(0), "Invalid treasury");

        fathomToken = IERC20(_fathomToken);
        treasury = _treasury;
    }

    // ============ Staking Functions ============

    /**
     * @notice Stake FTHM tokens with time lock
     * @param amount Amount to stake
     * @param lockPeriod Lock duration (7, 30, or 90 days)
     */
    function stake(uint256 amount, uint256 lockPeriod) external nonReentrant {
        require(amount > 0, "Amount must be > 0");
        require(
            lockPeriod == LOCK_7_DAYS ||
            lockPeriod == LOCK_30_DAYS ||
            lockPeriod == LOCK_90_DAYS,
            "Invalid lock period"
        );

        // Get multiplier based on lock period
        uint256 multiplier = _getMultiplier(lockPeriod);
        uint256 weightedAmount = (amount * multiplier) / 100;

        // Update state BEFORE external call (CEI pattern)
        uint256 unlockTime = block.timestamp + lockPeriod;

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
     */
    function unstake(uint256 stakeIndex) external nonReentrant {
        require(stakeIndex < userStakes[msg.sender].length, "Invalid stake index");

        Stake storage userStake = userStakes[msg.sender][stakeIndex];
        require(userStake.amount > 0, "Already unstaked");
        require(block.timestamp >= userStake.unlockTime, "Still locked");

        uint256 amount = userStake.amount;
        uint256 weightedAmount = userStake.weightedAmount;

        // Claim any pending fees first
        _claimFees(msg.sender, stakeIndex);

        // Update state BEFORE transfer (CEI pattern)
        userStake.amount = 0;
        userStake.weightedAmount = 0;
        totalStaked[msg.sender] -= amount;
        totalWeightedStake -= weightedAmount;

        // Transfer LAST
        require(fathomToken.transfer(msg.sender, amount), "Transfer failed");

        emit Unstaked(msg.sender, stakeIndex, amount);
    }

    // ============ Fee Distribution ============

    /**
     * @notice Distribute fees to stakers, treasury, and burn
     * @param amount Total fees to distribute
     */
    function distributeFees(uint256 amount) external onlyOwner nonReentrant {
        require(amount > 0, "Amount must be > 0");
        require(totalWeightedStake > 0, "No stakers");

        // Transfer fees to contract first
        require(
            fathomToken.transferFrom(msg.sender, address(this), amount),
            "Transfer failed"
        );

        // Calculate splits
        uint256 toStakers = (amount * stakerFeePercent) / 10000;
        uint256 toTreasury = (amount * treasuryFeePercent) / 10000;
        uint256 toBurn = amount - toStakers - toTreasury;

        // Update fee accounting for stakers
        feePerWeightedStake += (toStakers * 1e18) / totalWeightedStake;
        unclaimedFees += toStakers;

        // Distribute to treasury and burn
        if (toTreasury > 0) {
            fathomToken.transfer(treasury, toTreasury);
        }
        if (toBurn > 0) {
            fathomToken.transfer(BURN_ADDRESS, toBurn);
        }

        emit FeesDistributed(amount, toStakers, toTreasury, toBurn);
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
            require(fathomToken.transfer(msg.sender, totalClaimed), "Transfer failed");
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
            require(fathomToken.transfer(user, pending), "Transfer failed");
            emit FeesClaimed(user, pending);
        }
    }

    /**
     * @notice Calculate pending fees for a stake
     */
    function _pendingFees(Stake storage userStake) internal view returns (uint256) {
        if (userStake.amount == 0) return 0;

        uint256 accumulated = (userStake.weightedAmount * feePerWeightedStake) / 1e18;
        if (accumulated <= userStake.feeDebt) return 0;

        return accumulated - userStake.feeDebt;
    }

    /**
     * @notice Get multiplier for lock period
     */
    function _getMultiplier(uint256 lockPeriod) internal pure returns (uint256) {
        if (lockPeriod == LOCK_7_DAYS) return MULTIPLIER_7_DAYS;
        if (lockPeriod == LOCK_30_DAYS) return MULTIPLIER_30_DAYS;
        if (lockPeriod == LOCK_90_DAYS) return MULTIPLIER_90_DAYS;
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
     */
    function setTreasury(address _treasury) external onlyOwner {
        require(_treasury != address(0), "Invalid address");
        treasury = _treasury;
    }

    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}

    // ============ Storage Gap for Upgrade Safety ============

    uint256[50] private __gap;
}
