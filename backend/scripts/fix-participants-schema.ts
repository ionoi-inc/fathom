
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
        console.log('--- FIXING PARTICIPANTS TABLE ---');

        // Add room_state
        try {
            await client.query(`ALTER TABLE participants ADD COLUMN IF NOT EXISTS room_state TEXT`);
            console.log("Added room_state column.");
        } catch (e: any) { console.log("room_state err:", e.message); }

        // Add agent_id
        try {
            await client.query(`ALTER TABLE participants ADD COLUMN IF NOT EXISTS agent_id UUID`);
            console.log("Added agent_id column.");
        } catch (e: any) { console.log("agent_id err:", e.message); }

        console.log("✅ PARTICIPANTS FIXED.");
        await client.end();
    } catch (err: any) {
        console.error('❌ FIX FAILED:', err.message);
        process.exit(1);
    }
}

fix();
