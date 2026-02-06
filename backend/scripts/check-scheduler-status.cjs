const { ethers } = require("ethers");

/**
 * Check scheduler status and last automated burn
 *
 * Usage:
 *   npx hardhat run scripts/check-scheduler-status.cjs --network base
 */

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 CHECKING SCHEDULER STATUS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Check API endpoint if available (defaults to production)
    const apiUrl = process.env.PROD_API_URL || process.env.BACKEND_URL || process.env.API_URL || 'https://fathomtheabyss.xyz';

    try {
        console.log(`📡 Checking scheduler status via API...`);
        console.log(`   API URL: ${apiUrl}\n`);

        const response = await fetch(`${apiUrl}/api/fees/claim/status`);
        if (response.ok) {
            const status = await response.json();

            console.log("✅ Scheduler Status:");
            console.log(`   Running: ${status.isRunning ? '✅ YES' : '❌ NO'}`);
            console.log(`   Initialized: ${status.initialized ? '✅ YES' : '❌ NO'}`);
            console.log(`   Interval: ${status.interval ? `${status.interval / 1000 / 60 / 60} hours` : 'Not set'}\n`);

            if (status.stats) {
                console.log("📊 Burn Statistics:");
                console.log(`   Total Burns: ${status.stats.totalBurns || 0}`);
                console.log(`   Total FATHOM Burned: ${status.stats.totalFathomBurned || '0'}`);
                console.log(`   Total WETH Burned: ${status.stats.totalWETHBurned || '0'}\n`);
            }

            if (status.mcap) {
                console.log("📊 MCAP Status:");
                console.log(`   Current MCAP: $${status.mcap.currentMcap?.toLocaleString() || 'N/A'}`);
                console.log(`   Burn Enabled: ${status.thresholds?.burnEnabled ? '✅ YES' : '❌ NO'}`);
                console.log(`   Staking Enabled: ${status.thresholds?.stakingEnabled ? '✅ YES' : '❌ NO'}\n`);
            }

            if (status.lastBurnTime) {
                const lastBurn = new Date(status.lastBurnTime);
                const hoursAgo = (Date.now() - lastBurn.getTime()) / (1000 * 60 * 60);
                console.log(`   Last Burn: ${lastBurn.toISOString()}`);
                console.log(`   Hours Ago: ${hoursAgo.toFixed(2)} hours\n`);
            } else {
                console.log(`   ⚠️  No burns recorded yet\n`);
            }
        } else {
            console.log(`   ❌ API not available (${response.status})\n`);
        }
    } catch (error) {
        console.log(`   ⚠️  Could not reach API: ${error.message}\n`);
    }

    // Check Supabase directly
    try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

        if (supabaseUrl && supabaseKey) {
            console.log("📦 Checking Supabase for last burn record...\n");

            const { createClient } = await import('@supabase/supabase-js');
            const supabase = createClient(supabaseUrl, supabaseKey);

            const { data, error } = await supabase
                .from('fee_burns')
                .select('*')
                .order('timestamp', { ascending: false })
                .limit(5);

            if (error) {
                console.log(`   ❌ Error querying Supabase: ${error.message}\n`);
            } else if (data && data.length > 0) {
                console.log(`   ✅ Found ${data.length} burn record(s):\n`);

                data.forEach((record, index) => {
                    const time = new Date(record.timestamp);
                    const hoursAgo = (Date.now() - time.getTime()) / (1000 * 60 * 60);

                    console.log(`   ${index + 1}. ${time.toISOString()} (${hoursAgo.toFixed(2)} hours ago)`);
                    console.log(`      WETH Claimed: ${record.weth_claimed || '0'} WETH`);
                    console.log(`      WETH for Staking: ${record.weth_for_staking || '0'} WETH`);
                    console.log(`      WETH for Burn: ${record.weth_for_burn || '0'} WETH`);
                    console.log(`      WETH for Treasury: ${record.weth_for_treasury || '0'} WETH`);
                    console.log(`      MCAP Threshold Met: ${record.mcap_threshold_met ? '✅ YES' : '❌ NO'}`);
                    if (record.staking_tx_hash) {
                        console.log(`      Staking TX: ${record.staking_tx_hash}`);
                    }
                    console.log(`      Claim TX: ${record.claim_tx_hash || 'N/A'}\n`);
                });
            } else {
                console.log(`   ⚠️  No burn records found in Supabase\n`);
            }
        } else {
            console.log("   ⚠️  Supabase credentials not configured\n");
        }
    } catch (error) {
        console.log(`   ⚠️  Error checking Supabase: ${error.message}\n`);
    }

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ Status check complete!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Status check failed:", error.message);
        process.exit(1);
    });
