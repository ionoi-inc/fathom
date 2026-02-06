
import { Client } from 'pg';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config({ path: path.join(__dirname, '../.env.local') });

const url = process.env.POSTGRES_URL;
const client = new Client({ connectionString: url });

async function fix() {
    try {
        await client.connect();
        console.log('--- FIXING MEMORIES TABLE ---');

        // Add metadata
        try {
            await client.query(`ALTER TABLE memories ADD COLUMN IF NOT EXISTS metadata JSONB`);
            console.log("Added metadata column.");
        } catch (e: any) { console.log("Metadata err:", e.message); }

        // Add entity_id
        try {
            await client.query(`ALTER TABLE memories ADD COLUMN IF NOT EXISTS entity_id UUID`);
            console.log("Added entity_id column.");
        } catch (e: any) { console.log("Entity_id err:", e.message); }

        // Add world_id
        try {
            await client.query(`ALTER TABLE memories ADD COLUMN IF NOT EXISTS world_id UUID`);
            console.log("Added world_id column.");
        } catch (e: any) { console.log("World_id err:", e.message); }

        console.log("✅ MEMORIES FIXED.");
        await client.end();
    } catch (err: any) {
        console.error('❌ FIX FAILED:', err.message);
        process.exit(1);
    }
}

fix();
