const { ethers } = require("hardhat");
const { createClient } = require("@supabase/supabase-js");
const fs = require("fs");
const path = require("path");

/**
 * Get Distributions with Proper Rate Limiting
 * Handles 429 errors with exponential backoff
 */

const STAKING_PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const RETAKE_WALLET = process.env.RETAKE_WALLET_ADDRESS || "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89";
const TREASURY_ADDRESS = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";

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

async function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function queryWithRetry(contract, filter, fromBlock, toBlock, maxRetries = 5) {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            const events = await contract.queryFilter(filter, fromBlock, toBlock);
            return events;
        } catch (error) {
            if (error.message.includes('429') || error.message.includes('compute units')) {
                // Rate limit - exponential backoff
                const delay = Math.min(1000 * Math.pow(2, attempt), 10000); // Max 10 seconds
                console.log(`   ⚠️  Rate limit hit, waiting ${delay/1000}s before retry ${attempt + 1}/${maxRetries}...`);
                await sleep(delay);
                continue;
            }
            throw error;
        }
    }
    throw new Error(`Failed after ${maxRetries} retries`);
}

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 GETTING DISTRIBUTIONS (with rate limiting)");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const staking = new ethers.Contract(STAKING_PROXY, STAKING_ABI, provider);
    const currentBlock = await provider.getBlockNumber();
    const fromBlock = 40768793; // Staking deployment
    const toBlock = currentBlock;

    console.log(`📦 Current Block: ${currentBlock}`);
    console.log(`📅 Querying: ${fromBlock} to ${toBlock} (${toBlock - fromBlock} blocks)\n`);

    // Check existing
    let existingDistributions = [];
    if (supabase) {
        const { data } = await supabase
            .from('fee_distributions')
            .select('tx_hash, block_number')
            .order('block_number', { ascending: true });
        existingDistributions = data || [];
        console.log(`📊 Found ${existingDistributions.length} existing in database\n`);
    }

    const filter = staking.filters.FeesDistributedWETH();
    const existingTxHashes = new Set(existingDistributions.map(d => d.tx_hash.toLowerCase()));

    // Query in 1000-block chunks with proper rate limiting
    const CHUNK_SIZE = 1000;
    let allEvents = [];
    const totalChunks = Math.ceil((toBlock - fromBlock) / CHUNK_SIZE);

    console.log(`📦 Processing ${totalChunks} chunks of ${CHUNK_SIZE} blocks each\n`);

    for (let start = fromBlock; start <= toBlock; start += CHUNK_SIZE) {
        const end = Math.min(start + CHUNK_SIZE - 1, toBlock);
        const chunkNum = Math.floor((start - fromBlock) / CHUNK_SIZE) + 1;

        try {
            const chunkEvents = await queryWithRetry(staking, filter, start, end);
            allEvents.push(...chunkEvents);

            if (chunkEvents.length > 0) {
                console.log(`   ✅ Chunk ${chunkNum}/${totalChunks} (${start}-${end}): Found ${chunkEvents.length} distribution(s)`);
            } else if (chunkNum % 10 === 0) {
                console.log(`   ⏳ Chunk ${chunkNum}/${totalChunks} (${start}-${end}): No events`);
            }

            // Rate limit protection - 500ms between chunks
            await sleep(500);
        } catch (error) {
            if (error.message.includes('10 block')) {
                // Free tier - use 10-block chunks
                console.log(`   ⚠️  Chunk ${chunkNum} too large, using 10-block chunks...`);
                for (let b = start; b <= end && b <= toBlock; b += 10) {
                    const bEnd = Math.min(b + 9, end, toBlock);
                    try {
                        const smallEvents = await queryWithRetry(staking, filter, b, bEnd);
                        allEvents.push(...smallEvents);
                        await sleep(300);
                    } catch (e) {
                        // Skip on persistent errors
                    }
                }
            } else {
                console.error(`   ❌ Chunk ${chunkNum} failed: ${error.message}`);
            }
        }
    }

    console.log(`\n✅ Found ${allEvents.length} total distribution events\n`);

    // Save to Supabase
    if (supabase && allEvents.length > 0) {
        console.log(`💾 Saving to Supabase...\n`);
        let saved = 0;
        let skipped = 0;

        for (const event of allEvents) {
            if (existingTxHashes.has(event.transactionHash.toLowerCase())) {
                skipped++;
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

                if (!error) {
                    saved++;
                    if (saved % 10 === 0) {
                        console.log(`   💾 Saved ${saved} distributions...`);
                    }
                } else if (error.code !== '23505') {
                    console.error(`   ⚠️  Error: ${error.message}`);
                } else {
                    skipped++;
                }
            } catch (e) {
                console.error(`   ⚠️  Error processing: ${e.message}`);
            }
        }

        console.log(`\n✅ Saved ${saved} new, skipped ${skipped} existing\n`);
    }

    // Generate summary
    const totalDistributed = allEvents.reduce((sum, e) => sum + Number(e.args.totalFees), 0n);
    const totalToStakers = allEvents.reduce((sum, e) => sum + Number(e.args.toStakers), 0n);
    const totalToTreasury = allEvents.reduce((sum, e) => sum + Number(e.args.toTreasury), 0n);
    const totalBurned = allEvents.reduce((sum, e) => sum + Number(e.args.toBurn), 0n);

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📊 SUMMARY");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`Total Distributions: ${allEvents.length}`);
    console.log(`Total Distributed: ${ethers.formatEther(totalDistributed)} WETH`);
    console.log(`→ To Stakers: ${ethers.formatEther(totalToStakers)} WETH`);
    console.log(`→ To Treasury: ${ethers.formatEther(totalToTreasury)} WETH`);
    console.log(`→ BURNED: ${ethers.formatEther(totalBurned)} WETH`);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Error:", error.message);
        process.exit(1);
    });
