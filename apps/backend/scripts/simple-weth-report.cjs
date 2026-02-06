const { ethers } = require("hardhat");
const { createClient } = require("@supabase/supabase-js");
const fs = require("fs");
const path = require("path");

/**
 * SIMPLE WETH REPORT - With proper rate limiting
 *
 * Uses exponential backoff for 429 errors
 * Adds delays between requests
 */

const STAKING_PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";
const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD";
const TREASURY_ADDRESS = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
const RETAKE_WALLET = process.env.RETAKE_WALLET_ADDRESS || "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
let supabase = null;
if (supabaseUrl && supabaseKey) {
    supabase = createClient(supabaseUrl, supabaseKey);
}

const STAKING_ABI = [
    "function stakerFeePercent() external view returns (uint256)",
    "function treasuryFeePercent() external view returns (uint256)",
    "function burnFeePercent() external view returns (uint256)",
    "event FeesDistributedWETH(uint256 totalFees, uint256 toStakers, uint256 toTreasury, uint256 toBurn)"
];

const ERC20_ABI = ["function balanceOf(address account) external view returns (uint256)"];

async function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function queryWithRetry(contract, filter, fromBlock, toBlock, maxRetries = 5) {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            return await contract.queryFilter(filter, fromBlock, toBlock);
        } catch (error) {
            if (error.message.includes('429') || error.message.includes('compute units')) {
                const delay = Math.min(1000 * Math.pow(2, attempt), 10000); // Exponential backoff, max 10s
                console.log(`   ⚠️  Rate limited, waiting ${delay/1000}s before retry ${attempt + 1}/${maxRetries}...`);
                await sleep(delay);
                continue;
            }
            throw error;
        }
    }
    throw new Error('Max retries exceeded');
}

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("⚡ SIMPLE WETH REPORT (with rate limiting)");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const staking = new ethers.Contract(STAKING_PROXY, STAKING_ABI, provider);
    const weth = new ethers.Contract(WETH_ADDRESS, ERC20_ABI, provider);

    const currentBlock = await provider.getBlockNumber();
    console.log(`📦 Current Block: ${currentBlock}\n`);

    const fromBlock = 40768793;
    const toBlock = currentBlock;
    const filter = staking.filters.FeesDistributedWETH();

    console.log(`📜 Querying distributions (blocks ${fromBlock} to ${toBlock})...`);
    console.log(`   Using 2000-block chunks with rate limiting...\n`);

    let allEvents = [];
    const CHUNK_SIZE = 2000;
    const totalChunks = Math.ceil((toBlock - fromBlock) / CHUNK_SIZE);

    for (let start = fromBlock; start <= toBlock; start += CHUNK_SIZE) {
        const end = Math.min(start + CHUNK_SIZE - 1, toBlock);
        const chunkNum = Math.floor((start - fromBlock) / CHUNK_SIZE) + 1;

        try {
            const chunkEvents = await queryWithRetry(staking, filter, start, end);
            allEvents.push(...chunkEvents);

            if (chunkEvents.length > 0) {
                console.log(`   ✅ Chunk ${chunkNum}/${totalChunks} (${start}-${end}): Found ${chunkEvents.length} distribution(s)`);
            } else if (chunkNum % 10 === 0) {
                console.log(`   ⏳ Chunk ${chunkNum}/${totalChunks}...`);
            }

            await sleep(500); // Delay between chunks
        } catch (error) {
            console.error(`   ❌ Chunk ${chunkNum} failed: ${error.message}`);
            // Continue to next chunk
        }
    }

    console.log(`\n✅ Found ${allEvents.length} total distribution events\n`);

    // Save to Supabase
    if (supabase && allEvents.length > 0) {
        console.log(`💾 Saving to Supabase...\n`);
        let saved = 0;

        // Get existing
        const { data: existing } = await supabase
            .from('fee_distributions')
            .select('tx_hash');
        const existingTxHashes = new Set((existing || []).map(d => d.tx_hash.toLowerCase()));

        for (const event of allEvents) {
            if (existingTxHashes.has(event.transactionHash.toLowerCase())) {
                continue;
            }

            try {
                const block = await provider.getBlock(event.blockNumber);
                const timestamp = new Date(block.timestamp * 1000).toISOString();
                const stakerPercent = await staking.stakerFeePercent().catch(() => 6000n);
                const treasuryPercent = await staking.treasuryFeePercent().catch(() => 2500n);
                const burnPercent = await staking.burnFeePercent().catch(() => 1500n);

                const { error } = await supabase.from('fee_distributions').insert({
                    timestamp,
                    block_number: event.blockNumber,
                    tx_hash: event.transactionHash,
                    total_fees: ethers.formatEther(event.args.totalFees),
                    to_stakers: ethers.formatEther(event.args.toStakers),
                    to_treasury: ethers.formatEther(event.args.toTreasury),
                    to_burn: ethers.formatEther(event.args.toBurn),
                    staker_percent: Number(stakerPercent),
                    treasury_percent: Number(treasuryPercent),
                    burn_percent: Number(burnPercent),
                    claim_tx_hash: null
                });

                if (!error) saved++;
                await sleep(50);
            } catch (e) {
                // Skip
            }
        }
        console.log(`✅ Saved ${saved} new distributions\n`);
    }

    // Generate report
    const balances = {
        retake: await weth.balanceOf(RETAKE_WALLET),
        fathom: await weth.balanceOf(TREASURY_ADDRESS),
        staking: await weth.balanceOf(STAKING_PROXY),
        burn: await weth.balanceOf(BURN_ADDRESS)
    };

    const totalDistributed = allEvents.reduce((sum, e) => sum + e.args.totalFees, 0n);
    const totalToStakers = allEvents.reduce((sum, e) => sum + e.args.toStakers, 0n);
    const totalToTreasury = allEvents.reduce((sum, e) => sum + e.args.toTreasury, 0n);
    const totalBurned = allEvents.reduce((sum, e) => sum + e.args.toBurn, 0n);

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📊 SUMMARY");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`Distributions: ${allEvents.length} events`);
    console.log(`   Total: ${ethers.formatEther(totalDistributed)} WETH`);
    console.log(`   → Stakers: ${ethers.formatEther(totalToStakers)} WETH`);
    console.log(`   → Treasury: ${ethers.formatEther(totalToTreasury)} WETH`);
    console.log(`   → BURNED: ${ethers.formatEther(totalBurned)} WETH`);
    console.log(`\nCurrent Balances:`);
    console.log(`   RETAKE: ${ethers.formatEther(balances.retake)} WETH`);
    console.log(`   Fathom: ${ethers.formatEther(balances.fathom)} WETH`);
    console.log(`   Staking: ${ethers.formatEther(balances.staking)} WETH`);
    console.log(`   BURN: ${ethers.formatEther(balances.burn)} WETH\n`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Error:", error.message);
        process.exit(1);
    });
