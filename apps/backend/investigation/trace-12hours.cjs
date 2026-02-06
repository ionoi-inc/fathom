const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Thorough investigation of last 12 hours
 * Queries in 10-block chunks to avoid Alchemy limits
 */

const RETAKE_WALLET = process.env.RETAKE_WALLET_ADDRESS || "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89";
const STAKING_CONTRACT = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const FATHOM_WALLET = process.env.FATHOM_EVM_ADDRESS || "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";
const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD";
const CLANKER_FEE_LOCKER = "0xF3622742b1E446D92e45E22923Ef11C2fcD55D68";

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
            await delay(300); // Rate limit protection
        } catch (error) {
            console.error(`  Error querying blocks ${start}-${end}: ${error.message}`);
        }
    }
    return allEvents;
}

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 12-HOUR INVESTIGATION: WETH FLOW TRACE");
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
    const currentTime = Date.now();
    const twelveHoursAgo = currentTime - (12 * 60 * 60 * 1000);
    
    // Estimate blocks: ~1 block per 2 seconds = 21600 blocks in 12 hours
    const blocks12Hours = 21600;
    const fromBlock = Math.max(currentBlock - blocks12Hours, 0);

    console.log(`📦 Current Block: ${currentBlock}`);
    console.log(`📅 Investigating blocks: ${fromBlock} to ${currentBlock} (last 12 hours)\n`);

    const result = {
        timestamp: new Date().toISOString(),
        currentBlock,
        fromBlock,
        wallets: {
            retake: RETAKE_WALLET,
            fathom: FATHOM_WALLET,
            staking: STAKING_CONTRACT,
            burn: BURN_ADDRESS
        },
        balances: {},
        retakeTransfers: [],
        stakingTransfers: [],
        distributions: []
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

    // Trace WETH transfers FROM RETAKE wallet (in chunks)
    console.log("🔍 Tracing WETH transfers FROM RETAKE wallet (querying in 10-block chunks)...\n");
    
    try {
        const transferFilter = weth.filters.Transfer(RETAKE_WALLET);
        const transfers = await queryInChunks(weth, transferFilter, fromBlock, currentBlock, 10);
        
        console.log(`Found ${transfers.length} WETH transfers FROM RETAKE wallet\n`);
        
        for (let i = 0; i < transfers.length; i++) {
            const event = transfers[i];
            const block = await provider.getBlock(event.blockNumber);
            
            const transfer = {
                txHash: event.transactionHash,
                blockNumber: event.blockNumber,
                timestamp: new Date(block.timestamp * 1000).toISOString(),
                from: event.args.from,
                to: event.args.to,
                amount: ethers.formatEther(event.args.value),
                value: event.args.value.toString()
            };
            
            result.retakeTransfers.push(transfer);

            console.log(`${i + 1}. Block ${event.blockNumber} (${transfer.timestamp})`);
            console.log(`   From: ${event.args.from}`);
            console.log(`   To: ${event.args.to}`);
            console.log(`   Amount: ${transfer.amount} WETH`);
            console.log(`   TX: ${event.transactionHash}\n`);

            await delay(200);
        }
    } catch (error) {
        console.error("Error tracing RETAKE transfers:", error.message);
    }

    // Trace WETH transfers TO staking contract
    console.log("\n🔍 Tracing WETH transfers TO staking contract...\n");
    
    try {
        const stakingFilter = weth.filters.Transfer(null, STAKING_CONTRACT);
        const stakingTransfers = await queryInChunks(weth, stakingFilter, fromBlock, currentBlock, 10);
        
        console.log(`Found ${stakingTransfers.length} WETH transfers TO staking contract\n`);
        
        for (let i = 0; i < stakingTransfers.length; i++) {
            const event = stakingTransfers[i];
            const block = await provider.getBlock(event.blockNumber);
            
            const transfer = {
                txHash: event.transactionHash,
                blockNumber: event.blockNumber,
                timestamp: new Date(block.timestamp * 1000).toISOString(),
                from: event.args.from,
                amount: ethers.formatEther(event.args.value),
                value: event.args.value.toString()
            };
            
            result.stakingTransfers.push(transfer);

            console.log(`${i + 1}. Block ${event.blockNumber} (${transfer.timestamp})`);
            console.log(`   From: ${event.args.from}`);
            console.log(`   Amount: ${transfer.amount} WETH`);
            console.log(`   TX: ${event.transactionHash}\n`);

            await delay(200);
        }
    } catch (error) {
        console.error("Error tracing staking transfers:", error.message);
    }

    // Get FeesDistributedWETH events
    console.log("\n🔍 Getting FeesDistributedWETH events...\n");
    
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

    // Save results
    const outputFile = path.join(OUTPUT_DIR, `investigation-${Date.now()}.json`);
    fs.writeFileSync(outputFile, JSON.stringify(result, null, 2));
    
    // Create summary
    const summaryFile = path.join(OUTPUT_DIR, `summary-${Date.now()}.txt`);
    let summary = "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n";
    summary += "12-HOUR INVESTIGATION SUMMARY\n";
    summary += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n";
    summary += `Investigation Time: ${result.timestamp}\n`;
    summary += `Blocks: ${result.fromBlock} to ${result.currentBlock}\n\n`;
    summary += "CURRENT BALANCES:\n";
    summary += `  RETAKE Wallet: ${result.balances.retake} WETH\n`;
    summary += `  Fathom Wallet: ${result.balances.fathom} WETH\n`;
    summary += `  Staking Contract: ${result.balances.staking} WETH\n`;
    summary += `  Burn Address: ${result.balances.burn} WETH\n\n`;
    summary += `RETAKE WALLET TRANSFERS: ${result.retakeTransfers.length}\n`;
    summary += `STAKING CONTRACT TRANSFERS: ${result.stakingTransfers.length}\n`;
    summary += `DISTRIBUTIONS: ${result.distributions.length}\n\n`;
    
    if (result.distributions.length > 0) {
        summary += "DISTRIBUTION BREAKDOWN:\n";
        let totalDistributed = 0;
        let totalBurned = 0;
        result.distributions.forEach((d, i) => {
            totalDistributed += parseFloat(d.totalFees);
            totalBurned += parseFloat(d.toBurn);
            summary += `  ${i + 1}. ${d.totalFees} WETH total (${d.toBurn} WETH burned)\n`;
        });
        summary += `\nTOTAL DISTRIBUTED: ${totalDistributed.toFixed(6)} WETH\n`;
        summary += `TOTAL BURNED: ${totalBurned.toFixed(6)} WETH\n`;
    }
    
    fs.writeFileSync(summaryFile, summary);
    
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`✅ Full results saved to: ${outputFile}`);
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
