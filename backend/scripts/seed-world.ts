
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

async function seed() {
    try {
        await client.connect();
        console.log('✅ Connected. Seeding Agent Data...');

        // Fathom Data
        // Experiment: EntityID = AgentID (standard for Eliza main agent entity)
        const fathomId = '3c507d35-c8f8-0778-ac58-14cb5c744335';
        const fathomEntityId = '3c507d35-c8f8-0778-ac58-14cb5c744335';
        const fathomRoomId = '3c507d35-c8f8-0778-ac58-14cb5c744335'; // Main Room often matches AgentID

        // Abyss Data
        const abyssId = '030d9312-f32b-0841-9ae6-fd45521eafa5';
        const abyssEntityId = '030d9312-f32b-0841-9ae6-fd45521eafa5';
        const abyssRoomId = '030d9312-f32b-0841-9ae6-fd45521eafa5';

        async function seedAgent(agentId: string, entityId: string, roomId: string, name: string) {
            console.log(`--- Seeding ${name} ---`);

            try {
                process.stdout.write('Agent... ');
                await client.query(`
                    INSERT INTO agents (id, name, username, created_at)
                    VALUES ($1::uuid, $2, $2, NOW())
                    ON CONFLICT (id) DO NOTHING;
                `, [agentId, name]);
                console.log('OK');
            } catch (e: any) { console.error('FAIL:', e.message); }

            try {
                process.stdout.write('World... ');
                await client.query(`
                    INSERT INTO worlds (id, agent_id, name, message_server_id, created_at)
                    VALUES ($1::uuid, $1::uuid, $2, $1::text, NOW())
                    ON CONFLICT (id) DO NOTHING;
                `, [agentId, name + "'s World"]);
                console.log('OK');
            } catch (e: any) { console.error('FAIL:', e.message); }

            try {
                process.stdout.write('Entity... ');
                await client.query(`
                    INSERT INTO entities (id, agent_id, names, metadata, created_at)
                    VALUES ($1::uuid, $2::uuid, ARRAY[$3], '{}'::jsonb, NOW())
                    ON CONFLICT (id) DO NOTHING;
                `, [entityId, agentId, name]);
                console.log('OK');
            } catch (e: any) { console.error('FAIL:', e.message); }

            try {
                process.stdout.write('Room... ');
                // Main room
                await client.query(`
                    INSERT INTO rooms (id, agent_id, name, channel_id, world_id, source, type, created_at)
                    VALUES ($1::uuid, $2::uuid, $3, $2::text, $2::uuid, 'elizaos', 'SELF', NOW())
                    ON CONFLICT (id) DO NOTHING;
                `, [roomId, agentId, name]);
                console.log('OK');
            } catch (e: any) { console.error('FAIL:', e.message); }

            // NOTE: We do NOT seed participant here. We let Runtime do it.
        }

        await seedAgent(fathomId, fathomEntityId, fathomRoomId, 'Fathom');
        await seedAgent(abyssId, abyssEntityId, abyssRoomId, 'Abyss');

        console.log('✅ Seed function finished.');
        await client.end();
    } catch (err: any) {
        console.error('❌ General Seed Error:', err.message);
        process.exit(1);
    }
}

seed();
