
import { Client } from 'pg';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config({ path: path.join(__dirname, '../.env.local') });

const url = process.env.POSTGRES_URL;
const client = new Client({ connectionString: url });

async function check() {
    try {
        await client.connect();
        console.log('--- DB STATE CHECK ---');

        const agents = await client.query("SELECT id, name FROM agents");
        console.log('AGENTS:', JSON.stringify(agents.rows));

        const worlds = await client.query("SELECT id, name, agent_id FROM worlds");
        console.log('WORLDS:', JSON.stringify(worlds.rows));

        const entities = await client.query("SELECT id, names, agent_id FROM entities");
        console.log('ENTITIES:', JSON.stringify(entities.rows));

        const rooms = await client.query("SELECT id, name, agent_id FROM rooms");
        console.log('ROOMS:', JSON.stringify(rooms.rows));

        const parts = await client.query("SELECT room_id, user_id, entity_id FROM participants");
        console.log('PARTICIPANTS:', JSON.stringify(parts.rows));

        await client.end();
    } catch (err: any) {
        console.error('Check failed:', err.message);
        process.exit(1);
    }
}

check();
