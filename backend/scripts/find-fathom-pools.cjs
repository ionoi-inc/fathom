const { ethers } = require("ethers");
require('dotenv').config();

/**
 * Find all Uniswap V3 pools containing FATHOM token
 * Then check if your RETAKE wallet has positions in any of them
 */

const UNISWAP_V3_FACTORY = '0x33128a8fC17869897dcE68Ed26d1a5c5654214a5';
const UNISWAP_V3_POSITION_MANAGER = '0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1';
const FATHOM_TOKEN = '0x945320509683cFC75190684A8D258e8711353B07';
const WETH = '0x4200000000000000000000000000000000000006';

const FACTORY_ABI = [
    'function getPool(address tokenA, address tokenB, uint24 fee) external view returns (address pool)'
];

const POOL_ABI = [
    'function liquidity() external view returns (uint128)',
    'function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)',
    'function token0() external view returns (address)',
    'function token1() external view returns (address)',
    'function fee() external view returns (uint24)'
];

const POSITION_MANAGER_ABI = [
    'function balanceOf(address owner) external view returns (uint256)',
    'function tokenOfOwnerByIndex(address owner, uint256 index) external view returns (uint256)',
    'function positions(uint256 tokenId) external view returns (uint96 nonce, address operator, address token0, address token1, uint24 fee, int24 tickLower, int24 tickUpper, uint128 liquidity, uint256 feeGrowthInside0LastX128, uint256 feeGrowthInside1LastX128, uint128 tokensOwed0, uint128 tokensOwed1)'
];

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 FINDING FATHOM UNISWAP V3 POOLS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    const provider = new ethers.JsonRpcProvider(
        process.env.BASE_RPC_URL || 'https://mainnet.base.org'
    );

    const factory = new ethers.Contract(
        UNISWAP_V3_FACTORY,
        FACTORY_ABI,
        provider
    );

    console.log(`\n📍 FATHOM Token: ${FATHOM_TOKEN}`);
    console.log(`\n🔎 Checking common fee tiers for FATHOM/WETH pairs...`);

    // Common fee tiers: 0.01%, 0.05%, 0.3%, 1%
    const feeTiers = [100, 500, 3000, 10000];
    const pools = [];

    for (const fee of feeTiers) {
        try {
            const poolAddress = await factory.getPool(FATHOM_TOKEN, WETH, fee);

            if (poolAddress !== ethers.ZeroAddress) {
                const pool = new ethers.Contract(poolAddress, POOL_ABI, provider);
                const liquidity = await pool.liquidity();

                if (liquidity > 0n) {
                    pools.push({
                        address: poolAddress,
                        fee: fee / 10000,
                        liquidity: liquidity.toString()
                    });

                    console.log(`\n✅ Found active pool (${fee / 10000}% fee):`);
                    console.log(`   Address: ${poolAddress}`);
                    console.log(`   Liquidity: ${liquidity.toString()}`);
                }
            }
        } catch (error) {
            // Pool doesn't exist or error
        }
    }

    if (pools.length === 0) {
        console.log("\n⚠️  No active FATHOM/WETH pools found");
        console.log("\nThis could mean:");
        console.log("  1. FATHOM liquidity is paired with a different token");
        console.log("  2. The pool hasn't been created yet");
        console.log("  3. Different fee tiers are used");
        process.exit(0);
    }

    // Now check if RETAKE wallet has any positions
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 CHECKING YOUR WALLET FOR POSITIONS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    const privateKey = process.env.RETAKE_PRIVATE_KEY;
    if (!privateKey) {
        console.log("\n⚠️  RETAKE_PRIVATE_KEY not set - can't check for positions");
        console.log("Add it to .env to check if you have positions in these pools");
        process.exit(0);
    }

    const wallet = new ethers.Wallet(privateKey, provider);
    console.log(`\n📍 Wallet: ${wallet.address}`);

    const positionManager = new ethers.Contract(
        UNISWAP_V3_POSITION_MANAGER,
        POSITION_MANAGER_ABI,
        provider
    );

    // Check wallet balance on Base
    const ethBalance = await provider.getBalance(wallet.address);
    console.log(`   ETH Balance: ${ethers.formatEther(ethBalance)} ETH`);

    // Check if wallet owns the position NFT
    const nftBalance = await positionManager.balanceOf(wallet.address);
    console.log(`   Uniswap V3 Positions: ${nftBalance.toString()}`);

    if (nftBalance === 0n) {
        console.log("\n⚠️  No Uniswap V3 positions found in this wallet");
        console.log("\nNext steps:");
        console.log("  1. Create a FATHOM/WETH LP position on Uniswap V3");
        console.log("  2. Use one of these pools:");
        for (const pool of pools) {
            console.log(`     - ${pool.address} (${pool.fee}% fee)`);
        }
        console.log("  3. Run this script again to find your position token ID");
    } else {
        console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("📋 YOUR POSITIONS:");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

        for (let i = 0; i < Number(nftBalance); i++) {
            const tokenId = await positionManager.tokenOfOwnerByIndex(wallet.address, i);
            const position = await positionManager.positions(tokenId);

            console.log(`\nPosition #${i + 1}:`);
            console.log(`  Token ID: ${tokenId.toString()} ⭐`);
            console.log(`  Token0: ${position.token0}`);
            console.log(`  Token1: ${position.token1}`);
            console.log(`  Fee: ${position.fee / 10000}%`);
            console.log(`  Liquidity: ${position.liquidity.toString()}`);

            // Check if this is a FATHOM position
            const isFathom = position.token0.toLowerCase() === FATHOM_TOKEN.toLowerCase() ||
                           position.token1.toLowerCase() === FATHOM_TOKEN.toLowerCase();

            if (isFathom) {
                console.log(`  🎯 THIS IS YOUR FATHOM POSITION!`);
                console.log(`\n  Add to .env:`);
                console.log(`  CLANKER_POSITION_TOKEN_ID=${tokenId.toString()}`);
            }
        }
    }

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
