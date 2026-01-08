// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title MockUniswapV3SwapRouter
 * @notice Simplified mock of Uniswap V3 Swap Router for testing
 * @dev Uses a fixed exchange rate for simplicity
 */
contract MockUniswapV3SwapRouter {
    // Fixed exchange rate: 1 WETH = 1000 FATHOM
    uint256 public constant EXCHANGE_RATE = 1000;

    event Swap(
        address indexed tokenIn,
        address indexed tokenOut,
        uint256 amountIn,
        uint256 amountOut,
        address indexed recipient
    );

    struct ExactInputSingleParams {
        address tokenIn;
        address tokenOut;
        uint24 fee;
        address recipient;
        uint256 amountIn;
        uint256 amountOutMinimum;
        uint160 sqrtPriceLimitX96;
    }

    /**
     * @notice Swap exact input for output
     * @dev Simplified - uses fixed exchange rate
     */
    function exactInputSingle(ExactInputSingleParams calldata params)
        external
        returns (uint256 amountOut)
    {
        // Transfer tokenIn from sender
        IERC20(params.tokenIn).transferFrom(
            msg.sender,
            address(this),
            params.amountIn
        );

        // Calculate output amount (simplified rate)
        amountOut = params.amountIn * EXCHANGE_RATE;

        // Check slippage
        require(amountOut >= params.amountOutMinimum, "Too little received");

        // Transfer tokenOut to recipient
        IERC20(params.tokenOut).transfer(params.recipient, amountOut);

        emit Swap(
            params.tokenIn,
            params.tokenOut,
            params.amountIn,
            amountOut,
            params.recipient
        );
    }

    /**
     * @notice Fund the router with tokens for swaps
     * @dev Test helper - allows funding the router
     */
    function fund(address token, uint256 amount) external {
        IERC20(token).transferFrom(msg.sender, address(this), amount);
    }
}
