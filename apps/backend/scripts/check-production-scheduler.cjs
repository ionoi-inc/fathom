const { ethers } = require("ethers");

/**
 * Check production scheduler status
 *
 * Usage:
 *   npx hardhat run scripts/check-production-scheduler.cjs
 */

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 CHECKING PRODUCTION SCHEDULER STATUS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Production API URL
    const prodApiUrl = process.env.PROD_API_URL || 'https://fathomtheabyss.xyz';

    try {
        console.log(`📡 Checking production scheduler status...`);
        console.log(`   API URL: ${prodApiUrl}\n`);

        const response = await fetch(`${prodApiUrl}/api/fees/claim/status`);
        if (response.ok) {
            const status = await response.json();

            console.log("✅ Production Scheduler Status:");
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

                if (hoursAgo < 4) {
                    console.log(`   ⏳ Next burn in: ${(4 - hoursAgo).toFixed(2)} hours\n`);
                } else {
                    console.log(`   ⚠️  Should have run by now (${hoursAgo.toFixed(2)} hours since last burn)\n`);
                }
            } else {
                console.log(`   ⚠️  No burns recorded yet - scheduler should run soon if configured\n`);
            }
        } else {
            console.log(`   ❌ API returned ${response.status}: ${response.statusText}\n`);
        }
    } catch (error) {
        console.log(`   ⚠️  Could not reach production API: ${error.message}\n`);
        console.log(`   💡 This might mean:`);
        console.log(`      1. Production server is down`);
        console.log(`      2. API endpoint is not accessible`);
        console.log(`      3. CORS issues preventing access\n`);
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
                console.log(`   ✅ Found ${data.length} burn record(s) in Supabase:\n`);

                const latest = data[0];
                const time = new Date(latest.timestamp);
                const hoursAgo = (Date.now() - time.getTime()) / (1000 * 60 * 60);

                console.log(`   🕐 Most Recent Burn:`);
                console.log(`      Time: ${time.toISOString()}`);
                console.log(`      Hours Ago: ${hoursAgo.toFixed(2)} hours`);
                console.log(`      WETH Claimed: ${latest.weth_claimed || '0'} WETH`);
                console.log(`      WETH for Staking: ${latest.weth_for_staking || '0'} WETH`);
                console.log(`      MCAP Threshold Met: ${latest.mcap_threshold_met ? '✅ YES' : '❌ NO'}`);
                if (latest.staking_tx_hash) {
                    console.log(`      Staking Distribution TX: ${latest.staking_tx_hash}`);
                    console.log(`      ✅ Stakers received WETH!`);
                } else {
                    console.log(`      ⚠️  No staking distribution TX - may have been below MCAP threshold`);
                }
                console.log();
            } else {
                console.log(`   ⚠️  No burn records found in Supabase`);
                console.log(`      This means the automated scheduler has never run successfully\n`);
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

    console.log("💡 Summary:");
    console.log("   - If scheduler shows as running and initialized, it should work");
    console.log("   - The scheduler runs every 4 hours automatically");
    console.log("   - It checks MCAP before distributing to stakers");
    console.log("   - Your test script worked, so production should work the same way\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Status check failed:", error.message);
        process.exit(1);
    });
