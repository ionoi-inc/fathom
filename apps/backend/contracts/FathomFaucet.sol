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
 * @title FathomFaucet
 * @notice Secure upgradeable faucet for distributing FATHOM tokens and ETH
 * @dev One claim per address, enforced on-chain
 *      FID tracking for multi-wallet abuse prevention is handled off-chain in Supabase
 *      Uses UUPS upgradeable pattern for gas efficiency
 */
contract FathomFaucet is Initializable, OwnableUpgradeable, PausableUpgradeable, ReentrancyGuardUpgradeable, UUPSUpgradeable {
    using SafeERC20 for IERC20;

    // ============ State Variables ============

    /// @notice FATHOM token contract
    /// @dev Cannot be immutable in upgradeable contracts
    IERC20 public fathomToken;

    /// @notice Amount of tokens to claim per address
    uint256 public claimAmount;

    /// @notice Amount of ETH to claim per address (in wei)
    uint256 public ethClaimAmount;

    /// @notice Track which addresses have claimed
    mapping(address => bool) public hasClaimed;

    /// @notice Total number of claims
    uint256 public totalClaims;

    /// @notice Total amount of tokens distributed
    uint256 public totalDistributed;

    /// @notice Total amount of ETH distributed
    uint256 public totalEthDistributed;

    // ============ Events ============

    /// @notice Emitted when a user claims tokens and ETH
    event Claimed(address indexed claimer, uint256 amount, uint256 ethAmount, uint256 timestamp);

    /// @notice Emitted when claim amount is updated
    event ClaimAmountUpdated(uint256 oldAmount, uint256 newAmount);

    /// @notice Emitted when ETH claim amount is updated
    event EthClaimAmountUpdated(uint256 oldAmount, uint256 newAmount);

    /// @notice Emitted when tokens are deposited to the faucet
    event TokensDeposited(address indexed depositor, uint256 amount);

    /// @notice Emitted when tokens are withdrawn (emergency only)
    event TokensWithdrawn(address indexed recipient, uint256 amount);

    /// @notice Emitted when ETH is deposited to the faucet
    event EthDeposited(address indexed depositor, uint256 amount);

    /// @notice Emitted when ETH is withdrawn (emergency only)
    event EthWithdrawn(address indexed recipient, uint256 amount);

    // ============ Initializer ============

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /**
     * @notice Initialize the contract (replaces constructor in upgradeable contracts)
     * @param _fathomToken Address of FATHOM token contract
     * @param _claimAmount Initial claim amount (in token units, 18 decimals)
     * @param _owner Initial owner address
     */
    function initialize(
        address _fathomToken,
        uint256 _claimAmount,
        address _owner
    ) public initializer {
        require(_fathomToken != address(0), "FathomFaucet: Invalid token address");
        require(_claimAmount > 0, "FathomFaucet: Invalid claim amount");
        require(_owner != address(0), "FathomFaucet: Invalid owner address");

        __Ownable_init(_owner);
        __Pausable_init();
        __ReentrancyGuard_init();
        __UUPSUpgradeable_init();

        fathomToken = IERC20(_fathomToken);
        claimAmount = _claimAmount;
    }

    // ============ Public Functions ============

    /**
     * @notice Claim FATHOM tokens and ETH from the faucet
     * @dev Can only claim once per address, enforced on-chain
     *      Uses checks-effects-interactions pattern and ReentrancyGuard for security
     *      FID tracking for multi-wallet abuse is handled off-chain in Supabase (analytics only)
     */
    function claim() external whenNotPaused nonReentrant {
        // SECURITY: Check if address has already claimed (on-chain enforcement)
        require(!hasClaimed[msg.sender], "FathomFaucet: Already claimed");

        // SECURITY: Verify sufficient token balance
        require(
            fathomToken.balanceOf(address(this)) >= claimAmount,
            "FathomFaucet: Insufficient faucet balance"
        );

        // SECURITY: Verify ETH claim amount is set and sufficient balance exists
        require(ethClaimAmount > 0, "FathomFaucet: ETH claim amount not set");
        require(
            address(this).balance >= ethClaimAmount,
            "FathomFaucet: Insufficient ETH balance"
        );

        // CHECKS-EFFECTS-INTERACTIONS: Update state BEFORE external calls
        // Mark as claimed immediately to prevent reentrancy
        hasClaimed[msg.sender] = true;
        totalClaims++;
        totalDistributed += claimAmount;
        totalEthDistributed += ethClaimAmount;

        // INTERACTIONS: External calls happen after state updates
        // Transfer tokens to claimer (SafeERC20 protects against malicious tokens)
        fathomToken.safeTransfer(msg.sender, claimAmount);

        // Transfer ETH to claimer
        // ReentrancyGuard protects against reentrancy attacks
        // Using low-level call with explicit error handling
        (bool sent, ) = payable(msg.sender).call{value: ethClaimAmount}("");
        require(sent, "FathomFaucet: ETH transfer failed");

        emit Claimed(msg.sender, claimAmount, ethClaimAmount, block.timestamp);
    }

    /**
     * @notice Check if an address has claimed
     * @param _address Address to check
     * @return true if address has claimed, false otherwise
     */
    function checkClaimed(address _address) external view returns (bool) {
        return hasClaimed[_address];
    }

    /**
     * @notice Get current faucet balance
     * @return Current balance of FATHOM tokens in the faucet
     */
    function getFaucetBalance() external view returns (uint256) {
        return fathomToken.balanceOf(address(this));
    }

    // ============ Admin Functions ============

    /**
     * @notice Update the claim amount
     * @param _newAmount New claim amount (in token units, 18 decimals)
     */
    function setClaimAmount(uint256 _newAmount) external onlyOwner {
        require(_newAmount > 0, "FathomFaucet: Invalid claim amount");

        uint256 oldAmount = claimAmount;
        claimAmount = _newAmount;

        emit ClaimAmountUpdated(oldAmount, _newAmount);
    }

    /**
     * @notice Update the ETH claim amount
     * @param _newAmount New ETH claim amount (in wei)
     */
    function setEthClaimAmount(uint256 _newAmount) external onlyOwner {
        uint256 oldAmount = ethClaimAmount;
        ethClaimAmount = _newAmount;

        emit EthClaimAmountUpdated(oldAmount, _newAmount);
    }

    /**
     * @notice Deposit tokens to the faucet
     * @dev Token approval must be done before calling this
     * @param _amount Amount of tokens to deposit
     */
    function depositTokens(uint256 _amount) external {
        require(_amount > 0, "FathomFaucet: Invalid amount");

        fathomToken.safeTransferFrom(msg.sender, address(this), _amount);

        emit TokensDeposited(msg.sender, _amount);
    }

    /**
     * @notice Emergency withdrawal of tokens (owner only)
     * @param _amount Amount of tokens to withdraw
     * @param _recipient Address to receive the tokens
     */
    function withdrawTokens(uint256 _amount, address _recipient) external onlyOwner {
        require(_recipient != address(0), "FathomFaucet: Invalid recipient");
        require(_amount > 0, "FathomFaucet: Invalid amount");

        fathomToken.safeTransfer(_recipient, _amount);

        emit TokensWithdrawn(_recipient, _amount);
    }

    /**
     * @notice Pause the faucet (emergency only)
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @notice Unpause the faucet
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    // ============ View Functions ============

    /**
     * @notice Get faucet statistics
     * @return balance Current faucet balance
     * @return amount Current claim amount
     * @return ethBalance Current ETH balance
     * @return ethAmount Current ETH claim amount
     * @return claims Total number of claims
     * @return distributed Total amount distributed
     * @return ethDistributed Total ETH distributed
     */
    function getFaucetStats() external view returns (
        uint256 balance,
        uint256 amount,
        uint256 ethBalance,
        uint256 ethAmount,
        uint256 claims,
        uint256 distributed,
        uint256 ethDistributed
    ) {
        balance = fathomToken.balanceOf(address(this));
        amount = claimAmount;
        ethBalance = address(this).balance;
        ethAmount = ethClaimAmount;
        claims = totalClaims;
        distributed = totalDistributed;
        ethDistributed = totalEthDistributed;
    }

    /**
     * @notice Receive ETH deposits
     * @dev Allows contract to receive ETH
     */
    receive() external payable {
        if (msg.value > 0) {
            emit EthDeposited(msg.sender, msg.value);
        }
    }

    /**
     * @notice Emergency withdrawal of ETH (owner only)
     * @param _amount Amount of ETH to withdraw
     * @param _recipient Address to receive the ETH
     */
    function withdrawEth(uint256 _amount, address payable _recipient) external onlyOwner {
        require(_recipient != address(0), "FathomFaucet: Invalid recipient");
        require(_amount > 0, "FathomFaucet: Invalid amount");
        require(address(this).balance >= _amount, "FathomFaucet: Insufficient ETH balance");

        // Transfer ETH with explicit error handling
        (bool sent, ) = _recipient.call{value: _amount}("");
        require(sent, "FathomFaucet: ETH transfer failed");

        emit EthWithdrawn(_recipient, _amount);
    }

    // ============ Upgrade Functions ============

    /**
     * @notice Authorize upgrade (UUPS pattern)
     * @dev Only owner can authorize upgrades
     * @param newImplementation Address of the new implementation contract
     */
    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {
        // Additional checks can be added here if needed
        // For example, verify the new implementation is valid
    }
}

