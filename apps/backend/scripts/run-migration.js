const { createClient } = require('@supabase/supabase-js');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SECRET_KEY;

console.log('\n🔄 Supabase Migration Helper\n');
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing Supabase credentials!\n');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkMigration() {
    try {
        console.log('📋 Checking migration status...\n');

        const tables = [
            'token_price_cache',
            'wallet_trades_cache',
            'copy_trading_targets',
            'backtest_results',
            'agent_trading_history',
            'sentiment_data_cache',
            'parsed_transactions_cache',
            'system_metrics'
        ];

        let allExist = true;
        const missing = [];

        for (const table of tables) {
            const { error } = await supabase
                .from(table)
                .select('count')
                .limit(1);

            if (error) {
                allExist = false;
                missing.push(table);
                console.log(`   ❌ Table '${table}' - MISSING`);
            } else {
                console.log(`   ✅ Table '${table}' - EXISTS`);
            }
        }

        console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

        if (!allExist) {
            console.log('⚠️  Migration needed!\n');
            console.log('Missing tables:', missing.join(', '));
            console.log('\nTo run the migration:\n');
            console.log('1. Go to: ' + supabaseUrl.replace('https://', 'https://supabase.com/dashboard/project/') + '/editor/sql');
            console.log('2. Click "New query"');
            console.log('3. Copy the SQL from: backend/supabase/migrations/001_initial_schema.sql');
            console.log('4. Paste and click "Run"\n');

            // Read the SQL file and display it
            const sqlPath = path.resolve(__dirname, '../supabase/migrations/001_initial_schema.sql');
            if (fs.existsSync(sqlPath)) {
                console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                console.log('SQL MIGRATION SCRIPT:');
                console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
                const sql = fs.readFileSync(sqlPath, 'utf8');
                console.log(sql);
                console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
            }
        } else {
            console.log('✅ All tables exist!');
            console.log('✅ Migration already completed\n');
            console.log('You can now run: node scripts/test-supabase.js\n');
        }

    } catch (error) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    }
}

checkMigration();
