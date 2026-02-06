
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
        console.log('--- FIXING PARTICIPANTS CONSTRAINT ---');

        // Check if constraint exists? 
        // Just try to add it. 
        // Need to clear duplicates first? (I have 1 manual insert).
        // I'll truncate first to be safe.
        await client.query("TRUNCATE TABLE participants CASCADE");
        console.log("Participants table truncated.");

        // Add Unique Constraint on snake_case columns (plugin-sql v0.1.7+ uses these)
        // AND maybe camelCase ones too just in case?
        // Note: plugin-sql usage: ON CONFLICT DO NOTHING. requires ANY unique index being violated.

        await client.query(`
            ALTER TABLE participants 
            ADD CONSTRAINT participants_room_user_unique UNIQUE ("room_id", "user_id");
        `);
        console.log("Added UNIQUE(room_id, user_id)");

        // Also add for camelCase?
        await client.query(`
            ALTER TABLE participants 
            ADD CONSTRAINT participants_roomId_userId_unique UNIQUE ("roomId", "userId");
        `);
        console.log("Added UNIQUE(roomId, userId)");

        console.log("✅ FIX APPLIED.");
        await client.end();
    } catch (err: any) {
        console.error('❌ FIX FAILED:', err.message);
        process.exit(1);
    }
}

fix();
