const { ethers } = require("ethers");
require('dotenv').config();

/**
 * Script to find your Uniswap V3 position token IDs
 * This will show all NFT positions owned by your RETAKE wallet
 */

const UNISWAP_V3_POSITION_MANAGER = '0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1';
const FATHOM_TOKEN = '0x945320509683cfc75190684a8d258e8711353b07';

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
    console.log("🔍 FINDING UNISWAP V3 POSITIONS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    // Get RETAKE wallet address
    const privateKey = process.env.RETAKE_PRIVATE_KEY;
    if (!privateKey) {
        console.error("❌ RETAKE_PRIVATE_KEY not found in .env file");
        console.log("\nPlease add your RETAKE wallet private key to the .env file:");
        console.log("RETAKE_PRIVATE_KEY=0x...");
        process.exit(1);
    }

    const provider = new ethers.JsonRpcProvider(
        process.env.BASE_RPC_URL || 'https://mainnet.base.org'
    );

    const wallet = new ethers.Wallet(privateKey, provider);
    console.log("\n📍 Checking wallet:", wallet.address);

    const positionManager = new ethers.Contract(
        UNISWAP_V3_POSITION_MANAGER,
        POSITION_MANAGER_ABI,
        provider
    );

    // Get number of positions
    const balance = await positionManager.balanceOf(wallet.address);
    console.log(`\n📊 Total Uniswap V3 positions: ${balance.toString()}`);

    if (balance === 0n) {
        console.log("\n⚠️  No Uniswap V3 positions found for this wallet");
        console.log("\nPossible reasons:");
        console.log("  1. The wallet hasn't provided liquidity on Uniswap V3 yet");
        console.log("  2. Wrong wallet address in RETAKE_PRIVATE_KEY");
        console.log("  3. Positions are on a different network");
        process.exit(0);
    }

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📋 YOUR POSITIONS:");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    for (let i = 0; i < Number(balance); i++) {
        try {
            // Get token ID
            const tokenId = await positionManager.tokenOfOwnerByIndex(wallet.address, i);
            console.log(`Position #${i + 1}`);
            console.log(`  Token ID: ${tokenId.toString()} ⭐`);

            // Get position details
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
                console.log(`  🎯 THIS IS A FATHOM PAIR!`);
            }

            console.log("");
        } catch (error) {
            console.error(`  ❌ Error fetching position #${i + 1}:`, error.message);
            console.log("");
        }
    }

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ NEXT STEPS:");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("\n1. Find the position with FATHOM token");
    console.log("2. Copy the Token ID (marked with ⭐)");
    console.log("3. Add to your .env file:");
    console.log("   CLANKER_POSITION_TOKEN_ID=<your_token_id>");
    console.log("\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
