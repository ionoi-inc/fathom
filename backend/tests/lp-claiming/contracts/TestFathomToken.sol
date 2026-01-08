// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title TestFathomToken
 * @notice Simple ERC20 token for local testing
 * @dev Mints initial supply to deployer
 */
contract TestFathomToken is ERC20 {
    constructor() ERC20("Test Fathom", "TFTHM") {
        // Mint 1 billion tokens to deployer
        _mint(msg.sender, 1_000_000_000 * 10**18);
    }

    /**
     * @notice Allows minting more tokens for testing
     */
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}
