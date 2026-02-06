const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Trace ONLY transfers FROM staking contract TO burn address
 * Also trace FeesDistributedWETH events which show exact burn amounts
 */

const STAKING_CONTRACT = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";
const RETAKE_WALLET = process.env.RETAKE_WALLET_ADDRESS || "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89";
const FATHOM_WALLET = process.env.FATHOM_EVM_ADDRESS || "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";

const WETH_ABI = [
    "function balanceOf(address account) external view returns (uint256)",
    "event Transfer(address indexed from, address indexed to, uint256 value)"
];

const STAKING_ABI = [
    "event FeesDistributedWETH(uint256 totalFees, uint256 toStakers, uint256 toTreasury, uint256 toBurn)"
];

const OUTPUT_DIR = __dirname;

async function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function queryInChunks(contract, filter, fromBlock, toBlock, chunkSize = 10) {
    const allEvents = [];
    for (let start = fromBlock; start <= toBlock; start += chunkSize) {
        const end = Math.min(start + chunkSize - 1, toBlock);
        try {
            const events = await contract.queryFilter(filter, start, end);
            allEvents.push(...events);
            await delay(300);
        } catch (error) {
            console.error(`  Error blocks ${start}-${end}: ${error.message}`);
        }
    }
    return allEvents;
}

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 TRACING STAKING CONTRACT BURNS (Last 12 Hours)");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const alchemyKey = process.env.ALCHEMY_API_KEY;
    if (!alchemyKey) {
        console.error("❌ ERROR: ALCHEMY_API_KEY not set!");
        process.exit(1);
    }
    const rpcUrl = `https://base-mainnet.g.alchemy.com/v2/${alchemyKey}`;
    const provider = new ethers.JsonRpcProvider(rpcUrl);

    const weth = new ethers.Contract(WETH_ADDRESS, WETH_ABI, provider);
    const staking = new ethers.Contract(STAKING_CONTRACT, STAKING_ABI, provider);

    const currentBlock = await provider.getBlockNumber();
    const blocks12Hours = 21600;
    const fromBlock = Math.max(currentBlock - blocks12Hours, 0);

    console.log(`📦 Current Block: ${currentBlock}`);
    console.log(`📅 Checking blocks: ${fromBlock} to ${currentBlock}\n`);

    const result = {
        timestamp: new Date().toISOString(),
        currentBlock,
        fromBlock,
        distributions: [],
        stakingToBurnTransfers: []
    };

    // Get FeesDistributedWETH events (shows exact burn amounts from THIS contract)
    console.log("🔍 Getting FeesDistributedWETH events (shows exact burn amounts)...\n");
    
    try {
        const distFilter = staking.filters.FeesDistributedWETH();
        const distributions = await queryInChunks(staking, distFilter, fromBlock, currentBlock, 10);
        
        console.log(`Found ${distributions.length} distribution events\n`);
        
        for (let i = 0; i < distributions.length; i++) {
            const event = distributions[i];
            const block = await provider.getBlock(event.blockNumber);
            
            const dist = {
                txHash: event.transactionHash,
                blockNumber: event.blockNumber,
                timestamp: new Date(block.timestamp * 1000).toISOString(),
                totalFees: ethers.formatEther(event.args.totalFees),
                toStakers: ethers.formatEther(event.args.toStakers),
                toTreasury: ethers.formatEther(event.args.toTreasury),
                toBurn: ethers.formatEther(event.args.toBurn)
            };
            
            result.distributions.push(dist);

            console.log(`${i + 1}. Block ${event.blockNumber} (${dist.timestamp})`);
            console.log(`   Total: ${dist.totalFees} WETH`);
            console.log(`   → Stakers: ${dist.toStakers} WETH`);
            console.log(`   → Treasury: ${dist.toTreasury} WETH`);
            console.log(`   → BURNED: ${dist.toBurn} WETH`);
            console.log(`   TX: ${event.transactionHash}\n`);

            await delay(200);
        }
    } catch (error) {
        console.error("Error getting distributions:", error.message);
    }

    // Trace WETH transfers FROM staking contract TO burn address (ONLY our contract's burns)
    console.log("\n🔍 Tracing WETH transfers FROM staking contract TO burn address...\n");
    
    try {
        const burnFilter = weth.filters.Transfer(STAKING_CONTRACT, BURN_ADDRESS);
        const burns = await queryInChunks(weth, burnFilter, fromBlock, currentBlock, 10);
        
        console.log(`Found ${burns.length} WETH transfers FROM staking contract TO burn address\n`);
        
        for (let i = 0; i < burns.length; i++) {
            const event = burns[i];
            const block = await provider.getBlock(event.blockNumber);
            
            const burn = {
                txHash: event.transactionHash,
                blockNumber: event.blockNumber,
                timestamp: new Date(block.timestamp * 1000).toISOString(),
                amount: ethers.formatEther(event.args.value),
                value: event.args.value.toString()
            };
            
            result.stakingToBurnTransfers.push(burn);

            console.log(`${i + 1}. Block ${event.blockNumber} (${burn.timestamp})`);
            console.log(`   Amount: ${burn.amount} WETH`);
            console.log(`   TX: ${event.transactionHash}\n`);

            await delay(200);
        }
    } catch (error) {
        console.error("Error tracing burns:", error.message);
    }

    // Save results
    const outputFile = path.join(OUTPUT_DIR, `staking-burns-${Date.now()}.json`);
    fs.writeFileSync(outputFile, JSON.stringify(result, null, 2));
    
    // Create summary
    const summaryFile = path.join(OUTPUT_DIR, `burns-summary-${Date.now()}.txt`);
    let summary = "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n";
    summary += "STAKING CONTRACT BURN ANALYSIS (Last 12 Hours)\n";
    summary += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n";
    summary += `Investigation Time: ${result.timestamp}\n`;
    summary += `Blocks: ${result.fromBlock} to ${result.currentBlock}\n\n`;
    summary += `DISTRIBUTIONS: ${result.distributions.length}\n`;
    summary += `BURNS FROM CONTRACT: ${result.stakingToBurnTransfers.length}\n\n`;
    
    if (result.distributions.length > 0) {
        summary += "DISTRIBUTION BREAKDOWN:\n";
        let totalDistributed = 0;
        let totalBurned = 0;
        result.distributions.forEach((d, i) => {
            totalDistributed += parseFloat(d.totalFees);
            totalBurned += parseFloat(d.toBurn);
            summary += `  ${i + 1}. ${d.timestamp}\n`;
            summary += `     Total: ${d.totalFees} WETH\n`;
            summary += `     → Stakers: ${d.toStakers} WETH\n`;
            summary += `     → Treasury: ${d.toTreasury} WETH\n`;
            summary += `     → BURNED: ${d.toBurn} WETH\n`;
            summary += `     TX: ${d.txHash}\n\n`;
        });
        summary += `\nTOTAL FROM THIS CONTRACT:\n`;
        summary += `  Distributed: ${totalDistributed.toFixed(6)} WETH\n`;
        summary += `  BURNED: ${totalBurned.toFixed(6)} WETH\n`;
    } else {
        summary += "⚠️  NO DISTRIBUTIONS FOUND IN LAST 12 HOURS\n";
    }
    
    fs.writeFileSync(summaryFile, summary);
    
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`✅ Results saved to: ${outputFile}`);
    console.log(`✅ Summary saved to: ${summaryFile}\n`);
    console.log(summary);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Error:", error.message);
        console.error(error.stack);
        process.exit(1);
    });
