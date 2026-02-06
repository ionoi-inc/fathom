// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/utils/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title FathomDailyReward
 * @notice Recurring daily reward faucet for FATHOM tokens to drive DAU
 * @dev Users can claim once per UTC day (reset at midnight UTC)
 *      Uses UUPS upgradeable pattern
 */
contract FathomDailyReward is Initializable, OwnableUpgradeable, PausableUpgradeable, ReentrancyGuardUpgradeable, UUPSUpgradeable {
    using SafeERC20 for IERC20;

    // ============ Constants ============

    /// @notice Amount of tokens to claim (10,000 FTH with 18 decimals)
    uint256 public constant CLAIM_AMOUNT = 10000 * 10**18;

    // ============ State Variables ============

    /// @notice FATHOM token contract
    IERC20 public fathomToken;

    /// @notice Track the last UTC day (epoch) each address claimed
    /// @dev epoch = block.timestamp / 86400
    mapping(address => uint256) public lastClaimEpoch;

    /// @notice Total number of rewards claimed
    uint256 public totalClaims;

    /// @notice Total amount of tokens distributed
    uint256 public totalDistributed;

    // ============ Events ============

    /// @notice Emitted when a user claims their daily reward
    event RewardClaimed(address indexed claimer, uint256 amount, uint256 epoch, uint256 timestamp);

    /// @notice Emitted when tokens are deposited to the contract
    event TokensDeposited(address indexed depositor, uint256 amount);

    /// @notice Emitted when tokens are withdrawn (emergency only)
    event TokensWithdrawn(address indexed recipient, uint256 amount);

    // ============ Initializer ============

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initialize the contract
     * @param _fathomToken Address of FATHOM token contract
     * @param _owner Initial owner address
     */
    function initialize(
        address _fathomToken,
        address _owner
    ) public initializer {
        require(_fathomToken != address(0), "FathomDailyReward: Invalid token address");
        require(_owner != address(0), "FathomDailyReward: Invalid owner address");

        __Ownable_init(_owner);
        __Pausable_init();
        __ReentrancyGuard_init();
        __UUPSUpgradeable_init();

        fathomToken = IERC20(_fathomToken);
    }

    // ============ Public Functions ============

    /**
     * @notice Claim the daily FATHOM reward
     * @dev Claim resets for everyone at 00:00 UTC
     */
    function claim() external whenNotPaused nonReentrant {
        uint256 currentEpoch = block.timestamp / 86400;

        // SECURITY: Check if address has already claimed this UTC day
        require(lastClaimEpoch[msg.sender] < currentEpoch, "FathomDailyReward: Already claimed today");

        // SECURITY: Verify sufficient token balance
        require(
            fathomToken.balanceOf(address(this)) >= CLAIM_AMOUNT,
            "FathomDailyReward: Insufficient contract balance"
        );

        // CHECKS-EFFECTS-INTERACTIONS: Update state BEFORE external calls
        lastClaimEpoch[msg.sender] = currentEpoch;
        totalClaims++;
        totalDistributed += CLAIM_AMOUNT;

        // INTERACTIONS: External calls happen after state updates
        fathomToken.safeTransfer(msg.sender, CLAIM_AMOUNT);

        emit RewardClaimed(msg.sender, CLAIM_AMOUNT, currentEpoch, block.timestamp);
    }

    /**
     * @notice Check if an address can claim today
     * @param _address Address to check
     * @return true if address can claim, false otherwise
     */
    function canClaim(address _address) external view returns (bool) {
        return lastClaimEpoch[_address] < (block.timestamp / 86400);
    }

    /**
     * @notice Get current contract balance
     * @return Current balance of tokens in the contract
     */
    function getContractBalance() external view returns (uint256) {
        return fathomToken.balanceOf(address(this));
    }

    // ============ Admin Functions ============

    /**
     * @notice Emergency withdrawal of tokens (owner only)
     * @param _amount Amount of tokens to withdraw
     * @param _recipient Address to receive the tokens
     */
    function withdrawTokens(uint256 _amount, address _recipient) external onlyOwner {
        require(_recipient != address(0), "FathomDailyReward: Invalid recipient");
        require(_amount > 0, "FathomDailyReward: Invalid amount");

        fathomToken.safeTransfer(_recipient, _amount);

        emit TokensWithdrawn(_recipient, _amount);
    }

    /**
     * @notice Pause the reward system (emergency only)
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @notice Unpause the reward system
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    // ============ Upgrade Functions ============

    /**
     * @notice Authorize upgrade (UUPS pattern)
     * @dev Only owner can authorize upgrades
     * @param newImplementation Address of the new implementation contract
     */
    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}
}
