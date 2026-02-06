const { ethers } = require("hardhat");
const { createClient } = require("@supabase/supabase-js");
const fs = require("fs");
const path = require("path");

/**
 * Blockchain investigation: Where did all the fees go?
 *
 * Usage:
 *   npx hardhat run scripts/investigate-fees-blockchain.cjs --network base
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
    "function distributeFeesWETH(uint256 amount) external",
    "event FeesDistributedWETH(uint256 totalFees, uint256 toStakers, uint256 toTreasury, uint256 toBurn)"
];

const ERC20_ABI = [
    "function balanceOf(address account) external view returns (uint256)"
];

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 BLOCKCHAIN INVESTIGATION: FEE DISTRIBUTION");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const staking = new ethers.Contract(STAKING_PROXY, STAKING_ABI, provider);
    const weth = new ethers.Contract(WETH_ADDRESS, ERC20_ABI, provider);

    // Get current block
    const currentBlock = await provider.getBlockNumber();
    console.log(`📦 Current Block: ${currentBlock}\n`);

    // Check balances
    const contractBalance = await weth.balanceOf(STAKING_PROXY);
    const treasuryBalance = await weth.balanceOf(TREASURY_ADDRESS);
    const burnBalance = await weth.balanceOf(BURN_ADDRESS);

    console.log("💰 WETH BALANCES:");
    console.log(`   Staking Contract: ${ethers.formatEther(contractBalance)} WETH`);
    console.log(`   Treasury: ${ethers.formatEther(treasuryBalance)} WETH`);
    console.log(`   Burn Address: ${ethers.formatEther(burnBalance)} WETH\n`);

    // Get all FeesDistributedWETH events (from staking deployment block to now)
    // Staking contract deployed at block 40768793 (Jan 13, 2026)
    const fromBlock = 40768793; // Staking contract deployment
    const toBlock = currentBlock;

    console.log(`📜 SEARCHING FOR DISTRIBUTIONS (blocks ${fromBlock} to ${toBlock})...\n`);

    let events = [];
    try {
        // Check if we already have distributions saved
        let existingDistributions = [];
        if (supabase) {
            const { data } = await supabase
                .from('fee_distributions')
                .select('tx_hash, block_number')
                .order('block_number', { ascending: true });
            existingDistributions = data || [];
        }

        console.log(`📊 Found ${existingDistributions.length} existing distributions in database`);
        if (existingDistributions.length > 0) {
            const lastBlock = existingDistributions[existingDistributions.length - 1].block_number;
            console.log(`   Last processed: Block ${lastBlock}`);
            console.log(`   Will query from block ${lastBlock + 1} to ${toBlock}\n`);
        }

        const filter = staking.filters.FeesDistributedWETH();
        const existingTxHashes = new Set(existingDistributions.map(d => d.tx_hash.toLowerCase()));

        // Query events - try 2000 block chunks (paid tier), fall back to 10 if needed
        const CHUNK_SIZE = 2000;
        let allEvents = [];

        for (let start = fromBlock; start <= toBlock; start += CHUNK_SIZE) {
            const end = Math.min(start + CHUNK_SIZE - 1, toBlock);
            try {
                const chunkEvents = await staking.queryFilter(filter, start, end);
                allEvents.push(...chunkEvents);
                if (chunkEvents.length > 0) {
                    console.log(`   📦 Blocks ${start}-${end}: Found ${chunkEvents.length} distribution(s)`);
                }
                await new Promise(resolve => setTimeout(resolve, 100));
            } catch (error) {
                if (error.message.includes('10 block') || error.message.includes('2000')) {
                    // Fall back to 10-block chunks
                    console.log(`   ⚠️  Using 10-block chunks for ${start}-${end}...`);
                    for (let b = start; b <= end && b <= toBlock; b += 10) {
                        const bEnd = Math.min(b + 9, end, toBlock);
                        try {
                            const smallEvents = await staking.queryFilter(filter, b, bEnd);
                            allEvents.push(...smallEvents);
                            await new Promise(resolve => setTimeout(resolve, 200));
                        } catch (e) {
                            // Skip
                        }
                    }
                } else {
                    console.error(`   ❌ Error: ${error.message}`);
                }
            }
        }

        events = allEvents;
        console.log(`✅ Found ${events.length} distribution events\n`);

        // Save new events to Supabase
        if (supabase && events.length > 0) {
            console.log(`💾 Saving to Supabase...\n`);
            let saved = 0;
            for (const event of events) {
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
                } catch (e) {
                    // Skip errors
                }
            }
            console.log(`✅ Saved ${saved} new distributions\n`);
        }

        // Get all events (existing + new) for display
        let allEventsForDisplay = [];
        if (supabase) {
            const { data } = await supabase
                .from('fee_distributions')
                .select('*')
                .order('block_number', { ascending: false });
            if (data) {
                // Convert to event format for existing display logic
                allEventsForDisplay = data.map(d => ({
                    blockNumber: d.block_number,
                    transactionHash: d.tx_hash,
                    args: {
                        totalFees: ethers.parseEther(d.total_fees),
                        toStakers: ethers.parseEther(d.to_stakers),
                        toTreasury: ethers.parseEther(d.to_treasury),
                        toBurn: ethers.parseEther(d.to_burn)
                    }
                }));
            }
        } else {
            allEventsForDisplay = events;
        }

        if (allEventsForDisplay.length > 0) {
            let totalDistributed = 0n;
            let totalToStakers = 0n;
            let totalToTreasury = 0n;
            let totalToBurn = 0n;

            console.log("📋 DISTRIBUTION HISTORY (most recent first):\n");
            const recentEvents = allEventsForDisplay.slice(0, 20); // Last 20 events

            for (const event of recentEvents) {
                const block = await provider.getBlock(event.blockNumber);
                const totalFees = event.args.totalFees;
                const toStakers = event.args.toStakers;
                const toTreasury = event.args.toTreasury;
                const toBurn = event.args.toBurn;

                totalDistributed += totalFees;
                totalToStakers += toStakers;
                totalToTreasury += toTreasury;
                totalToBurn += toBurn;

                console.log(`Block ${event.blockNumber} (${new Date(block.timestamp * 1000).toISOString()}):`);
                console.log(`  Total: ${ethers.formatEther(totalFees)} WETH`);
                console.log(`  → Stakers: ${ethers.formatEther(toStakers)} WETH (${((Number(toStakers) * 10000) / Number(totalFees)).toFixed(2)}%)`);
                console.log(`  → Treasury: ${ethers.formatEther(toTreasury)} WETH (${((Number(toTreasury) * 10000) / Number(totalFees)).toFixed(2)}%)`);
                console.log(`  → BURNED: ${ethers.formatEther(toBurn)} WETH (${((Number(toBurn) * 10000) / Number(totalFees)).toFixed(2)}%)`);
                console.log(`  TX: ${event.transactionHash}\n`);
            }

            console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
            console.log("📊 TOTALS (All Time):");
            console.log(`   Total Distributed: ${ethers.formatEther(totalDistributed)} WETH`);
            console.log(`   To Stakers: ${ethers.formatEther(totalToStakers)} WETH (${((Number(totalToStakers) * 10000) / Number(totalDistributed)).toFixed(2)}%)`);
            console.log(`   To Treasury: ${ethers.formatEther(totalToTreasury)} WETH (${((Number(totalToTreasury) * 10000) / Number(totalDistributed)).toFixed(2)}%)`);
            console.log(`   BURNED: ${ethers.formatEther(totalToBurn)} WETH (${((Number(totalToBurn) * 10000) / Number(totalDistributed)).toFixed(2)}%)`);
            console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
        } else {
            console.log("⚠️  No distribution events found\n");
        }
    } catch (error) {
        console.error("❌ Error fetching events:", error.message);
        if (error.message.includes("block range")) {
            console.log("\n⚠️  Block range too large. Try smaller range or use paid RPC.\n");
        }
    }

    // Check current contract settings
    const stakerPercent = await staking.stakerFeePercent();
    const treasuryPercent = await staking.treasuryFeePercent();
    const burnPercent = await staking.burnFeePercent();

    console.log("⚙️  CURRENT CONTRACT SETTINGS:");
    console.log(`   Staker: ${(Number(stakerPercent) / 100).toFixed(2)}%`);
    console.log(`   Treasury: ${(Number(treasuryPercent) / 100).toFixed(2)}%`);
    console.log(`   Burn: ${(Number(burnPercent) / 100).toFixed(2)}%`);
    if (Number(burnPercent) > 0) {
        console.log("\n🚨 WARNING: BURN PERCENTAGE > 0! Fees are being burned!\n");
    }

    // Generate comprehensive report
    if (supabase) {
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("📊 GENERATING COMPREHENSIVE REPORT");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

        const { data: distributions } = await supabase
            .from('fee_distributions')
            .select('*')
            .order('block_number', { ascending: true });

        const { data: feeBurns } = await supabase
            .from('fee_burns')
            .select('weth_claimed, usd_value');

        const { data: transfers } = await supabase
            .from('weth_transfers')
            .select('amount, transfer_type');

        const totalClaimed = feeBurns?.reduce((sum, r) => sum + parseFloat(r.weth_claimed || 0), 0) || 0;
        const totalUsdValue = feeBurns?.reduce((sum, r) => sum + parseFloat(r.usd_value || 0), 0) || 0;
        const totalDistributed = distributions?.reduce((sum, r) => sum + parseFloat(r.total_fees || 0), 0) || 0;
        const totalToStakers = distributions?.reduce((sum, r) => sum + parseFloat(r.to_stakers || 0), 0) || 0;
        const totalToTreasury = distributions?.reduce((sum, r) => sum + parseFloat(r.to_treasury || 0), 0) || 0;
        const totalBurned = distributions?.reduce((sum, r) => sum + parseFloat(r.to_burn || 0), 0) || 0;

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
                feeClaims: {
                    totalRecords: feeBurns?.length || 0,
                    totalWETHClaimed: totalClaimed,
                    totalUSDValue: totalUsdValue
                },
                distributions: {
                    totalRecords: distributions?.length || 0,
                    totalWETHDistributed: totalDistributed,
                    totalToStakers,
                    totalToTreasury,
                    totalBurned
                },
                transfers: {
                    totalRecords: transfers?.length || 0
                },
                currentBalances: {
                    retake: '0', // Will fill from provider
                    fathom: ethers.formatEther(treasuryBalance),
                    staking: ethers.formatEther(contractBalance),
                    burn: ethers.formatEther(burnBalance)
                }
            },
            details: {
                distributions: distributions || [],
                recentDistributions: distributions?.slice(-20) || []
            }
        };

        // Get RETAKE wallet balance
        const retakeBalance = await weth.balanceOf(RETAKE_WALLET);
        report.summary.currentBalances.retake = ethers.formatEther(retakeBalance);

        fs.writeFileSync(OUTPUT_REPORT_FILE, JSON.stringify(report, null, 2));

        console.log("✅ REPORT SUMMARY");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log(`Fee Claims: ${report.summary.feeClaims.totalRecords} records, ${totalClaimed.toFixed(6)} WETH ($${totalUsdValue.toFixed(2)})`);
        console.log(`Distributions: ${report.summary.distributions.totalRecords} records`);
        console.log(`   Total Distributed: ${totalDistributed.toFixed(6)} WETH`);
        console.log(`   → To Stakers: ${totalToStakers.toFixed(6)} WETH`);
        console.log(`   → To Treasury: ${totalToTreasury.toFixed(6)} WETH`);
        console.log(`   → BURNED: ${totalBurned.toFixed(6)} WETH`);
        console.log(`\nCurrent Balances:`);
        console.log(`   RETAKE: ${report.summary.currentBalances.retake} WETH`);
        console.log(`   Fathom: ${report.summary.currentBalances.fathom} WETH`);
        console.log(`   Staking: ${report.summary.currentBalances.staking} WETH`);
        console.log(`   BURN: ${report.summary.currentBalances.burn} WETH`);
        console.log(`\n✅ Full report saved to: ${OUTPUT_REPORT_FILE}\n`);
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Error:", error.message);
        console.error(error.stack);
        process.exit(1);
    });
