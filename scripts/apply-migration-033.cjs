#!/usr/bin/env node
/**
 * Apply migration 033 - Social Presence Tables
 * Run: node scripts/apply-migration-033.cjs
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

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

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SECRET_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    console.error('Missing SUPABASE_URL or SUPABASE_SECRET_KEY');
    process.exit(1);
}

// Read migration file
const migrationPath = path.join(__dirname, '..', 'apps', 'backend', 'supabase', 'migrations', '033_add_social_presence_tables.sql');
const migrationSQL = fs.readFileSync(migrationPath, 'utf-8');

// Split into statements (basic split, handles most cases)
const statements = migrationSQL
    .split(/;\s*$/m)
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'));

async function runSQL(sql) {
    const url = new URL(SUPABASE_URL);
    
    return new Promise((resolve, reject) => {
        const postData = JSON.stringify({ query: sql });
        
        const options = {
            hostname: url.hostname,
            port: 443,
            path: '/rest/v1/rpc/exec_sql',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'apikey': SUPABASE_SERVICE_KEY,
                'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
                'Content-Length': Buffer.byteLength(postData),
                'Prefer': 'return=minimal'
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                if (res.statusCode >= 200 && res.statusCode < 300) {
                    resolve({ success: true });
                } else {
                    resolve({ success: false, status: res.statusCode, error: data });
                }
            });
        });
        
        req.on('error', reject);
        req.write(postData);
        req.end();
    });
}

async function runViaPostgrest(sql) {
    // Alternative: use the SQL endpoint directly
    const url = new URL(SUPABASE_URL);
    
    return new Promise((resolve, reject) => {
        const options = {
            hostname: url.hostname,
            port: 443,
            path: '/rest/v1/',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'apikey': SUPABASE_SERVICE_KEY,
                'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
            }
        };

        // Just try to verify connection
        const getOptions = { ...options, method: 'GET', path: '/rest/v1/' };
        
        const req = https.request(getOptions, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                resolve({ status: res.statusCode, data });
            });
        });
        
        req.on('error', reject);
        req.end();
    });
}

async function main() {
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║       FATHOM MIGRATION 033 - SOCIAL PRESENCE TABLES        ║');
    console.log('╚════════════════════════════════════════════════════════════╝\n');

    console.log(`Supabase URL: ${SUPABASE_URL}`);
    console.log(`Migration file: ${migrationPath}`);
    console.log(`Total SQL statements: ${statements.length}\n`);

    // Test connection
    console.log('Testing connection...');
    const testResult = await runViaPostgrest('SELECT 1');
    console.log(`Connection test: ${testResult.status}\n`);

    // The Supabase REST API doesn't support raw SQL execution
    // Migrations need to be run via:
    // 1. Supabase Dashboard SQL Editor
    // 2. supabase CLI: supabase db push
    // 3. Direct postgres connection
    
    console.log('⚠️  NOTE: Supabase REST API does not support raw SQL execution.');
    console.log('   You need to apply this migration via one of these methods:\n');
    console.log('   Option 1: Supabase Dashboard');
    console.log('   - Go to: https://supabase.com/dashboard/project/YOUR_SUPABASE_PROJECT_ID/sql');
    console.log('   - Paste the migration SQL and run it\n');
    console.log('   Option 2: Supabase CLI');
    console.log('   - Run: supabase db push --db-url postgres://...\n');
    console.log('   Option 3: Direct Postgres Connection');
    console.log('   - Connect to the database directly\n');
    
    console.log('Migration SQL location:');
    console.log(migrationPath);
    
    // Output first few lines of migration for verification
    console.log('\n--- Migration Preview (first 30 lines) ---');
    console.log(migrationSQL.split('\n').slice(0, 30).join('\n'));
    console.log('...\n');
    
    console.log('Tables to be created:');
    const tables = migrationSQL.match(/CREATE TABLE IF NOT EXISTS (\w+)/g) || [];
    tables.forEach(t => console.log('  - ' + t.replace('CREATE TABLE IF NOT EXISTS ', '')));
}

main().catch(console.error);
