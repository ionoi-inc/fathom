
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

async function clear() {
    try {
        await client.connect();

        console.log('Clearing participants for Fathom/Abyss...');
        // Fathom ID: 3c507d35-c8f8-0778-ac58-14cb5c744335
        // Abyss ID: 030d9312-f32b-0841-9ae6-fd45521eafa5

        await client.query(`DELETE FROM participants WHERE "userId" IN ('3c507d35-c8f8-0778-ac58-14cb5c744335', '030d9312-f32b-0841-9ae6-fd45521eafa5')`);
        await client.query(`DELETE FROM participants WHERE "user_id" IN ('3c507d35-c8f8-0778-ac58-14cb5c744335', '030d9312-f32b-0841-9ae6-fd45521eafa5')`); // snake_case too

        console.log('✅ Participants cleared.');
        await client.end();
    } catch (err: any) {
        console.error('❌ Failed:', err.message);
        process.exit(1);
    }
}

clear();
