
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

async function cleanup() {
    try {
        await client.connect();
        console.log('Cleaning up orphans...');

        const validAgentIds = [
            '3c507d35-c8f8-0778-ac58-14cb5c744335', // Fathom
            '030d9312-f32b-0841-9ae6-fd45521eafa5'  // Abyss
        ];

        // Delete rooms not linking to valid agents
        const roomsRes = await client.query(`
            DELETE FROM rooms 
            WHERE agent_id NOT IN ($1, $2)
        `, validAgentIds);
        console.log(`Deleted ${roomsRes.rowCount} orphan rooms.`);

        // Delete worlds
        const worldsRes = await client.query(`
            DELETE FROM worlds 
            WHERE agent_id NOT IN ($1, $2)
        `, validAgentIds);
        console.log(`Deleted ${worldsRes.rowCount} orphan worlds.`);

        // Delete entities
        const entRes = await client.query(`
            DELETE FROM entities 
            WHERE agent_id NOT IN ($1, $2)
        `, validAgentIds);
        console.log(`Deleted ${entRes.rowCount} orphan entities.`);

        // Delete agents themselves just in case (e.g. Architect seeded earlier?)
        const agentsRes = await client.query(`
            DELETE FROM agents 
            WHERE id NOT IN ($1, $2)
        `, validAgentIds);
        console.log(`Deleted ${agentsRes.rowCount} orphan agents.`);

        console.log('✅ Cleanup complete.');
        await client.end();
    } catch (err: any) {
        console.error('❌ Cleanup failed:', err.message);
        process.exit(1);
    }
}

cleanup();
