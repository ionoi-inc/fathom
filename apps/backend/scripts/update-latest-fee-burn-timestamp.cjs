/**
 * Update the most recent fee_burns record timestamp to 2 minutes ago
 * This helps test the scheduler timer
 *
 * Usage: node backend/scripts/update-latest-fee-burn-timestamp.cjs
 */

require('dotenv').config({ path: '.env.local' });
require('dotenv').config();

async function main() {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
        console.error('❌ Missing Supabase credentials');
        process.exit(1);
    }

    const { createClient } = await import('@supabase/supabase-js');
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get the most recent record
    const { data: latestRecord, error: fetchError } = await supabase
        .from('fee_burns')
        .select('id, timestamp')
        .order('timestamp', { ascending: false })
        .limit(1)
        .maybeSingle();

    if (fetchError) {
        console.error('❌ Error fetching latest record:', fetchError.message);
        process.exit(1);
    }

    if (!latestRecord) {
        console.error('❌ No records found in fee_burns table');
        process.exit(1);
    }

    // Update timestamp to 2 minutes ago
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);

    const { error: updateError } = await supabase
        .from('fee_burns')
        .update({ timestamp: twoMinutesAgo.toISOString() })
        .eq('id', latestRecord.id);

    if (updateError) {
        console.error('❌ Error updating record:', updateError.message);
        process.exit(1);
    }

    console.log('✅ Updated most recent record timestamp to:', twoMinutesAgo.toISOString());
    console.log('   Next scheduler run should be in ~13 minutes (15 minutes from timestamp)');
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error('❌ Error:', error);
        process.exit(1);
    });
