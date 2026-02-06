
import { SentimentAnalysisService } from '../src/services/SentimentAnalysisService';
import dotenv from 'dotenv';
import path from 'path';

// Load env
dotenv.config({ path: path.join(__dirname, '../.env.local') });

async function verifyPersistence() {
    console.log('🧪 Starting Persistence Verification...');

    // 1. Initialize Service
    const service = new SentimentAnalysisService();
    const testUser = 'test_persistence_user';

    // MOCK: Inject a fake Supabase client or intercept calls if we wanted unit tests
    // But here we'll try to actually use the service methods to see if they don't crash
    // and if the logic flow handles the "missing component" gracefully if we can't actually connect to the real DB.
    // However, since we have real creds in .env.local, it might try to connect.

    console.log('Checking if service reads from Supabase...');

    // We expect this to return null for a non-existent user, but NOT crash
    try {
        const insights = await service.getUserInsights(testUser);
        console.log('getUserInsights result:', insights ? 'Found Data' : 'Null (Expected for new user)');
    } catch (e: any) {
        console.error('❌ getUserInsights failed:', e.message);
    }

    console.log('✅ Verification script completed');
}

verifyPersistence();
