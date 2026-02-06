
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

async function check() {
    try {
        await client.connect();

        console.log('--- AGENTS ---');
        const agents = await client.query("SELECT id, name FROM agents");
        console.table(agents.rows);

        console.log('--- ROOMS ---');
        const rooms = await client.query("SELECT id, name, agent_id FROM rooms");
        console.table(rooms.rows);

        console.log('--- PARTICIPANTS ---');
        const participants = await client.query("SELECT * FROM participants");
        console.table(participants.rows);

        await client.end();
    } catch (err: any) {
        console.error('Query failed:', err.message);
        process.exit(1);
    }
}

check();
