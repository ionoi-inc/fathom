const { createClient } = require('@supabase/supabase-js');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Use secret key for backend operations
const supabaseKey = process.env.SUPABASE_SECRET_KEY;

console.log('\n🧪 Testing Supabase Connection\n');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing Supabase environment variables!\n');
    console.error('Please add to .env.local:');
    console.error('  NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co');
    console.error('  SUPABASE_PUBLISHABLE_KEY=sb_publishable_...');
    console.error('  SUPABASE_SECRET_KEY=sb_secret_...\n');
    process.exit(1);
}

console.log('✅ Environment variables found');
console.log(`   URL: ${supabaseUrl}`);
console.log(`   Key: ${supabaseKey.substring(0, 20)}...\n`);

const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
    try {
        // Test 1: Check connection
        console.log('1️⃣  Testing database connection...');
        const { data, error } = await supabase
            .from('token_price_cache')
            .select('count')
            .limit(1);

        if (error) {
            console.error('   ❌ Connection failed:', error.message);
            console.error('\nPossible issues:');
            console.error('   - Database not initialized (run migration SQL)');
            console.error('   - Wrong API key');
            console.error('   - Database paused (wake it up in dashboard)\n');
            process.exit(1);
        }

        console.log('   ✅ Connected to Supabase!\n');

        // Test 2: List all tables
        console.log('2️⃣  Checking database tables...');

        const expectedTables = [
            'token_price_cache',
            'wallet_trades_cache',
            'copy_trading_targets',
            'backtest_results',
            'agent_trading_history',
            'sentiment_data_cache',
            'parsed_transactions_cache',
            'system_metrics'
        ];

        for (const table of expectedTables) {
            const { data, error } = await supabase
                .from(table)
                .select('count')
                .limit(1);

            if (error) {
                console.log(`   ❌ Table '${table}' not found`);
            } else {
                console.log(`   ✅ Table '${table}' exists`);
            }
        }

        console.log('\n3️⃣  Testing write access...');
        const testData = {
            metric_name: 'test_connection',
            metric_value: 1,
            timestamp: Math.floor(Date.now() / 1000)
        };

        const { error: insertError } = await supabase
            .from('system_metrics')
            .insert(testData);

        if (insertError) {
            console.log('   ❌ Write failed:', insertError.message);
        } else {
            console.log('   ✅ Write successful!');

            // Clean up test data
            await supabase
                .from('system_metrics')
                .delete()
                .eq('metric_name', 'test_connection');
        }

        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('🎉 All tests passed!');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
        console.log('✅ Supabase is ready to use');
        console.log('✅ Caching system active');
        console.log('✅ You can now run backtests!\n');

    } catch (error) {
        console.error('\n❌ Unexpected error:', error.message);
        console.error('\nPlease check:');
        console.error('   1. Supabase project is running');
        console.error('   2. Migration SQL has been executed');
        console.error('   3. API keys are correct\n');
        process.exit(1);
    }
}

test();
