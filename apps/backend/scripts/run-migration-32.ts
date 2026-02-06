
import { Client } from 'pg';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config({ path: path.join(__dirname, '../.env.local') });

const url = process.env.POSTGRES_URL;
if (!url) {
    console.error('❌ POSTGRES_URL is missing!');
    process.exit(1);
}

const client = new Client({ connectionString: url });

async function migrate() {
    try {
        await client.connect();
        console.log('✅ Connected. Reading migration file...');

        const sqlPath = path.join(__dirname, '../supabase/migrations/032_eliza_core_v2.sql');
        const sql = fs.readFileSync(sqlPath, 'utf-8');

        console.log('Executing Migration 32...');
        await client.query(sql);
        console.log('✅ Migration 32 applied successfully.');

        await client.end();
    } catch (err: any) {
        console.error('❌ Migration failed:', err.message);
        process.exit(1);
    }
}

migrate();
