/**
 * Insert a test record into fee_burns table with timestamp 1 minute ago
 * This fixes the scheduler timer that shows 15 minutes when no records exist
 *
 * Usage: node backend/scripts/insert-test-fee-burn.cjs
 */

require('dotenv').config({ path: '.env.local' });
require('dotenv').config();

async function main() {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
        console.error('❌ Missing Supabase credentials');
        console.error('   NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set');
        process.exit(1);
    }

    const { createClient } = await import('@supabase/supabase-js');
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check if records already exist
    const { data: existingRecords, error: checkError } = await supabase
        .from('fee_burns')
        .select('timestamp')
        .order('timestamp', { ascending: false })
        .limit(1);

    if (checkError) {
        console.error('❌ Error checking existing records:', checkError.message);
        process.exit(1);
    }

    if (existingRecords && existingRecords.length > 0) {
        const lastTimestamp = new Date(existingRecords[0].timestamp);
        const minutesAgo = (Date.now() - lastTimestamp.getTime()) / (1000 * 60);
        console.log(`✅ Records already exist. Last record: ${lastTimestamp.toISOString()} (${minutesAgo.toFixed(1)} minutes ago)`);
        console.log('   No need to insert test record.');
        process.exit(0);
    }

    // Create timestamp 1 minute ago
    const oneMinuteAgo = new Date(Date.now() - 60 * 1000);

    // Insert test record with only columns from migration 007
    const testRecord = {
        timestamp: oneMinuteAgo.toISOString(),
        weth_claimed: '0',
        weth_for_burn: '0',
        fathom_burned: '0',
        usd_value: 0,
        claim_tx_hash: '0x0000000000000000000000000000000000000000000000000000000000000000',
        swap_tx_hash: '0x0000000000000000000000000000000000000000000000000000000000000000',
        burn_tx_hash: '0x0000000000000000000000000000000000000000000000000000000000000000'
    };

    const { data, error } = await supabase
        .from('fee_burns')
        .insert(testRecord)
        .select();

    if (error) {
        console.error('❌ Error inserting test record:', error.message);
        console.error('   Details:', error);
        process.exit(1);
    }

    console.log('✅ Test record inserted successfully!');
    console.log(`   Timestamp: ${oneMinuteAgo.toISOString()}`);
    console.log('   Next scheduler run will be in ~14 minutes (15 minutes from timestamp)');
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error('❌ Error:', error);
        process.exit(1);
    });
