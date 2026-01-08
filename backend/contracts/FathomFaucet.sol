// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title FathomFaucet
 * @notice Secure faucet for distributing FATHOM tokens
 * @dev One claim per address, enforced on-chain
 *      FID tracking for multi-wallet abuse prevention is handled off-chain in Supabase
 */
contract FathomFaucet is Ownable, Pausable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // ============ State Variables ============

    /// @notice FATHOM token contract
    IERC20 public immutable fathomToken;

    /// @notice Amount of tokens to claim per address
    uint256 public claimAmount;

    /// @notice Track which addresses have claimed
    mapping(address => bool) public hasClaimed;

    /// @notice Total number of claims
    uint256 public totalClaims;

    /// @notice Total amount of tokens distributed
    uint256 public totalDistributed;

    // ============ Events ============

    /// @notice Emitted when a user claims tokens
    event Claimed(address indexed claimer, uint256 amount, uint256 timestamp);

    /// @notice Emitted when claim amount is updated
    event ClaimAmountUpdated(uint256 oldAmount, uint256 newAmount);

    /// @notice Emitted when tokens are deposited to the faucet
    event TokensDeposited(address indexed depositor, uint256 amount);

    /// @notice Emitted when tokens are withdrawn (emergency only)
    event TokensWithdrawn(address indexed recipient, uint256 amount);

    // ============ Constructor ============

    /**
     * @param _fathomToken Address of FATHOM token contract
     * @param _claimAmount Initial claim amount (in token units, 18 decimals)
     */
    constructor(
        address _fathomToken,
        uint256 _claimAmount
    ) Ownable(msg.sender) {
        require(_fathomToken != address(0), "FathomFaucet: Invalid token address");
        require(_claimAmount > 0, "FathomFaucet: Invalid claim amount");

        fathomToken = IERC20(_fathomToken);
        claimAmount = _claimAmount;
    }

    // ============ Public Functions ============

    /**
     * @notice Claim FATHOM tokens from the faucet
     * @dev Can only claim once per address, enforced on-chain
     *      FID tracking for multi-wallet abuse is handled off-chain
     */
    function claim() external whenNotPaused nonReentrant {
        require(!hasClaimed[msg.sender], "FathomFaucet: Already claimed");
        require(
            fathomToken.balanceOf(address(this)) >= claimAmount,
            "FathomFaucet: Insufficient faucet balance"
        );

        // Mark as claimed before transfer (checks-effects-interactions pattern)
        hasClaimed[msg.sender] = true;
        totalClaims++;
        totalDistributed += claimAmount;

        // Transfer tokens to claimer
        fathomToken.safeTransfer(msg.sender, claimAmount);

        emit Claimed(msg.sender, claimAmount, block.timestamp);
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
     * @return claims Total number of claims
     * @return distributed Total amount distributed
     */
    function getFaucetStats() external view returns (
        uint256 balance,
        uint256 amount,
        uint256 claims,
        uint256 distributed
    ) {
        balance = fathomToken.balanceOf(address(this));
        amount = claimAmount;
        claims = totalClaims;
        distributed = totalDistributed;
    }
}

