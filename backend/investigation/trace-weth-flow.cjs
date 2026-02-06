const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Trace WETH flow from RETAKE wallet through distribution
 * Uses Alchemy API to avoid rate limits
 */

const RETAKE_WALLET = process.env.RETAKE_WALLET_ADDRESS || "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89";
const STAKING_CONTRACT = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const FATHOM_WALLET = process.env.FATHOM_EVM_ADDRESS || "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";
const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD";
const CLANKER_FEE_LOCKER = "0xF3622742b1E446D92e45E22923Ef11C2fcD55D68";

const WETH_ABI = [
    "function balanceOf(address account) external view returns (uint256)",
    "function decimals() external view returns (uint8)",
    "event Transfer(address indexed from, address indexed to, uint256 value)"
];

const OUTPUT_DIR = path.join(__dirname);

async function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 TRACING WETH FLOW - TODAY'S ACTIVITY");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Use Alchemy API
    const alchemyKey = process.env.ALCHEMY_API_KEY;
    if (!alchemyKey) {
        console.error("❌ ERROR: ALCHEMY_API_KEY not set!");
        process.exit(1);
    }
    const rpcUrl = `https://base-mainnet.g.alchemy.com/v2/${alchemyKey}`;
    const provider = new ethers.JsonRpcProvider(rpcUrl);

    const weth = new ethers.Contract(WETH_ADDRESS, WETH_ABI, provider);

    const currentBlock = await provider.getBlockNumber();
    const oneDayAgo = Math.max(currentBlock - 7200, 0); // ~24 hours ago (1 block per 2 sec)

    console.log(`📦 Current Block: ${currentBlock}`);
    console.log(`📅 Checking blocks: ${oneDayAgo} to ${currentBlock}\n`);

    const result = {
        timestamp: new Date().toISOString(),
        currentBlock,
        fromBlock: oneDayAgo,
        wallets: {
            retake: RETAKE_WALLET,
            fathom: FATHOM_WALLET,
            staking: STAKING_CONTRACT,
            burn: BURN_ADDRESS
        },
        balances: {},
        transactions: []
    };

    // Get current balances
    console.log("💰 Checking current balances...\n");
    const retakeBalance = await weth.balanceOf(RETAKE_WALLET);
    const fathomBalance = await weth.balanceOf(FATHOM_WALLET);
    const stakingBalance = await weth.balanceOf(STAKING_CONTRACT);
    const burnBalance = await weth.balanceOf(BURN_ADDRESS);

    result.balances = {
        retake: ethers.formatEther(retakeBalance),
        fathom: ethers.formatEther(fathomBalance),
        staking: ethers.formatEther(stakingBalance),
        burn: ethers.formatEther(burnBalance)
    };

    console.log(`RETAKE Wallet: ${result.balances.retake} WETH`);
    console.log(`Fathom Wallet: ${result.balances.fathom} WETH`);
    console.log(`Staking Contract: ${result.balances.staking} WETH`);
    console.log(`Burn Address: ${result.balances.burn} WETH\n`);

    // Trace WETH transfers FROM RETAKE wallet (in chunks to avoid rate limits)
    console.log("🔍 Tracing WETH transfers FROM RETAKE wallet...\n");

    try {
        const transferFilter = weth.filters.Transfer(RETAKE_WALLET);
        const transfers = await weth.queryFilter(transferFilter, oneDayAgo, currentBlock);

        console.log(`Found ${transfers.length} WETH transfers FROM RETAKE wallet\n`);

        for (let i = 0; i < transfers.length; i++) {
            const event = transfers[i];
            const block = await provider.getBlock(event.blockNumber);
            const tx = await provider.getTransaction(event.transactionHash);

            result.transactions.push({
                txHash: event.transactionHash,
                blockNumber: event.blockNumber,
                timestamp: new Date(block.timestamp * 1000).toISOString(),
                from: event.args.from,
                to: event.args.to,
                amount: ethers.formatEther(event.args.value),
                value: event.args.value.toString(),
                functionName: tx.data.substring(0, 10) === "0xa9059cbb" ? "transfer" : "unknown"
            });

            console.log(`${i + 1}. Block ${event.blockNumber} (${new Date(block.timestamp * 1000).toLocaleString()})`);
            console.log(`   From: ${event.args.from}`);
            console.log(`   To: ${event.args.to}`);
            console.log(`   Amount: ${ethers.formatEther(event.args.value)} WETH`);
            console.log(`   TX: ${event.transactionHash}\n`);

            if (i < transfers.length - 1) {
                await delay(200); // Rate limit protection
            }
        }
    } catch (error) {
        console.error("Error tracing transfers:", error.message);
    }

    // Trace WETH transfers TO staking contract
    console.log("\n🔍 Tracing WETH transfers TO staking contract...\n");

    try {
        const stakingFilter = weth.filters.Transfer(null, STAKING_CONTRACT);
        const stakingTransfers = await weth.queryFilter(stakingFilter, oneDayAgo, currentBlock);

        console.log(`Found ${stakingTransfers.length} WETH transfers TO staking contract\n`);

        for (let i = 0; i < stakingTransfers.length; i++) {
            const event = stakingTransfers[i];
            const block = await provider.getBlock(event.blockNumber);

            console.log(`${i + 1}. Block ${event.blockNumber} (${new Date(block.timestamp * 1000).toLocaleString()})`);
            console.log(`   From: ${event.args.from}`);
            console.log(`   Amount: ${ethers.formatEther(event.args.value)} WETH`);
            console.log(`   TX: ${event.transactionHash}\n`);

            if (i < stakingTransfers.length - 1) {
                await delay(200);
            }
        }
    } catch (error) {
        console.error("Error tracing staking transfers:", error.message);
    }

    // Save results
    const outputFile = path.join(OUTPUT_DIR, `weth-flow-${Date.now()}.json`);
    fs.writeFileSync(outputFile, JSON.stringify(result, null, 2));

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`✅ Results saved to: ${outputFile}\n`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Error:", error.message);
        console.error(error.stack);
        process.exit(1);
    });
