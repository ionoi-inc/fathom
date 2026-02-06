const { ethers } = require("ethers");
require('dotenv').config();

/**
 * Extract Uniswap V3 position token ID from a transaction
 *
 * Usage:
 *   node scripts/get-position-from-tx.cjs <transaction_hash>
 *
 * Example:
 *   node scripts/get-position-from-tx.cjs 0xb22b3b48b3fbffdee4a3b0359a30ffbe8c1339e3152eff0047f15adf82e51a29
 */

const TX_HASH = process.argv[2];

const POSITION_MANAGER_ABI = [
    'event IncreaseLiquidity(uint256 indexed tokenId, uint128 liquidity, uint256 amount0, uint256 amount1)',
    'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)'
];

async function main() {
    if (!TX_HASH) {
        console.error("❌ Please provide a transaction hash");
        console.log("\nUsage: node scripts/get-position-from-tx.cjs <transaction_hash>");
        console.log("Example: node scripts/get-position-from-tx.cjs 0xb22b3b48b3fbffdee4a3b0359a30ffbe8c1339e3152eff0047f15adf82e51a29");
        process.exit(1);
    }

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 EXTRACTING POSITION TOKEN ID FROM TX");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    const provider = new ethers.JsonRpcProvider(
        process.env.BASE_RPC_URL || 'https://mainnet.base.org'
    );

    console.log(`\n📍 Transaction: ${TX_HASH}`);

    // Get transaction receipt
    const receipt = await provider.getTransactionReceipt(TX_HASH);

    if (!receipt) {
        console.error("❌ Transaction not found");
        process.exit(1);
    }

    console.log(`✅ Transaction found in block ${receipt.blockNumber}`);

    // Create interface for parsing logs
    const iface = new ethers.Interface(POSITION_MANAGER_ABI);

    let tokenId = null;

    // Parse logs
    console.log(`\n🔍 Parsing ${receipt.logs.length} logs...`);

    for (const log of receipt.logs) {
        try {
            const parsed = iface.parseLog({
                topics: log.topics,
                data: log.data
            });

            if (parsed) {
                console.log(`\n✅ Found event: ${parsed.name}`);

                if (parsed.name === 'IncreaseLiquidity') {
                    tokenId = parsed.args.tokenId.toString();
                    console.log(`   Token ID: ${tokenId} ⭐`);
                    console.log(`   Liquidity Added: ${parsed.args.liquidity.toString()}`);
                    console.log(`   Amount0: ${ethers.formatUnits(parsed.args.amount0, 18)}`);
                    console.log(`   Amount1: ${ethers.formatUnits(parsed.args.amount1, 18)}`);
                }

                if (parsed.name === 'Transfer') {
                    console.log(`   From: ${parsed.args.from}`);
                    console.log(`   To: ${parsed.args.to}`);
                    console.log(`   Token ID: ${parsed.args.tokenId.toString()}`);
                }
            }
        } catch (e) {
            // Not a position manager event
        }
    }

    if (tokenId) {
        console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("✅ POSITION TOKEN ID FOUND!");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log(`\n🎯 Your Uniswap V3 Position Token ID: ${tokenId}`);
        console.log(`\nAdd this to your .env file:`);
        console.log(`CLANKER_POSITION_TOKEN_ID=${tokenId}`);
        console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    } else {
        console.log("\n⚠️  No position token ID found in this transaction");
        console.log("This might not be a liquidity add transaction");
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
