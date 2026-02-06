const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

/**
 * Comprehensive WETH Flow Backfill Script
 *
 * This script backfills all historical WETH flow data:
 * 1. LP Fee Claims (Collect events) -> fee_burns table
 * 2. Fee Distributions (FeesDistributedWETH events) -> fee_distributions table
 * 3. WETH Transfers (Transfer events) -> weth_transfers table
 *
 * Features:
 * - Resume capability using tracking_state table
 * - Chunked processing (2000 blocks at a time)
 * - Retry logic with exponential backoff
 * - Duplicate checking
 * - Progress logging
 * - Comprehensive report generation
 */

// Addresses
const RETAKE_WALLET = process.env.RETAKE_WALLET_ADDRESS || "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89";
const FATHOM_WALLET = process.env.FATHOM_EVM_ADDRESS || "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
const STAKING_CONTRACT = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD";
const WETH_ADDRESS = "0x4200000000000000000000000000000006";
const CLANKER_FEE_LOCKER = "0xF3622742b1E446D92e45E22923Ef11C2fcD55D68";
const POSITION_MANAGER = "0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1"; // Uniswap V3 Position Manager

// Load Supabase
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
if (!supabaseUrl || !supabaseKey) {
    console.error("❌ ERROR: Supabase credentials not found!");
    process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

    // Load deployment blocks
const DEPLOYMENT_BLOCKS_FILE = path.join(process.cwd(), "deployment-blocks.json");
// Use more recent start block to save credits - focus on last 100k blocks (~2 days) if we don't have exact deployment
let deploymentBlocks = { minimumBlock: 22000000 }; // Default fallback
if (fs.existsSync(DEPLOYMENT_BLOCKS_FILE)) {
    try {
        deploymentBlocks = JSON.parse(fs.readFileSync(DEPLOYMENT_BLOCKS_FILE, 'utf-8'));
        console.log(`✅ Loaded deployment blocks from ${DEPLOYMENT_BLOCKS_FILE}`);
        // If we have staking contract deployment, use that as minimum for distributions
        // This is much more efficient - staking was deployed at block 40768793 (Jan 13, 2026)
        // Only need to scan ~124k blocks instead of ~19M blocks
        if (deploymentBlocks.addresses?.stakingContract?.deployment?.block) {
            const stakingDeployBlock = deploymentBlocks.addresses.stakingContract.deployment.block;
            if (stakingDeployBlock && stakingDeployBlock > 0) {
                console.log(`📍 Using Staking Contract deployment block (${stakingDeployBlock}) as minimum for distributions`);
                // Use staking deployment as minimum - distributions only started then
                deploymentBlocks.minimumBlock = Math.max(stakingDeployBlock - 1000, 0); // Go back 1000 blocks for safety
            }
        }
    } catch (error) {
        console.warn(`⚠️  Error loading deployment blocks: ${error.message}, using defaults`);
    }
}

// Constants
// Use smaller chunk size for Alchemy free tier (10 block limit for eth_getLogs)
// Adjust based on your tier: Free=10, Paid=2000+
const BLOCK_CHUNK_SIZE = parseInt(process.env.BLOCK_CHUNK_SIZE || '10');
const MAX_RETRIES = 3;
const OUTPUT_REPORT_FILE = path.join(process.cwd(), "weth-flow-report.json");

// Helper functions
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

async function queryInChunks(contract, filter, fromBlock, toBlock, chunkSize = BLOCK_CHUNK_SIZE) {
    const allEvents = [];
    const totalChunks = Math.ceil((toBlock - fromBlock + 1) / chunkSize);
    let chunkNum = 0;

    for (let start = fromBlock; start <= toBlock; start += chunkSize) {
        const end = Math.min(start + chunkSize - 1, toBlock);
        chunkNum++;

        let retries = MAX_RETRIES;
        while (retries > 0) {
            try {
                console.log(`   📦 Chunk ${chunkNum}/${totalChunks}: Blocks ${start}-${end}`);
                const events = await contract.queryFilter(filter, start, end);
                allEvents.push(...events);
                await sleep(300); // Rate limit protection
                break;
            } catch (error) {
                retries--;
                if (retries > 0) {
                    const waitTime = (MAX_RETRIES - retries) * 2000;
                    console.warn(`   ⚠️  RPC error, retrying in ${waitTime / 1000}s... (${retries} retries left)`);
                    await sleep(waitTime);
                } else {
                    console.error(`   ❌ Failed after ${MAX_RETRIES} retries: ${error.message}`);
                }
            }
        }
    }

    return allEvents;
}

// ============================================================================
// 1. BACKFILL LP FEE CLAIMS (Collect events)
// ============================================================================
async function backfillLPFeeClaims(provider, fromBlock, toBlock) {
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("1️⃣  BACKFILLING LP FEE CLAIMS (Collect events)");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Get Uniswap Position Manager contract
    const POSITION_MANAGER_ABI = [
        "event Collect(uint256 indexed tokenId, address recipient, uint256 amount0Collect, uint256 amount1Collect)"
    ];
    const positionManager = new ethers.Contract(POSITION_MANAGER, POSITION_MANAGER_ABI, provider);

    console.log(`📅 Scanning blocks: ${fromBlock} to ${toBlock}`);
    console.log(`📍 RETAKE Wallet: ${RETAKE_WALLET}\n`);

    // Query Collect events
    const collectFilter = positionManager.filters.Collect();
    const events = await queryInChunks(positionManager, collectFilter, fromBlock, toBlock);

    console.log(`\n✅ Found ${events.length} Collect events\n`);

    // Filter by RETAKE wallet as recipient
    const retakeEvents = events.filter(event => {
        if (!event.args || event.args.length < 4) return false;
        const recipient = event.args[1];
        return recipient && recipient.toLowerCase() === RETAKE_WALLET.toLowerCase();
    });

    console.log(`📍 Found ${retakeEvents.length} Collect events for RETAKE wallet\n`);

    // Get existing claim_tx_hashes to avoid duplicates
    const { data: existing } = await supabase
        .from('fee_burns')
        .select('claim_tx_hash')
        .not('claim_tx_hash', 'is', null);

    const existingTxHashes = new Set((existing || []).map(r => r.claim_tx_hash.toLowerCase()));

    let processed = 0;
    let skipped = 0;
    let errors = 0;
    let totalWETH = 0n;

    const ethPrice = await fetchEthPrice();

    for (const event of retakeEvents) {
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
            totalWETH += wethAmount;

            // Insert into fee_burns
            const { error } = await supabase.from('fee_burns').insert({
                timestamp,
                block_number: Number(blockNumber),
                weth_claimed: wethFormatted.toString(),
                weth_for_burn: '0', // Will be filled in by distribution tracking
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
                if (error.code === '23505') {
                    skipped++;
                } else {
                    console.error(`  ❌ Error saving ${txHash}:`, error.message);
                    errors++;
                }
            } else {
                processed++;
                if (processed % 10 === 0) {
                    console.log(`  ✅ Processed ${processed} claims...`);
                }
            }

            await sleep(50);
        } catch (error) {
            console.error(`  ❌ Error processing event:`, error.message);
            errors++;
        }
    }

    // Update tracking state
    await updateTrackingState('lp_fee_claims', toBlock, Date.now(), processed);

    console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`✅ LP Fee Claims Backfill Complete`);
    console.log(`   Processed: ${processed}`);
    console.log(`   Skipped: ${skipped}`);
    console.log(`   Errors: ${errors}`);
    console.log(`   Total WETH: ${ethers.formatEther(totalWETH)}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

    return { processed, skipped, errors, totalWETH };
}

// ============================================================================
// 2. BACKFILL FEE DISTRIBUTIONS (FeesDistributedWETH events)
// ============================================================================
async function backfillFeeDistributions(provider, fromBlock, toBlock) {
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("2️⃣  BACKFILLING FEE DISTRIBUTIONS (FeesDistributedWETH events)");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const STAKING_ABI = [
        "event FeesDistributedWETH(uint256 totalFees, uint256 toStakers, uint256 toTreasury, uint256 toBurn)",
        "function stakerFeePercent() external view returns (uint256)",
        "function treasuryFeePercent() external view returns (uint256)",
        "function burnFeePercent() external view returns (uint256)"
    ];
    const staking = new ethers.Contract(STAKING_CONTRACT, STAKING_ABI, provider);

    console.log(`📅 Scanning blocks: ${fromBlock} to ${toBlock}`);
    console.log(`📍 Staking Contract: ${STAKING_CONTRACT}\n`);

    const filter = staking.filters.FeesDistributedWETH();
    const events = await queryInChunks(staking, filter, fromBlock, toBlock);

    console.log(`\n✅ Found ${events.length} distribution events\n`);

    // Get existing tx_hashes to avoid duplicates
    const { data: existing } = await supabase
        .from('fee_distributions')
        .select('tx_hash');

    const existingTxHashes = new Set((existing || []).map(r => r.tx_hash.toLowerCase()));

    let processed = 0;
    let skipped = 0;
    let errors = 0;
    let totalDistributed = 0n;

    for (const event of events) {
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

            // Get percentages at time of distribution (approximate from current state)
            const stakerPercent = await staking.stakerFeePercent().catch(() => 6000n);
            const treasuryPercent = await staking.treasuryFeePercent().catch(() => 2500n);
            const burnPercent = await staking.burnFeePercent().catch(() => 1500n);

            totalDistributed += totalFees;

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
                claim_tx_hash: null // Will try to link later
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
                if (processed % 10 === 0) {
                    console.log(`  ✅ Processed ${processed} distributions...`);
                }
            }

            await sleep(50);
        } catch (error) {
            console.error(`  ❌ Error processing event:`, error.message);
            errors++;
        }
    }

    // Update tracking state
    await updateTrackingState('distributions', toBlock, Date.now(), processed);

    console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`✅ Fee Distributions Backfill Complete`);
    console.log(`   Processed: ${processed}`);
    console.log(`   Skipped: ${skipped}`);
    console.log(`   Errors: ${errors}`);
    console.log(`   Total Distributed: ${ethers.formatEther(totalDistributed)} WETH`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

    return { processed, skipped, errors, totalDistributed };
}

// ============================================================================
// 3. BACKFILL WETH TRANSFERS
// ============================================================================
async function backfillWETHTransfers(provider, fromBlock, toBlock) {
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("3️⃣  BACKFILLING WETH TRANSFERS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const WETH_ABI = [
        "event Transfer(address indexed from, address indexed to, uint256 value)"
    ];
    const weth = new ethers.Contract(WETH_ADDRESS, WETH_ABI, provider);

    const keyAddresses = [RETAKE_WALLET, FATHOM_WALLET, STAKING_CONTRACT, BURN_ADDRESS];

    console.log(`📅 Scanning blocks: ${fromBlock} to ${toBlock}`);
    console.log(`📍 Key Addresses: ${keyAddresses.join(', ')}\n`);

    // Query transfers FROM key addresses
    const fromFilters = keyAddresses.map(addr => weth.filters.Transfer(addr, null));
    // Query transfers TO key addresses
    const toFilters = keyAddresses.map(addr => weth.filters.Transfer(null, addr));

    let allTransfers = [];

    for (const filter of [...fromFilters, ...toFilters]) {
        const events = await queryInChunks(weth, filter, fromBlock, toBlock);
        allTransfers.push(...events);
    }

    // Deduplicate by tx_hash + logIndex
    const uniqueTransfers = new Map();
    for (const event of allTransfers) {
        const key = `${event.transactionHash}-${event.index}`;
        if (!uniqueTransfers.has(key)) {
            uniqueTransfers.set(key, event);
        }
    }

    const transfers = Array.from(uniqueTransfers.values());
    console.log(`\n✅ Found ${transfers.length} unique WETH transfers\n`);

    // Filter to only transfers involving key addresses
    const relevantTransfers = transfers.filter(event => {
        if (!event.args) return false;
        const from = event.args[0].toLowerCase();
        const to = event.args[1].toLowerCase();
        const keyAddressesLower = keyAddresses.map(a => a.toLowerCase());
        return keyAddressesLower.includes(from) || keyAddressesLower.includes(to);
    });

    console.log(`📍 Found ${relevantTransfers.length} transfers involving key addresses\n`);

    // Get existing transfers to avoid duplicates
    const { data: existing } = await supabase
        .from('weth_transfers')
        .select('tx_hash, from_address, to_address, amount');

    const existingTransfers = new Set((existing || []).map(t =>
        `${t.tx_hash.toLowerCase()}-${t.from_address.toLowerCase()}-${t.to_address.toLowerCase()}-${t.amount}`
    ));

    let processed = 0;
    let skipped = 0;
    let errors = 0;

    for (const event of relevantTransfers) {
        try {
            const [from, to, value] = event.args;
            const txHash = event.transactionHash;
            const blockNumber = event.blockNumber;
            const block = await provider.getBlock(blockNumber);
            const timestamp = new Date(block.timestamp * 1000).toISOString();

            const transferKey = `${txHash.toLowerCase()}-${from.toLowerCase()}-${to.toLowerCase()}-${ethers.formatEther(value)}`;
            if (existingTransfers.has(transferKey)) {
                skipped++;
                continue;
            }

            // Determine transfer type
            let transferType = 'transfer';
            if (from.toLowerCase() === CLANKER_FEE_LOCKER.toLowerCase()) transferType = 'claim';
            else if (to.toLowerCase() === STAKING_CONTRACT.toLowerCase()) transferType = 'distribution';
            else if (to.toLowerCase() === BURN_ADDRESS.toLowerCase()) transferType = 'burn';

            // Insert into weth_transfers
            const { error } = await supabase.from('weth_transfers').insert({
                timestamp,
                block_number: Number(blockNumber),
                tx_hash: txHash,
                from_address: from.toLowerCase(),
                to_address: to.toLowerCase(),
                amount: ethers.formatEther(value),
                transfer_type: transferType,
                related_tx_hash: null // Will try to link later
            });

            if (error) {
                if (error.code === '23505') {
                    skipped++;
                } else {
                    console.error(`  ❌ Error saving transfer:`, error.message);
                    errors++;
                }
            } else {
                processed++;
                if (processed % 50 === 0) {
                    console.log(`  ✅ Processed ${processed} transfers...`);
                }
            }

            await sleep(50);
        } catch (error) {
            console.error(`  ❌ Error processing transfer:`, error.message);
            errors++;
        }
    }

    // Update tracking state
    await updateTrackingState('weth_transfers', toBlock, Date.now(), processed);

    console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`✅ WETH Transfers Backfill Complete`);
    console.log(`   Processed: ${processed}`);
    console.log(`   Skipped: ${skipped}`);
    console.log(`   Errors: ${errors}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);

    return { processed, skipped, errors };
}

// ============================================================================
// 4. GENERATE REPORT
// ============================================================================
async function generateReport(provider) {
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

    // Get fee_burns summary
    const { data: feeBurns } = await supabase
        .from('fee_burns')
        .select('weth_claimed, usd_value');

    const totalClaimed = feeBurns?.reduce((sum, r) => sum + parseFloat(r.weth_claimed || 0), 0) || 0;
    const totalUsdValue = feeBurns?.reduce((sum, r) => sum + parseFloat(r.usd_value || 0), 0) || 0;

    report.summary.feeClaims = {
        totalRecords: feeBurns?.length || 0,
        totalWETHClaimed: totalClaimed,
        totalUSDValue: totalUsdValue
    };

    // Get fee_distributions summary
    const { data: distributions } = await supabase
        .from('fee_distributions')
        .select('total_fees, to_stakers, to_treasury, to_burn');

    const totalDistributed = distributions?.reduce((sum, r) => sum + parseFloat(r.total_fees || 0), 0) || 0;
    const totalToStakers = distributions?.reduce((sum, r) => sum + parseFloat(r.to_stakers || 0), 0) || 0;
    const totalToTreasury = distributions?.reduce((sum, r) => sum + parseFloat(r.to_treasury || 0), 0) || 0;
    const totalBurned = distributions?.reduce((sum, r) => sum + parseFloat(r.to_burn || 0), 0) || 0;

    report.summary.distributions = {
        totalRecords: distributions?.length || 0,
        totalWETHDistributed: totalDistributed,
        totalToStakers,
        totalToTreasury,
        totalBurned
    };

    // Get WETH transfers summary
    const { data: transfers } = await supabase
        .from('weth_transfers')
        .select('amount, transfer_type, from_address, to_address');

    const transfersByType = {};
    (transfers || []).forEach(t => {
        const type = t.transfer_type || 'unknown';
        transfersByType[type] = (transfersByType[type] || 0) + parseFloat(t.amount || 0);
    });

    report.summary.transfers = {
        totalRecords: transfers?.length || 0,
        byType: transfersByType
    };

    // Get current balances
    const weth = new ethers.Contract(WETH_ADDRESS, ["function balanceOf(address) view returns (uint256)"], provider);
    const balances = {
        retake: await weth.balanceOf(RETAKE_WALLET).then(b => ethers.formatEther(b)),
        fathom: await weth.balanceOf(FATHOM_WALLET).then(b => ethers.formatEther(b)),
        staking: await weth.balanceOf(STAKING_CONTRACT).then(b => ethers.formatEther(b)),
        burn: await weth.balanceOf(BURN_ADDRESS).then(b => ethers.formatEther(b))
    };
    report.summary.currentBalances = balances;

    // Get tracking state
    const { data: trackingStates } = await supabase
        .from('tracking_state')
        .select('*');

    report.summary.trackingState = trackingStates || [];

    // Save report
    fs.writeFileSync(OUTPUT_REPORT_FILE, JSON.stringify(report, null, 2));

    console.log("✅ REPORT SUMMARY");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`Fee Claims: ${report.summary.feeClaims.totalRecords} records, ${report.summary.feeClaims.totalWETHClaimed.toFixed(6)} WETH`);
    console.log(`Distributions: ${report.summary.distributions.totalRecords} records, ${report.summary.distributions.totalWETHDistributed.toFixed(6)} WETH distributed`);
    console.log(`   → To Stakers: ${report.summary.distributions.totalToStakers.toFixed(6)} WETH`);
    console.log(`   → To Treasury: ${report.summary.distributions.totalToTreasury.toFixed(6)} WETH`);
    console.log(`   → BURNED: ${report.summary.distributions.totalBurned.toFixed(6)} WETH`);
    console.log(`WETH Transfers: ${report.summary.transfers.totalRecords} records`);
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
    console.log("🔄 WETH FLOW COMPREHENSIVE BACKFILL");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const currentBlock = await provider.getBlockNumber();

    console.log(`📦 Current Block: ${currentBlock}`);
    console.log(`🌐 RPC: ${rpcUrl.replace(/\/v2\/[^\/]+/, '/v2/***')}`);
    console.log(`📍 Minimum Block (from deployment): ${deploymentBlocks.minimumBlock}\n`);

    // Check tracking state for resume capability - USE LAST PROCESSED BLOCK IF AVAILABLE
    const lpClaimsState = await getTrackingState('lp_fee_claims');
    const distributionsState = await getTrackingState('distributions');
    const transfersState = await getTrackingState('weth_transfers');

    // Start from last processed block + 1, or from deployment block if no state exists
    const lpFromBlock = lpClaimsState && lpClaimsState.last_processed_block
        ? lpClaimsState.last_processed_block + 1
        : deploymentBlocks.minimumBlock;

    const distFromBlock = distributionsState && distributionsState.last_processed_block
        ? distributionsState.last_processed_block + 1
        : deploymentBlocks.minimumBlock;

    const transFromBlock = transfersState && transfersState.last_processed_block
        ? transfersState.last_processed_block + 1
        : deploymentBlocks.minimumBlock;

    console.log(`📍 Resume Blocks:`);
    console.log(`   LP Fee Claims: ${lpFromBlock} (${lpClaimsState ? `resuming from ${lpClaimsState.last_processed_block}` : 'starting from deployment'})`);
    console.log(`   Distributions: ${distFromBlock} (${distributionsState ? `resuming from ${distributionsState.last_processed_block}` : 'starting from deployment'})`);
    console.log(`   WETH Transfers: ${transFromBlock} (${transfersState ? `resuming from ${transfersState.last_processed_block}` : 'starting from deployment'})\n`);

    // Only process if we haven't reached current block yet
    if (lpFromBlock <= currentBlock) {
        // 1. Backfill LP Fee Claims
        const lpClaimsResult = await backfillLPFeeClaims(provider, lpFromBlock, currentBlock);
    } else {
        console.log(`✅ LP Fee Claims already up to date (last processed: ${lpClaimsState.last_processed_block}, current: ${currentBlock})\n`);
    }

    if (distFromBlock <= currentBlock) {

        // 2. Backfill Fee Distributions
        const distributionsResult = await backfillFeeDistributions(provider, distFromBlock, currentBlock);
    } else {
        console.log(`✅ Fee Distributions already up to date (last processed: ${distributionsState.last_processed_block}, current: ${currentBlock})\n`);
    }

    if (transFromBlock <= currentBlock) {
        // 3. Backfill WETH Transfers
        const transfersResult = await backfillWETHTransfers(provider, transFromBlock, currentBlock);
    } else {
        console.log(`✅ WETH Transfers already up to date (last processed: ${transfersState.last_processed_block}, current: ${currentBlock})\n`);
    }

    // 4. Generate comprehensive report
    const report = await generateReport(provider);

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ BACKFILL COMPLETE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Fatal Error:", error.message);
        console.error(error.stack);
        process.exit(1);
    });
