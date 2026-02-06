#!/usr/bin/env node
/**
 * Apply migration 033 via direct postgres connection
 */

const fs = require('fs');
const path = require('path');

// Load env from fathom workspace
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

// Try to use pg from main workspace
let Client;
try {
    Client = require('/data/home/.openclaw/workspace/node_modules/pg').Client;
} catch (e) {
    console.error('pg not found. Installing...');
    const { execSync } = require('child_process');
    execSync('npm install --prefix /tmp pg', { stdio: 'inherit' });
    Client = require('/tmp/node_modules/pg').Client;
}

const migrationPath = path.join(__dirname, '..', 'apps', 'backend', 'supabase', 'migrations', '033_add_social_presence_tables.sql');
const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');

async function main() {
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║   APPLYING MIGRATION 033 - SOCIAL PRESENCE TABLES          ║');
    console.log('╚════════════════════════════════════════════════════════════╝\n');

    const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!connectionString) {
        console.error('No DATABASE_URL or POSTGRES_URL found in .env.local');
        process.exit(1);
    }

    console.log('Connecting to Supabase Postgres...');
    const client = new Client({ connectionString, ssl: { rejectUnauthorized: false } });
    
    try {
        await client.connect();
        console.log('✅ Connected!\n');
        
        console.log('Running migration...');
        await client.query(migrationSQL);
        console.log('✅ Migration applied successfully!\n');

        // Verify tables were created
        const result = await client.query(`
            SELECT table_name 
            FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name IN ('social_posts', 'social_engagements', 'platform_credentials', 
                               'presence_orchestrator_state', 'content_templates', 'presence_daily_stats')
            ORDER BY table_name
        `);

        console.log('Created tables:');
        result.rows.forEach(row => console.log('  ✓ ' + row.table_name));

        // Check platform_credentials was seeded
        const creds = await client.query('SELECT platform, status FROM platform_credentials ORDER BY platform');
        console.log('\nSeeded platform credentials:');
        creds.rows.forEach(row => console.log(`  ✓ ${row.platform}: ${row.status}`));

    } catch (err) {
        console.error('❌ Migration failed:', err.message);
        if (err.message.includes('already exists')) {
            console.log('\n(This is OK if re-running migration - tables already exist)');
        }
    } finally {
        await client.end();
    }
}

main();
