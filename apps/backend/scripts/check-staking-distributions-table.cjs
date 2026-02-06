/**
 * Check if staking_distributions table exists in Supabase
 *
 * Usage: node backend/scripts/check-staking-distributions-table.cjs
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

    try {
        // Try to query the table
        const { data, error, count } = await supabase
            .from('staking_distributions')
            .select('*', { count: 'exact', head: true });

        if (error) {
            if (error.code === 'PGRST116' || error.message.includes('relation') || error.message.includes('does not exist')) {
                console.log('❌ Table "staking_distributions" does NOT exist in Supabase');
                console.log('   You need to apply migration: 028_add_staking_distributions_table.sql');
                process.exit(1);
            } else {
                console.error('❌ Error checking table:', error.message);
                process.exit(1);
            }
        } else {
            console.log('✅ Table "staking_distributions" exists in Supabase');
            console.log(`   Record count: ${count || 0}`);

            // Try to get a sample record
            const { data: sampleData, error: sampleError } = await supabase
                .from('staking_distributions')
                .select('*')
                .order('timestamp', { ascending: false })
                .limit(1)
                .maybeSingle();

            if (!sampleError && sampleData) {
                console.log('   Latest record:', {
                    timestamp: sampleData.timestamp,
                    source: sampleData.source,
                    distributed_to_stakers: sampleData.distributed_to_stakers,
                    tx_hash: sampleData.tx_hash
                });
            } else if (count === 0) {
                console.log('   Table is empty (no records yet)');
            }
        }
    } catch (error) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error('❌ Error:', error);
        process.exit(1);
    });
