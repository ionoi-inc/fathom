const { ethers } = require("ethers");
require('dotenv').config();

/**
 * Check a specific wallet for Uniswap V3 positions
 */

const WALLET_ADDRESS = '0xdA644aF098c223A863164E68B8dDfd7870FA18Fd';
const UNISWAP_V3_POSITION_MANAGER = '0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1';
const FATHOM_TOKEN = '0x945320509683cFC75190684A8D258e8711353B07';

const POSITION_MANAGER_ABI = [
    'function balanceOf(address owner) external view returns (uint256)',
    'function tokenOfOwnerByIndex(address owner, uint256 index) external view returns (uint256)',
    'function positions(uint256 tokenId) external view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)'
];

const ERC20_ABI = [
    'function symbol() external view returns (string)',
    'function decimals() external view returns (uint8)'
];

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 CHECKING SPECIFIC WALLET FOR POSITIONS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    const provider = new ethers.JsonRpcProvider(
        process.env.BASE_RPC_URL || 'https://mainnet.base.org'
    );

    console.log(`\n📍 Wallet: ${WALLET_ADDRESS}`);

    const positionManager = new ethers.Contract(
        UNISWAP_V3_POSITION_MANAGER,
        POSITION_MANAGER_ABI,
        provider
    );

    // Get number of positions
    const balance = await positionManager.balanceOf(WALLET_ADDRESS);
    console.log(`\n📊 Total Uniswap V3 positions: ${balance.toString()}`);

    if (balance === 0n) {
        console.log("\n⚠️  No Uniswap V3 positions found");
        process.exit(0);
    }

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📋 POSITIONS FOUND:");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    for (let i = 0; i < Number(balance); i++) {
        try {
            const tokenId = await positionManager.tokenOfOwnerByIndex(WALLET_ADDRESS, i);
            console.log(`Position #${i + 1}`);
            console.log(`  Token ID: ${tokenId.toString()} ⭐`);

            const position = await positionManager.positions(tokenId);

            // Get token symbols
            const token0Contract = new ethers.Contract(position.token0, ERC20_ABI, provider);
            const token1Contract = new ethers.Contract(position.token1, ERC20_ABI, provider);

            let token0Symbol, token1Symbol, token0Decimals, token1Decimals;
            try {
                token0Symbol = await token0Contract.symbol();
                token0Decimals = await token0Contract.decimals();
            } catch (e) {
                token0Symbol = "Unknown";
                token0Decimals = 18;
            }

            try {
                token1Symbol = await token1Contract.symbol();
                token1Decimals = await token1Contract.decimals();
            } catch (e) {
                token1Symbol = "Unknown";
                token1Decimals = 18;
            }

            console.log(`  Pair: ${token0Symbol} / ${token1Symbol}`);
            console.log(`  Token0: ${position.token0}`);
            console.log(`  Token1: ${position.token1}`);
            console.log(`  Fee Tier: ${position.fee / 10000}%`);
            console.log(`  Liquidity: ${position.liquidity.toString()}`);

            // Show unclaimed fees
            const fees0 = ethers.formatUnits(position.tokensOwed0, token0Decimals);
            const fees1 = ethers.formatUnits(position.tokensOwed1, token1Decimals);

            console.log(`  Unclaimed Fees:`);
            console.log(`    ${token0Symbol}: ${fees0}`);
            console.log(`    ${token1Symbol}: ${fees1}`);

            // Check if this involves FATHOM token
            const isFathomPair =
                position.token0.toLowerCase() === FATHOM_TOKEN.toLowerCase() ||
                position.token1.toLowerCase() === FATHOM_TOKEN.toLowerCase();

            if (isFathomPair) {
                console.log(`  🎯 THIS IS A FATHOM PAIR! 🎯`);
                console.log(`\n  ⚠️  NOTE: You cannot claim fees from this position`);
                console.log(`  because it's owned by wallet: ${WALLET_ADDRESS}`);
                console.log(`  Only the owner can claim LP fees.`);
            }

            console.log("");
        } catch (error) {
            console.error(`  ❌ Error fetching position #${i + 1}:`, error.message);
            console.log("");
        }
    }

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
