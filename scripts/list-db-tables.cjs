#!/usr/bin/env node
/**
 * List all tables in Fathom's Supabase database
 */

const fs = require('fs');
const path = require('path');
const { Client } = require('/data/home/.openclaw/workspace/node_modules/pg');

// Load env
const envPath = path.join(__dirname, '..', '.env.local');
if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
        const [key, ...valueParts] = line.split('=');
        if (key && valueParts.length > 0) {
            process.env[key.trim()] = valueParts.join('=').trim();
        }
    });
}

async function main() {
    const client = new Client({ 
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: false }
    });
    
    await client.connect();
    
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║            FATHOM DATABASE SCHEMA OVERVIEW                 ║');
    console.log('╚════════════════════════════════════════════════════════════╝\n');

    // Get all tables with row counts
    const tables = await client.query(`
        SELECT 
            t.table_name,
            pg_stat_user_tables.n_live_tup AS row_count,
            pg_size_pretty(pg_total_relation_size('"' || t.table_schema || '"."' || t.table_name || '"')) AS size
        FROM information_schema.tables t
        LEFT JOIN pg_stat_user_tables ON t.table_name = pg_stat_user_tables.relname
        WHERE t.table_schema = 'public' 
        AND t.table_type = 'BASE TABLE'
        ORDER BY t.table_name
    `);

    console.log('TABLES');
    console.log('─'.repeat(70));
    console.log(String('Table Name').padEnd(40) + String('Rows').padStart(10) + String('Size').padStart(15));
    console.log('─'.repeat(70));
    
    let totalRows = 0;
    tables.rows.forEach(row => {
        const rows = parseInt(row.row_count) || 0;
        totalRows += rows;
        console.log(
            row.table_name.padEnd(40) + 
            String(rows).padStart(10) + 
            row.size.padStart(15)
        );
    });
    
    console.log('─'.repeat(70));
    console.log(`Total: ${tables.rows.length} tables, ~${totalRows} rows\n`);

    // Get views
    const views = await client.query(`
        SELECT table_name FROM information_schema.views 
        WHERE table_schema = 'public'
        ORDER BY table_name
    `);
    
    if (views.rows.length > 0) {
        console.log('VIEWS');
        console.log('─'.repeat(40));
        views.rows.forEach(row => console.log('  ' + row.table_name));
        console.log();
    }

    // Get functions
    const functions = await client.query(`
        SELECT routine_name, data_type 
        FROM information_schema.routines 
        WHERE routine_schema = 'public' 
        AND routine_type = 'FUNCTION'
        ORDER BY routine_name
    `);
    
    if (functions.rows.length > 0) {
        console.log(`FUNCTIONS (${functions.rows.length} total)`);
        console.log('─'.repeat(40));
        functions.rows.slice(0, 20).forEach(row => 
            console.log('  ' + row.routine_name + ' → ' + (row.data_type || 'void'))
        );
        if (functions.rows.length > 20) {
            console.log(`  ... and ${functions.rows.length - 20} more`);
        }
    }

    await client.end();
}

main().catch(console.error);
