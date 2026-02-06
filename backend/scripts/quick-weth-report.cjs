const { ethers } = require("hardhat");
const { createClient } = require("@supabase/supabase-js");
const fs = require("fs");
const path = require("path");

/**
 * QUICK WETH REPORT - Efficient approach
 *
 * Strategy: Query FeesDistributedWETH events directly (only ~51 events total)
 * This is MUCH faster than scanning all blocks!
 */

const STAKING_PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";
const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD";
const TREASURY_ADDRESS = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
const RETAKE_WALLET = process.env.RETAKE_WALLET_ADDRESS || "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89";

// Initialize Supabase
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
let supabase = null;
if (supabaseUrl && supabaseKey) {
    supabase = createClient(supabaseUrl, supabaseKey);
}

const OUTPUT_REPORT_FILE = path.join(process.cwd(), "weth-flow-report.json");

const STAKING_ABI = [
    "function stakerFeePercent() external view returns (uint256)",
    "function treasuryFeePercent() external view returns (uint256)",
    "function burnFeePercent() external view returns (uint256)",
    "event FeesDistributedWETH(uint256 totalFees, uint256 toStakers, uint256 toTreasury, uint256 toBurn)"
];

const ERC20_ABI = [
    "function balanceOf(address account) external view returns (uint256)"
];

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("⚡ QUICK WETH FLOW REPORT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const staking = new ethers.Contract(STAKING_PROXY, STAKING_ABI, provider);
    const weth = new ethers.Contract(WETH_ADDRESS, ERC20_ABI, provider);

    const currentBlock = await provider.getBlockNumber();
    console.log(`📦 Current Block: ${currentBlock}\n`);

    // Check if we already have data in Supabase
    let existingDistributions = [];
    if (supabase) {
        const { data } = await supabase
            .from('fee_distributions')
            .select('tx_hash, block_number')
            .order('block_number', { ascending: true });
        existingDistributions = data || [];
        console.log(`📊 Found ${existingDistributions.length} existing distributions in database\n`);
    }

    // Query FeesDistributedWETH events - try full range first (most efficient)
    const fromBlock = 40768793; // Staking deployment
    const toBlock = currentBlock;

    console.log(`📜 Querying FeesDistributedWETH events (blocks ${fromBlock} to ${toBlock})...\n`);

    let events = [];
    const existingTxHashes = new Set(existingDistributions.map(d => d.tx_hash.toLowerCase()));

    const filter = staking.filters.FeesDistributedWETH();
    let allEvents = [];

    // Try full range first, then fall back to 2000-block chunks (paid tier limit)
    try {
        console.log(`   Trying full range query...`);
        allEvents = await staking.queryFilter(filter, fromBlock, toBlock);
        console.log(`✅ Found ${allEvents.length} distribution events (full range)\n`);
    } catch (error) {
        if (error.message.includes('block range') || error.message.includes('10 block') || error.message.includes('2000')) {
            console.log(`   Using 2000-block chunks (paid tier compatible)...\n`);

            const CHUNK_SIZE = 2000; // Paid tier allows up to 2000 blocks
            const totalChunks = Math.ceil((toBlock - fromBlock) / CHUNK_SIZE);
            let processedChunks = 0;

            for (let start = fromBlock; start <= toBlock; start += CHUNK_SIZE) {
                const end = Math.min(start + CHUNK_SIZE - 1, toBlock);
                try {
                    const chunkEvents = await staking.queryFilter(filter, start, end);
                    allEvents.push(...chunkEvents);
                    processedChunks++;

                    if (chunkEvents.length > 0) {
                        console.log(`   📦 Blocks ${start}-${end}: Found ${chunkEvents.length} distribution(s)`);
                    }

                    if (processedChunks % 10 === 0) {
                        console.log(`   ⏳ Progress: ${processedChunks}/${totalChunks} chunks`);
                    }

                    await new Promise(resolve => setTimeout(resolve, 100)); // Small delay
                } catch (chunkError) {
                    // If 2000 fails, try 10-block chunks (free tier fallback)
                    if (chunkError.message.includes('10 block')) {
                        console.log(`   ⚠️  Chunk too large, using 10-block chunks for ${start}-${end}...`);
                        for (let b = start; b <= end && b <= toBlock; b += 10) {
                            const bEnd = Math.min(b + 9, end, toBlock);
                            try {
                                const smallChunkEvents = await staking.queryFilter(filter, b, bEnd);
                                allEvents.push(...smallChunkEvents);
                                await new Promise(resolve => setTimeout(resolve, 200));
                            } catch (e) {
                                // Skip
                            }
                        }
                    } else {
                        console.error(`   ❌ Error blocks ${start}-${end}: ${chunkError.message}`);
                    }
                }
            }
            console.log(`\n✅ Found ${allEvents.length} total distribution events (${processedChunks} chunks)\n`);
        } else {
            throw error;
        }
    }

    events = allEvents;

    // Save new events to Supabase
    if (supabase && events.length > 0) {
        console.log(`💾 Saving new events to Supabase...\n`);
        let saved = 0;
        let skipped = 0;

        for (const event of events) {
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
                } else if (error.code !== '23505') {
                    console.error(`   ⚠️  Error saving ${event.transactionHash}: ${error.message}`);
                } else {
                    skipped++;
                }
            } catch (e) {
                console.error(`   ⚠️  Error processing ${event.transactionHash}: ${e.message}`);
            }
        }
        console.log(`✅ Saved ${saved} new, skipped ${skipped} existing distributions\n`);
    }

    // Get all distributions for report
    let allDistributions = [];
    if (supabase) {
        const { data } = await supabase
            .from('fee_distributions')
            .select('*')
            .order('block_number', { ascending: false });
        allDistributions = data || [];
    } else {
        // Convert events to distribution format
        allDistributions = events.map(e => ({
            block_number: e.blockNumber,
            tx_hash: e.transactionHash,
            total_fees: ethers.formatEther(e.args.totalFees),
            to_stakers: ethers.formatEther(e.args.toStakers),
            to_treasury: ethers.formatEther(e.args.toTreasury),
            to_burn: ethers.formatEther(e.args.toBurn)
        }));
    }

    // Calculate totals
    const totalDistributed = allDistributions.reduce((sum, d) => sum + parseFloat(d.total_fees || 0), 0);
    const totalToStakers = allDistributions.reduce((sum, d) => sum + parseFloat(d.to_stakers || 0), 0);
    const totalToTreasury = allDistributions.reduce((sum, d) => sum + parseFloat(d.to_treasury || 0), 0);
    const totalBurned = allDistributions.reduce((sum, d) => sum + parseFloat(d.to_burn || 0), 0);

    // Get balances
    const contractBalance = await weth.balanceOf(STAKING_PROXY);
    const treasuryBalance = await weth.balanceOf(TREASURY_ADDRESS);
    const burnBalance = await weth.balanceOf(BURN_ADDRESS);
    const retakeBalance = await weth.balanceOf(RETAKE_WALLET);

    // Get fee claims if available
    let feeClaims = { totalRecords: 0, totalWETHClaimed: 0, totalUSDValue: 0 };
    if (supabase) {
        const { data: feeBurns } = await supabase
            .from('fee_burns')
            .select('weth_claimed, usd_value');
        if (feeBurns) {
            feeClaims.totalRecords = feeBurns.length;
            feeClaims.totalWETHClaimed = feeBurns.reduce((sum, r) => sum + parseFloat(r.weth_claimed || 0), 0);
            feeClaims.totalUSDValue = feeBurns.reduce((sum, r) => sum + parseFloat(r.usd_value || 0), 0);
        }
    }

    // Generate report
    const report = {
        generatedAt: new Date().toISOString(),
        currentBlock,
        addresses: {
            retakeWallet: RETAKE_WALLET,
            fathomWallet: TREASURY_ADDRESS,
            stakingContract: STAKING_PROXY,
            burnAddress: BURN_ADDRESS,
            weth: WETH_ADDRESS
        },
        summary: {
            feeClaims,
            distributions: {
                totalRecords: allDistributions.length,
                totalWETHDistributed: totalDistributed,
                totalToStakers,
                totalToTreasury,
                totalBurned
            },
            currentBalances: {
                retake: ethers.formatEther(retakeBalance),
                fathom: ethers.formatEther(treasuryBalance),
                staking: ethers.formatEther(contractBalance),
                burn: ethers.formatEther(burnBalance)
            }
        },
        details: {
            recentDistributions: allDistributions.slice(0, 20)
        }
    };

    fs.writeFileSync(OUTPUT_REPORT_FILE, JSON.stringify(report, null, 2));

    // Display summary
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📊 WETH FLOW REPORT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
    console.log(`Fee Claims: ${feeClaims.totalRecords} records, ${feeClaims.totalWETHClaimed.toFixed(6)} WETH ($${feeClaims.totalUSDValue.toFixed(2)})`);
    console.log(`Distributions: ${allDistributions.length} records`);
    console.log(`   Total Distributed: ${totalDistributed.toFixed(6)} WETH`);
    console.log(`   → To Stakers: ${totalToStakers.toFixed(6)} WETH (${((totalToStakers / totalDistributed) * 100).toFixed(2)}%)`);
    console.log(`   → To Treasury: ${totalToTreasury.toFixed(6)} WETH (${((totalToTreasury / totalDistributed) * 100).toFixed(2)}%)`);
    console.log(`   → BURNED: ${totalBurned.toFixed(6)} WETH (${((totalBurned / totalDistributed) * 100).toFixed(2)}%)`);
    console.log(`\nCurrent Balances:`);
    console.log(`   RETAKE: ${report.summary.currentBalances.retake} WETH`);
    console.log(`   Fathom: ${report.summary.currentBalances.fathom} WETH`);
    console.log(`   Staking: ${report.summary.currentBalances.staking} WETH`);
    console.log(`   BURN: ${report.summary.currentBalances.burn} WETH`);
    console.log(`\n✅ Full report saved to: ${OUTPUT_REPORT_FILE}\n`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Error:", error.message);
        console.error(error.stack);
        process.exit(1);
    });
