// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title TestWETH
 * @notice Simplified WETH for local testing
 */
contract TestWETH is ERC20 {
    constructor() ERC20("Wrapped Ether", "WETH") {}

    /**
     * @notice Deposit ETH and get WETH
     */
    function deposit() external payable {
        _mint(msg.sender, msg.value);
    }

    /**
     * @notice Withdraw WETH and get ETH
     */
    function withdraw(uint256 amount) external {
        _burn(msg.sender, amount);
        payable(msg.sender).transfer(amount);
    }

    /**
     * @notice Allow minting for testing
     */
    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    receive() external payable {
        deposit();
    }
}
