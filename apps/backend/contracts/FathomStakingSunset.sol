// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "./FathomStaking.sol";

/**
 * @title FathomStakingSunset
 * @notice V2 implementation for sunsetting - allows admin to return all stakes
 */
contract FathomStakingSunset is FathomStaking {

    event EmergencyUnstake(address indexed user, uint256 indexed stakeIndex, uint256 amount);
    event EmergencyTokenWithdrawal(address indexed token, address indexed to, uint256 amount);
    event ContractSunset(uint256 timestamp);
    
    bool public isSunset;
    
    /**
     * @notice Mark contract as sunset - prevents new stakes
     */
    function sunset() external onlyOwner {
        isSunset = true;
        emit ContractSunset(block.timestamp);
    }
    
    /**
     * @notice Admin unstake for a specific user's stake
     * @param user Address of the staker
     * @param stakeIndex Index of their stake
     */
    function adminUnstake(address user, uint256 stakeIndex) external onlyOwner nonReentrant {
        require(isSunset, "Must sunset first");
        require(stakeIndex < userStakes[user].length, "Invalid stake index");
        
        Stake storage userStake = userStakes[user][stakeIndex];
        require(userStake.amount > 0, "Already unstaked");
        
        uint256 amount = userStake.amount;
        uint256 weightedAmount = userStake.weightedAmount;
        
        // Claim any pending fees for user first
        uint256 pending = _pendingFees(userStake);
        if (pending > 0) {
            userStake.feeDebt = (userStake.weightedAmount * feePerWeightedStake) / 1e18;
            unclaimedFees -= pending;
            require(wethToken.transfer(user, pending), "WETH transfer failed");
            emit FeesClaimed(user, pending);
        }
        
        // Update state
        userStake.amount = 0;
        userStake.weightedAmount = 0;
        totalStaked[user] -= amount;
        totalWeightedStake -= weightedAmount;
        
        // Return FATHOM tokens
        require(fathomToken.transfer(user, amount), "Transfer failed");
        
        emit EmergencyUnstake(user, stakeIndex, amount);
    }
    
    
    /**
     * @notice Emergency withdraw any stuck tokens
     */
    function emergencyWithdrawToken(
        address token,
        address to,
        uint256 amount
    ) external onlyOwner {
        require(isSunset, "Must sunset first");
        require(token != address(0), "Invalid token");
        require(to != address(0), "Invalid recipient");
        
        IERC20(token).transfer(to, amount);
        emit EmergencyTokenWithdrawal(token, to, amount);
    }
    
    /**
     * @notice Override stake to prevent new stakes during sunset
     */
    function stake(uint256, uint256) external pure override {
        revert("Contract is sunset");
    }
}
