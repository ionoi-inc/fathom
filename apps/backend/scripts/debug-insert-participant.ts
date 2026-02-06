
import { Client } from 'pg';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env') });
dotenv.config({ path: path.join(__dirname, '../.env.local') });

const url = process.env.POSTGRES_URL;
const client = new Client({ connectionString: url });

async function debugInsert() {
    try {
        await client.connect();
        console.log('--- DEBUG INSERT PARTICIPANT ---');

        const AGENT_ID = "3c507d35-c8f8-0778-ac58-14cb5c744335";
        const ROOM_ID = "3c507d35-c8f8-0778-ac58-14cb5c744335";
        // Entity ID = Agent ID (based on my seed)
        const ENTITY_ID = AGENT_ID;

        // Verify dependencies
        const agent = await client.query("SELECT id FROM agents WHERE id=$1", [AGENT_ID]);
        if (agent.rowCount === 0) throw new Error("Agent missing!");

        const room = await client.query("SELECT id FROM rooms WHERE id=$1", [ROOM_ID]);
        if (room.rowCount === 0) throw new Error("Room missing!");

        const entity = await client.query("SELECT id FROM entities WHERE id=$1", [ENTITY_ID]);
        if (entity.rowCount === 0) throw new Error("Entity missing!");

        console.log("Dependencies exist. Attempting Insert...");

        // Try insert matching v1.7.2 schema
        // Note: plugin-sql likely only sets camelCase keys or snake_case depending on version.
        // My migration 032 has BOTH.
        // I will try to insert ALL.

        await client.query(`
            INSERT INTO participants (
                id, 
                "roomId", "userId", 
                room_id, user_id, entity_id
            ) VALUES (
                gen_random_uuid(),
                $1, $2,
                $1, $2, $3
            )
        `, [ROOM_ID, AGENT_ID, ENTITY_ID]);

        console.log("✅ INSERT SUCCESS!");
        await client.end();
    } catch (err: any) {
        console.error('❌ INSERT FAILED:', err.message);
        if (err.detail) console.error("Detail:", err.detail);
        if (err.table) console.error("Table:", err.table);
        if (err.constraint) console.error("Constraint:", err.constraint);
        process.exit(1);
    }
}

debugInsert();
