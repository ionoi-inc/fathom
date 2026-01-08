// SPDX-License-Identifier: MIT
pragma solidity ^0.8.22;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title MockUniswapV3PositionManager
 * @notice Simplified mock of Uniswap V3 NFT Position Manager for testing
 * @dev Only implements the functions needed for LP fee claiming tests
 */
contract MockUniswapV3PositionManager is ERC721 {
    uint256 private _nextTokenId = 1;

    struct Position {
        address token0;
        address token1;
        uint24 fee;
        uint128 liquidity;
        uint256 feeGrowthInside0LastX128;
        uint256 feeGrowthInside1LastX128;
        uint128 tokensOwed0;
        uint128 tokensOwed1;
    }

    mapping(uint256 => Position) public positions;

    event IncreaseLiquidity(
        uint256 indexed tokenId,
        uint128 liquidity,
        uint256 amount0,
        uint256 amount1
    );

    event Collect(
        uint256 indexed tokenId,
        address recipient,
        uint256 amount0,
        uint256 amount1
    );

    constructor() ERC721("Uniswap V3 Positions NFT-V1", "UNI-V3-POS") {}

    /**
     * @notice Create a new LP position
     * @dev Simplified version - just mints NFT and records position
     */
    function mint(
        address token0,
        address token1,
        uint24 fee,
        int24 tickLower,
        int24 tickUpper,
        uint256 amount0Desired,
        uint256 amount1Desired,
        uint256 amount0Min,
        uint256 amount1Min,
        address recipient,
        uint256 deadline
    ) external returns (
        uint256 tokenId,
        uint128 liquidity,
        uint256 amount0,
        uint256 amount1
    ) {
        // Transfer tokens from sender
        IERC20(token0).transferFrom(msg.sender, address(this), amount0Desired);
        IERC20(token1).transferFrom(msg.sender, address(this), amount1Desired);

        // Mint NFT
        tokenId = _nextTokenId++;
        _safeMint(recipient, tokenId);

        // Record position
        liquidity = uint128(amount0Desired + amount1Desired); // Simplified
        positions[tokenId] = Position({
            token0: token0,
            token1: token1,
            fee: fee,
            liquidity: liquidity,
            feeGrowthInside0LastX128: 0,
            feeGrowthInside1LastX128: 0,
            tokensOwed0: 0,
            tokensOwed1: 0
        });

        amount0 = amount0Desired;
        amount1 = amount1Desired;

        emit IncreaseLiquidity(tokenId, liquidity, amount0, amount1);
    }

    /**
     * @notice Simulate fee accumulation by adding fees to a position
     * @dev Test helper function - not in real Uniswap
     */
    function addFees(uint256 tokenId, uint128 amount0, uint128 amount1) external {
        Position storage position = positions[tokenId];
        position.tokensOwed0 += amount0;
        position.tokensOwed1 += amount1;
    }

    /**
     * @notice Collect accumulated fees
     * @dev This is the key function for LP fee claiming
     */
    function collect(
        uint256 tokenId,
        address recipient,
        uint128 amount0Max,
        uint128 amount1Max
    ) external returns (uint256 amount0, uint256 amount1) {
        Position storage position = positions[tokenId];

        // Calculate amounts to collect
        amount0 = amount0Max < position.tokensOwed0 ? amount0Max : position.tokensOwed0;
        amount1 = amount1Max < position.tokensOwed1 ? amount1Max : position.tokensOwed1;

        // Update owed amounts
        position.tokensOwed0 -= uint128(amount0);
        position.tokensOwed1 -= uint128(amount1);

        // Transfer tokens
        if (amount0 > 0) {
            IERC20(position.token0).transfer(recipient, amount0);
        }
        if (amount1 > 0) {
            IERC20(position.token1).transfer(recipient, amount1);
        }

        emit Collect(tokenId, recipient, amount0, amount1);
    }

    /**
     * @notice Get position info
     */
    function positions(uint256 tokenId) external view returns (
        uint96 nonce,
        address operator,
        address token0,
        address token1,
        uint24 fee,
        int24 tickLower,
        int24 tickUpper,
        uint128 liquidity,
        uint256 feeGrowthInside0LastX128,
        uint256 feeGrowthInside1LastX128,
        uint128 tokensOwed0,
        uint128 tokensOwed1
    ) {
        Position memory pos = positions[tokenId];
        return (
            0, // nonce
            address(0), // operator
            pos.token0,
            pos.token1,
            pos.fee,
            0, // tickLower
            0, // tickUpper
            pos.liquidity,
            pos.feeGrowthInside0LastX128,
            pos.feeGrowthInside1LastX128,
            pos.tokensOwed0,
            pos.tokensOwed1
        );
    }
}
