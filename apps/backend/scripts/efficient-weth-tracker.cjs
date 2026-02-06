const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

/**
 * EFFICIENT WETH Tracking Script
 *
 * Strategy: Query ONLY the events we need, not every transfer
 * 1. Query FeesDistributedWETH events (only ~51 events total based on stats)
 * 2. For each distribution, trace WETH transfers from that specific transaction
 * 3. Link everything together
 *
 * This is MUCH more efficient than scanning all transfers!
 */

// Addresses
const RETAKE_WALLET = process.env.RETAKE_WALLET_ADDRESS || "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89";
const FATHOM_WALLET = process.env.FATHOM_EVM_ADDRESS || "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
const STAKING_CONTRACT = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD";
const WETH_ADDRESS = "0x4200000000000000000000000000000006";
const CLANKER_FEE_LOCKER = "0xF3622742b1E446D92e45E22923Ef11C2fcD55D68";

// Load Supabase
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLIC_KEY;
if (!supabaseUrl || !supabaseKey) {
    console.error("❌ ERROR: Supabase credentials not found!");
    process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

const OUTPUT_REPORT_FILE = path.join(process.cwd(), "weth-flow-report.json");

async function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchEthPrice() {
    try {
        const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd');
        const data = await response.json();
        return data?.ethereum?.usd || 3000;
    } catch (e) {
        return 3000;
    }
}

async function getTrackingState(sourceName) {
    const { data } = await supabase
        .from('tracking_state')
        .select('*')
        .eq('source_name', sourceName)
        .single();
    return data || null;
}

async function updateTrackingState(sourceName, blockNumber, timestamp, totalProcessed) {
    const { error } = await supabase
        .from('tracking_state')
        .upsert({
            source_name: sourceName,
            last_processed_block: blockNumber,
            last_processed_timestamp: timestamp ? new Date(timestamp).toISOString() : null,
            total_processed: totalProcessed,
            last_updated: new Date().toISOString()
        }, { onConflict: 'source_name' });

    if (error) {
        console.error(`⚠️  Error updating tracking state for ${sourceName}:`, error.message);
    }
}

// ============================================================================
// STEP 1: Query ONLY FeesDistributedWETH events (EFFICIENT - only ~51 events)
// ============================================================================
async function getDistributions(provider, fromBlock, toBlock) {
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("1️⃣  GETTING FEE DISTRIBUTIONS (FeesDistributedWETH events)");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const STAKING_ABI = [
        "event FeesDistributedWETH(uint256 totalFees, uint256 toStakers, uint256 toTreasury, uint256 toBurn)",
        "function stakerFeePercent() external view returns (uint256)",
        "function treasuryFeePercent() external view returns (uint256)",
        "function burnFeePercent() external view returns (uint256)"
    ];
    const staking = new ethers.Contract(STAKING_CONTRACT, STAKING_ABI, provider);

    console.log(`📅 Querying blocks: ${fromBlock} to ${toBlock}\n`);

    try {
        // Check if we already have all distributions
        const { data: existing } = await supabase
            .from('fee_distributions')
            .select('tx_hash, block_number')
            .order('block_number', { ascending: true });

        const existingTxHashes = new Set((existing || []).map(d => d.tx_hash.toLowerCase()));
        console.log(`📊 Found ${existing.length || 0} existing distributions in database\n`);

        // Query events - use smaller chunks for free tier (10 blocks)
        const CHUNK_SIZE = 10;
        const allEvents = [];
        let lastBlock = fromBlock;

        // If we have existing distributions, only query from the last one
        if (existing && existing.length > 0) {
            const lastExisting = existing[existing.length - 1];
            lastBlock = Math.max(lastExisting.block_number + 1, fromBlock);
            console.log(`📍 Resuming from block ${lastBlock} (last existing: ${lastExisting.block_number})\n`);
        }

        if (lastBlock > toBlock) {
            console.log(`✅ Already up to date - no new distributions to process\n`);
            return existing || [];
        }

        // Process in 10-block chunks (free tier limit)
        for (let start = lastBlock; start <= toBlock; start += CHUNK_SIZE) {
            const end = Math.min(start + CHUNK_SIZE - 1, toBlock);

            try {
                const filter = staking.filters.FeesDistributedWETH();
                const events = await staking.queryFilter(filter, start, end);
                allEvents.push(...events);

                if (events.length > 0) {
                    console.log(`   📦 Blocks ${start}-${end}: Found ${events.length} distribution(s)`);
                }

                await sleep(300); // Rate limit protection
            } catch (error) {
                if (error.message.includes('10 block range')) {
                    // Free tier limit hit - need even smaller chunks
                    console.warn(`   ⚠️  Block range too large for free tier, processing individually...`);
                    for (let b = start; b <= end && b <= toBlock; b++) {
                        try {
                            const filter = staking.filters.FeesDistributedWETH();
                            const events = await staking.queryFilter(filter, b, b);
                            allEvents.push(...events);
                            await sleep(300);
                        } catch (e) {
                            console.error(`   ❌ Error at block ${b}: ${e.message}`);
                        }
                    }
                } else {
                    console.error(`   ❌ Error blocks ${start}-${end}: ${error.message}`);
                }
            }
        }

        console.log(`\n✅ Found ${allEvents.length} total distribution events\n`);

        // Save to database
        const ethPrice = await fetchEthPrice();
        let processed = 0;
        let skipped = 0;
        let errors = 0;

        for (const event of allEvents) {
            try {
                const txHash = event.transactionHash;

                if (existingTxHashes.has(txHash.toLowerCase())) {
                    skipped++;
                    continue;
                }

                const [totalFees, toStakers, toTreasury, toBurn] = event.args;
                const blockNumber = event.blockNumber;
                const block = await provider.getBlock(blockNumber);
                const timestamp = new Date(block.timestamp * 1000).toISOString();

                // Get percentages (approximate - may have changed over time)
                const stakerPercent = await staking.stakerFeePercent().catch(() => 6000n);
                const treasuryPercent = await staking.treasuryFeePercent().catch(() => 2500n);
                const burnPercent = await staking.burnFeePercent().catch(() => 1500n);

                // Insert into fee_distributions
                const { error } = await supabase.from('fee_distributions').insert({
                    timestamp,
                    block_number: Number(blockNumber),
                    tx_hash: txHash,
                    total_fees: ethers.formatEther(totalFees),
                    to_stakers: ethers.formatEther(toStakers),
                    to_treasury: ethers.formatEther(toTreasury),
                    to_burn: ethers.formatEther(toBurn),
                    staker_percent: Number(stakerPercent),
                    treasury_percent: Number(treasuryPercent),
                    burn_percent: Number(burnPercent),
                    claim_tx_hash: null
                });

                if (error) {
                    if (error.code === '23505') {
                        skipped++;
                    } else {
                        console.error(`  ❌ Error saving ${txHash}:`, error.message);
                        errors++;
                    }
                } else {
                    processed++;
                    console.log(`  ✅ ${txHash}: ${ethers.formatEther(totalFees)} WETH distributed`);
                }

                await sleep(50);
            } catch (error) {
                console.error(`  ❌ Error processing event:`, error.message);
                errors++;
            }
        }

        // Update tracking state
        if (allEvents.length > 0) {
            const lastBlockProcessed = Math.max(...allEvents.map(e => e.blockNumber));
            await updateTrackingState('distributions', lastBlockProcessed, Date.now(), processed);
        }

        console.log(`\n📊 Processed: ${processed}, Skipped: ${skipped}, Errors: ${errors}\n`);

        // Return all distributions (existing + new)
        const { data: allDistributions } = await supabase
            .from('fee_distributions')
            .select('*')
            .order('block_number', { ascending: true });

        return allDistributions || [];

    } catch (error) {
        console.error("❌ Error getting distributions:", error.message);
        return [];
    }
}

// ============================================================================
// STEP 2: For each distribution, trace WETH transfers FROM that transaction
// ============================================================================
async function traceDistributionTransfers(provider, distribution, distributions) {
    // For each distribution, we know:
    // - WETH came FROM somewhere TO staking contract (before distribution)
    // - After distribution: to stakers (stays in contract), to treasury, to burn

    const txHash = distribution.tx_hash;
    const blockNumber = distribution.block_number;

    try {
        // Get transaction receipt to see WETH transfers in this transaction
        const receipt = await provider.getTransactionReceipt(txHash);
        if (!receipt) return;

        const WETH_ABI = [
            "event Transfer(address indexed from, address indexed to, uint256 value)"
        ];
        const weth = new ethers.Contract(WETH_ADDRESS, WETH_ABI, provider);

        // Find Transfer events in this transaction
        const transferEvents = receipt.logs
            .filter(log => log.address.toLowerCase() === WETH_ADDRESS.toLowerCase())
            .map(log => {
                try {
                    return weth.interface.parseLog(log);
                } catch (e) {
                    return null;
                }
            })
            .filter(Boolean);

        // Save transfers to weth_transfers table
        const block = await provider.getBlock(blockNumber);
        const timestamp = new Date(block.timestamp * 1000).toISOString();

        for (const event of transferEvents) {
            if (!event || !event.args) continue;

            const [from, to, value] = event.args;
            const amount = ethers.formatEther(value);

            // Check if already exists
            const { data: existing } = await supabase
                .from('weth_transfers')
                .select('id')
                .eq('tx_hash', txHash)
                .eq('from_address', from.toLowerCase())
                .eq('to_address', to.toLowerCase())
                .eq('amount', amount)
                .single();

            if (existing) continue; // Already tracked

            // Determine type
            let transferType = 'distribution';
            if (to.toLowerCase() === BURN_ADDRESS.toLowerCase()) transferType = 'burn';
            else if (to.toLowerCase() === STAKING_CONTRACT.toLowerCase() && from.toLowerCase() !== STAKING_CONTRACT.toLowerCase()) transferType = 'distribution';
            else if (from.toLowerCase() === STAKING_CONTRACT.toLowerCase()) {
                if (to.toLowerCase() === FATHOM_WALLET.toLowerCase()) transferType = 'treasury';
                else if (to.toLowerCase() === BURN_ADDRESS.toLowerCase()) transferType = 'burn';
                else transferType = 'distribution';
            }

            // Insert
            await supabase.from('weth_transfers').insert({
                timestamp,
                block_number: blockNumber,
                tx_hash: txHash,
                from_address: from.toLowerCase(),
                to_address: to.toLowerCase(),
                amount,
                transfer_type: transferType,
                related_tx_hash: txHash
            });
        }

        await sleep(100);
    } catch (error) {
        console.error(`  ⚠️  Error tracing transfers for ${txHash}: ${error.message}`);
    }
}

// ============================================================================
// STEP 3: Query LP Fee Claims (only Collect events for RETAKE wallet)
// ============================================================================
async function getLPFeeClaims(provider, fromBlock, toBlock) {
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("2️⃣  GETTING LP FEE CLAIMS (Collect events for RETAKE wallet)");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Check tracking state
    const state = await getTrackingState('lp_fee_claims');
    let startBlock = state ? state.last_processed_block + 1 : fromBlock;

    if (startBlock > toBlock) {
        console.log(`✅ Already up to date - last processed: ${state.last_processed_block}\n`);
        return [];
    }

    console.log(`📅 Querying blocks: ${startBlock} to ${toBlock}\n`);

    const POSITION_MANAGER = "0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1";
    const POSITION_MANAGER_ABI = [
        "event Collect(uint256 indexed tokenId, address recipient, uint256 amount0Collect, uint256 amount1Collect)"
    ];
    const positionManager = new ethers.Contract(POSITION_MANAGER, POSITION_MANAGER_ABI, provider);

    // We need the position token ID - check existing fee_burns to find it
    const { data: existingClaims } = await supabase
        .from('fee_burns')
        .select('claim_tx_hash, block_number')
        .not('claim_tx_hash', 'is', null)
        .order('block_number', { ascending: true });

    const existingTxHashes = new Set((existingClaims || []).map(c => c.claim_tx_hash.toLowerCase()));
    console.log(`📊 Found ${existingClaims?.length || 0} existing claims in database\n`);

    // Query Collect events in small chunks
    const CHUNK_SIZE = 10;
    const allEvents = [];

    for (let start = startBlock; start <= toBlock; start += CHUNK_SIZE) {
        const end = Math.min(start + CHUNK_SIZE - 1, toBlock);

        try {
            const filter = positionManager.filters.Collect();
            const events = await positionManager.queryFilter(filter, start, end);

            // Filter by RETAKE wallet
            const retakeEvents = events.filter(event => {
                if (!event.args || event.args.length < 4) return false;
                const recipient = event.args[1];
                return recipient && recipient.toLowerCase() === RETAKE_WALLET.toLowerCase();
            });

            allEvents.push(...retakeEvents);

            if (retakeEvents.length > 0) {
                console.log(`   📦 Blocks ${start}-${end}: Found ${retakeEvents.length} Collect event(s) for RETAKE wallet`);
            }

            await sleep(300);
        } catch (error) {
            if (error.message.includes('10 block range')) {
                // Process individually
                for (let b = start; b <= end && b <= toBlock; b++) {
                    try {
                        const filter = positionManager.filters.Collect();
                        const events = await positionManager.queryFilter(filter, b, b);
                        const retakeEvents = events.filter(event => {
                            if (!event.args || event.args.length < 4) return false;
                            const recipient = event.args[1];
                            return recipient && recipient.toLowerCase() === RETAKE_WALLET.toLowerCase();
                        });
                        allEvents.push(...retakeEvents);
                        await sleep(300);
                    } catch (e) {
                        // Skip
                    }
                }
            }
        }
    }

    console.log(`\n✅ Found ${allEvents.length} Collect events for RETAKE wallet\n`);

    // Save to fee_burns
    const ethPrice = await fetchEthPrice();
    let processed = 0;
    let skipped = 0;

    for (const event of allEvents) {
        try {
            const txHash = event.transactionHash;

            if (existingTxHashes.has(txHash.toLowerCase())) {
                skipped++;
                continue;
            }

            const [tokenId, recipient, amount0, amount1] = event.args;
            const wethAmount = BigInt(amount1); // amount1 is WETH
            const blockNumber = event.blockNumber;
            const block = await provider.getBlock(blockNumber);
            const timestamp = new Date(block.timestamp * 1000).toISOString();

            if (wethAmount === 0n) {
                skipped++;
                continue;
            }

            const wethFormatted = parseFloat(ethers.formatEther(wethAmount));
            const usdValue = wethFormatted * ethPrice;

            // Insert into fee_burns
            const { error } = await supabase.from('fee_burns').insert({
                timestamp,
                block_number: Number(blockNumber),
                weth_claimed: wethFormatted.toString(),
                weth_for_burn: '0',
                weth_for_staking: '0',
                weth_for_treasury: '0',
                fathom_burned: '0',
                usd_value: usdValue,
                claim_tx_hash: txHash,
                swap_tx_hash: '',
                burn_tx_hash: '',
                staking_tx_hash: null,
                source: 'backfilled'
            });

            if (error) {
                if (error.code !== '23505') {
                    console.error(`  ❌ Error: ${error.message}`);
                }
                skipped++;
            } else {
                processed++;
                console.log(`  ✅ ${txHash}: ${wethFormatted.toFixed(6)} WETH`);
            }

            await sleep(50);
        } catch (error) {
            console.error(`  ❌ Error: ${error.message}`);
        }
    }

    // Update tracking state
    if (allEvents.length > 0) {
        const lastBlock = Math.max(...allEvents.map(e => e.blockNumber));
        await updateTrackingState('lp_fee_claims', lastBlock, Date.now(), processed);
    }

    console.log(`\n📊 Processed: ${processed}, Skipped: ${skipped}\n`);

    return allEvents;
}

// ============================================================================
// STEP 4: Generate Report
// ============================================================================
async function generateReport(provider, distributions) {
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📊 GENERATING COMPREHENSIVE REPORT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const report = {
        generatedAt: new Date().toISOString(),
        currentBlock: await provider.getBlockNumber(),
        addresses: {
            retakeWallet: RETAKE_WALLET,
            fathomWallet: FATHOM_WALLET,
            stakingContract: STAKING_CONTRACT,
            burnAddress: BURN_ADDRESS,
            weth: WETH_ADDRESS
        },
        summary: {},
        details: {}
    };

    // Get summaries from database
    const { data: feeBurns } = await supabase
        .from('fee_burns')
        .select('weth_claimed, usd_value');

    const { data: allDistributions } = await supabase
        .from('fee_distributions')
        .select('total_fees, to_stakers, to_treasury, to_burn');

    const { data: transfers } = await supabase
        .from('weth_transfers')
        .select('amount, transfer_type');

    const totalClaimed = feeBurns?.reduce((sum, r) => sum + parseFloat(r.weth_claimed || 0), 0) || 0;
    const totalUsdValue = feeBurns?.reduce((sum, r) => sum + parseFloat(r.usd_value || 0), 0) || 0;

    const totalDistributed = allDistributions?.reduce((sum, r) => sum + parseFloat(r.total_fees || 0), 0) || 0;
    const totalToStakers = allDistributions?.reduce((sum, r) => sum + parseFloat(r.to_stakers || 0), 0) || 0;
    const totalToTreasury = allDistributions?.reduce((sum, r) => sum + parseFloat(r.to_treasury || 0), 0) || 0;
    const totalBurned = allDistributions?.reduce((sum, r) => sum + parseFloat(r.to_burn || 0), 0) || 0;

    // Get current balances
    const weth = new ethers.Contract(WETH_ADDRESS, ["function balanceOf(address) view returns (uint256)"], provider);
    const balances = {
        retake: await weth.balanceOf(RETAKE_WALLET).then(b => ethers.formatEther(b)),
        fathom: await weth.balanceOf(FATHOM_WALLET).then(b => ethers.formatEther(b)),
        staking: await weth.balanceOf(STAKING_CONTRACT).then(b => ethers.formatEther(b)),
        burn: await weth.balanceOf(BURN_ADDRESS).then(b => ethers.formatEther(b))
    };

    report.summary = {
        feeClaims: {
            totalRecords: feeBurns?.length || 0,
            totalWETHClaimed: totalClaimed,
            totalUSDValue: totalUsdValue
        },
        distributions: {
            totalRecords: allDistributions?.length || 0,
            totalWETHDistributed: totalDistributed,
            totalToStakers,
            totalToTreasury,
            totalBurned
        },
        transfers: {
            totalRecords: transfers?.length || 0
        },
        currentBalances: balances
    };

    // Save report
    fs.writeFileSync(OUTPUT_REPORT_FILE, JSON.stringify(report, null, 2));

    console.log("✅ REPORT SUMMARY");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`Fee Claims: ${report.summary.feeClaims.totalRecords} records, ${report.summary.feeClaims.totalWETHClaimed.toFixed(6)} WETH ($${report.summary.feeClaims.totalUSDValue.toFixed(2)})`);
    console.log(`Distributions: ${report.summary.distributions.totalRecords} records`);
    console.log(`   Total Distributed: ${totalDistributed.toFixed(6)} WETH`);
    console.log(`   → To Stakers: ${totalToStakers.toFixed(6)} WETH`);
    console.log(`   → To Treasury: ${totalToTreasury.toFixed(6)} WETH`);
    console.log(`   → BURNED: ${totalBurned.toFixed(6)} WETH`);
    console.log(`\nCurrent Balances:`);
    console.log(`   RETAKE: ${balances.retake} WETH`);
    console.log(`   Fathom: ${balances.fathom} WETH`);
    console.log(`   Staking: ${balances.staking} WETH`);
    console.log(`   BURN: ${balances.burn} WETH`);
    console.log(`\n✅ Full report saved to: ${OUTPUT_REPORT_FILE}\n`);

    return report;
}

// ============================================================================
// MAIN
// ============================================================================
async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 EFFICIENT WETH FLOW TRACKING");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const currentBlock = await provider.getBlockNumber();

    console.log(`📦 Current Block: ${currentBlock}`);
    console.log(`🌐 RPC: ${rpcUrl.replace(/\/v2\/[^\/]+/, '/v2/***')}\n`);

    // Use staking deployment block (40768793) as starting point
    const fromBlock = 40768793;
    const toBlock = currentBlock;

    console.log(`📍 Scanning from block ${fromBlock} (staking deployment) to ${toBlock}`);
    console.log(`   Blocks to scan: ${toBlock - fromBlock} (~${Math.ceil((toBlock - fromBlock) / 10)} queries with 10-block chunks)\n`);

    // Step 1: Get distributions (most important - shows where WETH went)
    const distributions = await getDistributions(provider, fromBlock, toBlock);

    // Step 2: Trace transfers for each distribution
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("3️⃣  TRACING WETH TRANSFERS FOR EACH DISTRIBUTION");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    for (const dist of distributions) {
        await traceDistributionTransfers(provider, dist, distributions);
    }

    // Step 3: Get LP fee claims
    const claims = await getLPFeeClaims(provider, fromBlock, toBlock);

    // Step 4: Generate report
    const report = await generateReport(provider, distributions);

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ TRACKING COMPLETE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Fatal Error:", error.message);
        console.error(error.stack);
        process.exit(1);
    });
