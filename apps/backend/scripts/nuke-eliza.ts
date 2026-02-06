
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

async function nuke() {
    try {
        await client.connect();
        console.log('☢️  NUKING Eliza Tables (Legacy Cleanup)...');

        // Drop in dependency order
        // participants -> rooms -> worlds -> entities -> agents (depends on what references what)
        // Cascade handles references.
        await client.query(`DROP TABLE IF EXISTS participants CASCADE`);
        await client.query(`DROP TABLE IF EXISTS rooms CASCADE`);
        await client.query(`DROP TABLE IF EXISTS worlds CASCADE`);
        await client.query(`DROP TABLE IF EXISTS entities CASCADE`);
        await client.query(`DROP TABLE IF EXISTS agents CASCADE`);
        // v2 / Generic tables
        await client.query(`DROP TABLE IF EXISTS components CASCADE`);
        await client.query(`DROP TABLE IF EXISTS embeddings CASCADE`);
        await client.query(`DROP TABLE IF EXISTS central_messages CASCADE`);
        await client.query(`DROP TABLE IF EXISTS message_servers CASCADE`);
        await client.query(`DROP TABLE IF EXISTS message_server_agents CASCADE`);
        await client.query(`DROP TABLE IF EXISTS channels CASCADE`);
        await client.query(`DROP TABLE IF EXISTS channel_participants CASCADE`);

        // Legacy / Standard
        await client.query(`DROP TABLE IF EXISTS knowledge CASCADE`);
        await client.query(`DROP TABLE IF EXISTS memories CASCADE`);
        await client.query(`DROP TABLE IF EXISTS relationships CASCADE`);
        await client.query(`DROP TABLE IF EXISTS logs CASCADE`);
        await client.query(`DROP TABLE IF EXISTS goals CASCADE`);
        await client.query(`DROP TABLE IF EXISTS cache CASCADE`);

        // Drizzle ORM migration tracking (critical for fresh schema)
        await client.query(`DROP TABLE IF EXISTS "__drizzle_migrations" CASCADE`);
        await client.query(`DROP TABLE IF EXISTS "drizzle_migrations" CASCADE`);

        // DROP THE ENTIRE MIGRATIONS SCHEMA (contains snapshots with old FK definitions)
        await client.query(`DROP SCHEMA IF EXISTS migrations CASCADE`);

        console.log('✅ Tables Dropped. Legacy is gone.');
        await client.end();
    } catch (err: any) {
        console.error('❌ Nuke failed:', err.message);
        process.exit(1);
    }
}

nuke();
