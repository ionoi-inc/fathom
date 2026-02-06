
import { Client } from 'pg';
import dotenv from 'dotenv';
import path from 'path';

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
        console.log('✅ Connected. Creating agents table...');

        const sql = `
        CREATE TABLE IF NOT EXISTS agents (
            id UUID PRIMARY KEY,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            enabled BOOLEAN DEFAULT TRUE,
            server_id TEXT,
            name TEXT,
            username TEXT,
            system TEXT,
            bio JSONB,
            message_examples JSONB,
            post_examples JSONB,
            topics JSONB,
            adjectives JSONB,
            knowledge JSONB,
            plugins JSONB,
            settings JSONB,
            style JSONB
        );
        `;

        await client.query(sql);
        console.log('✅ Created agents table.');

        // Also ensure rooms has agent_id if needed?
        // Drizzle failed adding constraint. 
        // We'll let Drizzle handle the FK if possible, or add it manually.
        // ALTER TABLE rooms ADD COLUMN IF NOT EXISTS agent_id UUID;

        await client.end();
    } catch (err: any) {
        console.error('❌ Migration failed:', err.message);
        process.exit(1);
    }
}

migrate();
