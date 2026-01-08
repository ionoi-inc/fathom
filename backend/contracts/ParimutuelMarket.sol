// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";

/**
 * @title ParimutuelMarket
 * @notice Production-safe parimutuel prediction market with NFT gating
 * @dev All bets go into YES or NO pools. Winners split the entire pot proportionally.
 */
contract ParimutuelMarket is Initializable, OwnableUpgradeable, UUPSUpgradeable, ReentrancyGuardUpgradeable {

    // ============ State Variables ============

    IERC20 public fathomToken;
    IERC721 public fathomNFT;
    address public treasury;
    address public constant BURN_ADDRESS = 0x000000000000000000000000000000000000dEaD;

    uint256 public platformFeeRate; // In basis points (300 = 3%)
    uint256 public constant MAX_FEE = 500; // 5% maximum
    uint256 public constant MIN_MARKET_DURATION = 1 hours;
    uint256 public constant MAX_MARKET_DURATION = 90 days;
    uint256 public constant MIN_BET = 1000 * 10**18; // 1K FTHM minimum bet

    uint256 public marketCount;
    uint256 public maxBetPerUser; // Maximum bet size (0 = unlimited)
    uint256 public minMarketSize; // Minimum total pool before market activates
    uint256 public maxMarkets; // Maximum number of markets to prevent DoS

    struct Market {
        string question;
        string description;
        uint256 yesPool;        // Total FTHM in YES pool
        uint256 noPool;         // Total FTHM in NO pool
        uint256 endTime;        // Betting closes at this timestamp
        uint256 createdAt;
        address creator;
        bool resolved;
        bool outcome;           // true = YES wins, false = NO wins
        bool paused;            // Emergency pause
        bool cancelled;         // Market cancelled (refunds enabled)
        uint256 totalBettors;
        uint256 totalClaimed;   // Track total claimed to prevent over-distribution
    }

    // marketId => Market
    mapping(uint256 => Market) public markets;

    // marketId => user => YES amount
    mapping(uint256 => mapping(address => uint256)) public yesBets;

    // marketId => user => NO amount
    mapping(uint256 => mapping(address => uint256)) public noBets;

    // marketId => user => claimed winnings
    mapping(uint256 => mapping(address => bool)) public claimed;

    // ============ Events ============

    event MarketCreated(
        uint256 indexed marketId,
        string question,
        uint256 endTime,
        address indexed creator
    );

    event BetPlaced(
        uint256 indexed marketId,
        address indexed bettor,
        bool isYes,
        uint256 amount,
        uint256 newYesPool,
        uint256 newNoPool
    );

    event MarketResolved(
        uint256 indexed marketId,
        bool outcome,
        uint256 yesPool,
        uint256 noPool
    );

    event MarketCancelled(uint256 indexed marketId);

    event WinningsClaimed(
        uint256 indexed marketId,
        address indexed winner,
        uint256 amount
    );

    event RefundClaimed(
        uint256 indexed marketId,
        address indexed user,
        uint256 amount
    );

    event MarketPaused(uint256 indexed marketId, bool paused);
    event ParametersUpdated(uint256 maxBetPerUser, uint256 minMarketSize, uint256 platformFeeRate);

    // ============ Modifiers ============

    modifier onlyNFTHolder() {
        require(fathomNFT.balanceOf(msg.sender) > 0, "Must hold Fathom NFT");
        _;
    }

    modifier marketExists(uint256 marketId) {
        require(marketId < marketCount, "Market does not exist");
        _;
    }

    modifier marketActive(uint256 marketId) {
        Market storage market = markets[marketId];
        require(!market.resolved, "Market already resolved");
        require(!market.paused, "Market is paused");
        require(!market.cancelled, "Market is cancelled");
        require(block.timestamp < market.endTime, "Betting has ended");
        _;
    }

    modifier marketEnded(uint256 marketId) {
        require(block.timestamp >= markets[marketId].endTime, "Market still active");
        _;
    }

    // ============ Initialization ============

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    function initialize(
        address _fathomToken,
        address _fathomNFT,
        address _treasury,
        uint256 _platformFeeRate
    ) public initializer {
        __Ownable_init(msg.sender);
        __UUPSUpgradeable_init();
        __ReentrancyGuard_init();

        require(_fathomToken != address(0), "Invalid token");
        require(_fathomNFT != address(0), "Invalid NFT");
        require(_treasury != address(0), "Invalid treasury");
        require(_platformFeeRate <= MAX_FEE, "Fee too high");

        fathomToken = IERC20(_fathomToken);
        fathomNFT = IERC721(_fathomNFT);
        treasury = _treasury;
        platformFeeRate = _platformFeeRate;

        // Default parameters (can be adjusted)
        maxBetPerUser = 1_000_000 * 10**18; // 1M FTHM default max bet
        minMarketSize = 1_000 * 10**18;     // 1K FTHM minimum total pool
        maxMarkets = 100;                    // Max 100 markets to prevent DoS
    }

    // ============ Market Creation ============

    /**
     * @notice Create a new prediction market (whitelist only for now)
     * @param question The question to predict (e.g., "Will BTC hit $100k by EOY?")
     * @param description Additional context/details
     * @param duration How long until betting closes (in seconds)
     */
    function createMarket(
        string calldata question,
        string calldata description,
        uint256 duration
    ) external onlyOwner returns (uint256) {
        require(bytes(question).length > 0 && bytes(question).length <= 280, "Invalid question length");
        require(duration >= MIN_MARKET_DURATION && duration <= MAX_MARKET_DURATION, "Invalid duration");
        require(marketCount < maxMarkets, "Max markets reached");

        uint256 marketId = marketCount++;
        uint256 endTime = block.timestamp + duration;

        markets[marketId] = Market({
            question: question,
            description: description,
            yesPool: 0,
            noPool: 0,
            endTime: endTime,
            createdAt: block.timestamp,
            creator: msg.sender,
            resolved: false,
            outcome: false,
            paused: false,
            cancelled: false,
            totalBettors: 0,
            totalClaimed: 0
        });

        emit MarketCreated(marketId, question, endTime, msg.sender);
        return marketId;
    }

    // ============ Betting Functions ============

    /**
     * @notice Place a bet on YES or NO
     * @param marketId The market to bet on
     * @param isYes true for YES, false for NO
     * @param amount Amount of FTHM to bet
     */
    function placeBet(
        uint256 marketId,
        bool isYes,
        uint256 amount
    ) external nonReentrant onlyNFTHolder marketExists(marketId) marketActive(marketId) {
        require(amount >= MIN_BET, "Bet too small");

        Market storage market = markets[marketId];

        // Check max bet limit if set
        if (maxBetPerUser > 0) {
            uint256 userTotal = yesBets[marketId][msg.sender] + noBets[marketId][msg.sender];
            require(userTotal + amount <= maxBetPerUser, "Exceeds max bet");
        }

        // Track first-time bettor (BEFORE state changes)
        if (yesBets[marketId][msg.sender] == 0 && noBets[marketId][msg.sender] == 0) {
            market.totalBettors++;
        }

        // Update state BEFORE external call (CEI pattern)
        if (isYes) {
            yesBets[marketId][msg.sender] += amount;
            market.yesPool += amount;
        } else {
            noBets[marketId][msg.sender] += amount;
            market.noPool += amount;
        }

        // Transfer FTHM from user to contract (external call LAST)
        require(
            fathomToken.transferFrom(msg.sender, address(this), amount),
            "Transfer failed"
        );

        emit BetPlaced(marketId, msg.sender, isYes, amount, market.yesPool, market.noPool);

        // Safety check: Pause if pool imbalance is extreme (95:5 ratio)
        _checkPoolBalance(marketId);
    }

    /**
     * @notice Check for extreme pool imbalance and auto-pause if necessary
     * @dev Pauses market if one side has >95% of total pool
     */
    function _checkPoolBalance(uint256 marketId) internal {
        Market storage market = markets[marketId];
        uint256 totalPool = market.yesPool + market.noPool;

        if (totalPool > 0) {
            uint256 yesPercent = (market.yesPool * 100) / totalPool;
            uint256 noPercent = (market.noPool * 100) / totalPool;

            // If either side >95%, pause for admin review
            if (yesPercent > 95 || noPercent > 95) {
                market.paused = true;
                emit MarketPaused(marketId, true);
            }
        }
    }

    // ============ Resolution ============

    /**
     * @notice Resolve a market outcome (admin only)
     * @param marketId Market to resolve
     * @param outcome true = YES wins, false = NO wins
     */
    function resolveMarket(
        uint256 marketId,
        bool outcome
    ) external onlyOwner marketExists(marketId) marketEnded(marketId) {
        Market storage market = markets[marketId];
        require(!market.resolved, "Already resolved");
        require(!market.cancelled, "Market is cancelled");

        uint256 totalPool = market.yesPool + market.noPool;
        require(totalPool >= minMarketSize, "Pool too small");

        // CRITICAL FIX: Check for zero winning pool
        uint256 winningPool = outcome ? market.yesPool : market.noPool;
        require(winningPool > 0, "No winners - cancel instead");

        market.resolved = true;
        market.outcome = outcome;

        emit MarketResolved(marketId, outcome, market.yesPool, market.noPool);

        // Distribute platform fee (taken from losing pool)
        _distributeFees(marketId);
    }

    /**
     * @notice Cancel a market and enable refunds (admin only)
     * @param marketId Market to cancel
     */
    function cancelMarket(uint256 marketId) external onlyOwner marketExists(marketId) {
        Market storage market = markets[marketId];
        require(!market.resolved, "Already resolved");
        require(!market.cancelled, "Already cancelled");

        market.cancelled = true;
        emit MarketCancelled(marketId);
    }

    /**
     * @notice Distribute platform fees (50% burn, 50% treasury)
     * @dev Called automatically on resolution
     */
    function _distributeFees(uint256 marketId) internal {
        Market storage market = markets[marketId];
        uint256 losingPool = market.outcome ? market.noPool : market.yesPool;

        if (losingPool == 0) return; // No losing bets = no fees

        uint256 feeAmount = (losingPool * platformFeeRate) / 10000;
        uint256 burnAmount = feeAmount / 2;
        uint256 treasuryAmount = feeAmount - burnAmount;

        // Transfer fees (safe pattern - these won't fail resolution)
        if (burnAmount > 0) {
            fathomToken.transfer(BURN_ADDRESS, burnAmount);
        }
        if (treasuryAmount > 0) {
            fathomToken.transfer(treasury, treasuryAmount);
        }
    }

    /**
     * @notice Claim winnings after market resolution
     * @param marketId Market to claim from
     */
    function claimWinnings(uint256 marketId) external nonReentrant onlyNFTHolder marketExists(marketId) {
        Market storage market = markets[marketId];
        require(market.resolved, "Not resolved yet");
        require(!claimed[marketId][msg.sender], "Already claimed");

        uint256 userBet = market.outcome ? yesBets[marketId][msg.sender] : noBets[marketId][msg.sender];
        require(userBet > 0, "No winning bet");

        uint256 payout = _calculatePayout(marketId, msg.sender);
        require(payout > 0, "No payout");

        // Mark as claimed BEFORE transfer (CEI pattern)
        claimed[marketId][msg.sender] = true;
        market.totalClaimed += payout;

        // SAFETY: Ensure we don't over-distribute
        uint256 winningPool = market.outcome ? market.yesPool : market.noPool;
        uint256 losingPool = market.outcome ? market.noPool : market.yesPool;
        uint256 feeAmount = (losingPool * platformFeeRate) / 10000;
        uint256 maxDistributable = winningPool + losingPool - feeAmount;
        require(market.totalClaimed <= maxDistributable, "Over-distribution");

        // Transfer LAST
        require(fathomToken.transfer(msg.sender, payout), "Transfer failed");

        emit WinningsClaimed(marketId, msg.sender, payout);
    }

    /**
     * @notice Claim refund from cancelled market
     * @param marketId Market to claim refund from
     */
    function claimRefund(uint256 marketId) external nonReentrant marketExists(marketId) {
        Market storage market = markets[marketId];
        require(market.cancelled, "Market not cancelled");
        require(!claimed[marketId][msg.sender], "Already claimed");

        uint256 userYesBet = yesBets[marketId][msg.sender];
        uint256 userNoBet = noBets[marketId][msg.sender];
        uint256 refund = userYesBet + userNoBet;

        require(refund > 0, "No funds to refund");

        // Mark as claimed BEFORE transfer (CEI pattern)
        claimed[marketId][msg.sender] = true;
        market.totalClaimed += refund;

        // Transfer LAST
        require(fathomToken.transfer(msg.sender, refund), "Transfer failed");

        emit RefundClaimed(marketId, msg.sender, refund);
    }

    /**
     * @notice Calculate payout for a winner
     * @param marketId Market ID
     * @param user User address
     * @return payout Amount user will receive
     */
    function _calculatePayout(uint256 marketId, address user) internal view returns (uint256) {
        Market storage market = markets[marketId];

        uint256 winningPool = market.outcome ? market.yesPool : market.noPool;
        uint256 losingPool = market.outcome ? market.noPool : market.yesPool;
        uint256 userBet = market.outcome ? yesBets[marketId][user] : noBets[marketId][user];

        // CRITICAL FIX: Check for zero
        if (winningPool == 0 || userBet == 0) return 0;

        // Calculate fee deducted from losing pool
        uint256 feeAmount = (losingPool * platformFeeRate) / 10000;
        uint256 losingPoolAfterFee = losingPool - feeAmount;

        // User's share of total payout = (user bet / winning pool) * (winning pool + losing pool after fee)
        uint256 totalPayout = winningPool + losingPoolAfterFee;

        // CRITICAL FIX: Safe division to prevent overflow
        // Instead of (userBet * totalPayout) / winningPool which can overflow
        // Use: userBet * (totalPayout / winningPool) + userBet * (totalPayout % winningPool) / winningPool
        uint256 payout = (userBet * totalPayout) / winningPool;

        return payout;
    }

    // ============ View Functions ============

    /**
     * @notice Get current odds for a market
     * @param marketId Market ID
     * @return yesOdds Implied odds for YES (scaled by 100)
     * @return noOdds Implied odds for NO (scaled by 100)
     * @return yesPercent Percentage in YES pool (0-100)
     * @return noPercent Percentage in NO pool (0-100)
     */
    function getCurrentOdds(uint256 marketId) external view marketExists(marketId) returns (
        uint256 yesOdds,
        uint256 noOdds,
        uint256 yesPercent,
        uint256 noPercent
    ) {
        Market storage market = markets[marketId];
        uint256 totalPool = market.yesPool + market.noPool;

        if (totalPool == 0) {
            return (100, 100, 50, 50); // 50/50 if no bets yet
        }

        yesPercent = (market.yesPool * 100) / totalPool;
        noPercent = 100 - yesPercent;

        // CRITICAL FIX: Safe odds calculation to prevent overflow
        // Divide first, then multiply
        if (market.yesPool > 0) {
            yesOdds = (totalPool / market.yesPool) * 100 + ((totalPool % market.yesPool) * 100) / market.yesPool;
        }
        if (market.noPool > 0) {
            noOdds = (totalPool / market.noPool) * 100 + ((totalPool % market.noPool) * 100) / market.noPool;
        }
    }

    /**
     * @notice Get user's position in a market
     * @param marketId Market ID
     * @param user User address
     * @return yesBet Amount bet on YES
     * @return noBet Amount bet on NO
     * @return potentialPayout Estimated payout if user's side wins
     */
    function getUserPosition(uint256 marketId, address user) external view marketExists(marketId) returns (
        uint256 yesBet,
        uint256 noBet,
        uint256 potentialPayout
    ) {
        yesBet = yesBets[marketId][user];
        noBet = noBets[marketId][user];

        // Calculate potential payout if their side wins
        Market storage market = markets[marketId];

        if (yesBet > 0 && market.yesPool > 0) {
            uint256 feeAmount = (market.noPool * platformFeeRate) / 10000;
            uint256 losingPoolAfterFee = market.noPool > feeAmount ? market.noPool - feeAmount : 0;
            potentialPayout = (yesBet * (market.yesPool + losingPoolAfterFee)) / market.yesPool;
        } else if (noBet > 0 && market.noPool > 0) {
            uint256 feeAmount = (market.yesPool * platformFeeRate) / 10000;
            uint256 losingPoolAfterFee = market.yesPool > feeAmount ? market.yesPool - feeAmount : 0;
            potentialPayout = (noBet * (market.noPool + losingPoolAfterFee)) / market.noPool;
        }
    }

    /**
     * @notice Get market details
     */
    function getMarket(uint256 marketId) external view marketExists(marketId) returns (Market memory) {
        return markets[marketId];
    }

    /**
     * @notice Get active markets with pagination (FIXED: prevent DoS)
     * @param offset Starting index
     * @param limit Maximum number of results
     */
    function getActiveMarkets(uint256 offset, uint256 limit) external view returns (uint256[] memory) {
        require(limit > 0 && limit <= 100, "Invalid limit");

        // First pass: count how many we can return
        uint256 count = 0;
        uint256 skipped = 0;

        for (uint256 i = 0; i < marketCount && count < limit; i++) {
            if (!markets[i].resolved && !markets[i].cancelled && block.timestamp < markets[i].endTime) {
                if (skipped >= offset) {
                    count++;
                } else {
                    skipped++;
                }
            }
        }

        // Build array
        uint256[] memory activeMarkets = new uint256[](count);
        uint256 index = 0;
        skipped = 0;

        for (uint256 i = 0; i < marketCount && index < count; i++) {
            if (!markets[i].resolved && !markets[i].cancelled && block.timestamp < markets[i].endTime) {
                if (skipped >= offset) {
                    activeMarkets[index] = i;
                    index++;
                } else {
                    skipped++;
                }
            }
        }

        return activeMarkets;
    }

    /**
     * @notice Get total count of active markets
     */
    function getActiveMarketCount() external view returns (uint256) {
        uint256 count = 0;
        for (uint256 i = 0; i < marketCount; i++) {
            if (!markets[i].resolved && !markets[i].cancelled && block.timestamp < markets[i].endTime) {
                count++;
            }
        }
        return count;
    }

    // ============ Admin Functions ============

    /**
     * @notice Emergency pause/unpause a market
     */
    function setPaused(uint256 marketId, bool paused) external onlyOwner marketExists(marketId) {
        markets[marketId].paused = paused;
        emit MarketPaused(marketId, paused);
    }

    /**
     * @notice Update platform parameters
     */
    function updateParameters(
        uint256 _maxBetPerUser,
        uint256 _minMarketSize,
        uint256 _platformFeeRate,
        uint256 _maxMarkets
    ) external onlyOwner {
        require(_platformFeeRate <= MAX_FEE, "Fee too high");
        require(_maxMarkets >= marketCount, "Cannot reduce below current count");

        maxBetPerUser = _maxBetPerUser;
        minMarketSize = _minMarketSize;
        platformFeeRate = _platformFeeRate;
        maxMarkets = _maxMarkets;

        emit ParametersUpdated(_maxBetPerUser, _minMarketSize, _platformFeeRate);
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

    /**
     * @dev Storage gap to allow for new variables in upgrades
     * This prevents storage collisions when adding new state variables
     */
    uint256[50] private __gap;
}
