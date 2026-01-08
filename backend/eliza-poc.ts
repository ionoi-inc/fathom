import { AgentRuntime, ModelProviderName, defaultCharacter } from '@ai16z/eliza';
import { SupabaseDatabaseAdapter } from '@ai16z/adapter-supabase';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

/**
 * Eliza PoC - Test basic agent runtime with Architect character
 */
async function main() {
    console.log('[ELIZA PoC] Starting proof of concept...\n');

    // Load Architect character
    const characterPath = path.join(__dirname, 'characters', 'architect.character.json');
    const architectChar = JSON.parse(fs.readFileSync(characterPath, 'utf-8'));

    console.log(`[ELIZA PoC] Loaded character: ${architectChar.name}`);
    console.log(`[ELIZA PoC] Bio: ${architectChar.bio[0]}\n`);

    // Initialize Supabase adapter
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
        throw new Error('Supabase credentials not found. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY');
    }

    console.log('[ELIZA PoC] Initializing Supabase adapter...');
    const databaseAdapter = new SupabaseDatabaseAdapter(supabaseUrl, supabaseKey);

    // Initialize agent runtime
    console.log('[ELIZA PoC] Creating AgentRuntime...');
    const runtime = new AgentRuntime({
        databaseAdapter,
        token: process.env.OPENAI_API_KEY || '',
        serverUrl: 'http://localhost:5101',
        character: architectChar,
        modelProvider: ModelProviderName.OPENAI,
    });

    console.log('[ELIZA PoC] Runtime initialized successfully!\n');

    // Test basic functionality
    console.log('[ELIZA PoC] Testing agent response...');

    // Simulate user message
    const testMessage = {
        senderId: 'test-user-123',
        senderName: 'Test User',
        roomId: 'test-room',
        content: {
            text: 'What is your analysis of the current market conditions?'
        }
    };

    try {
        console.log(`[User]: ${testMessage.content.text}`);

        // Process message (this would normally trigger action evaluation and response)
        const response = await runtime.processActions(testMessage);

        console.log(`[The Architect]: (Response would appear here)\n`);
        console.log('[ELIZA PoC] ✅ Message processing successful!');
    } catch (error) {
        console.error('[ELIZA PoC] ❌ Error processing message:', error);
    }

    // Test memory system
    console.log('\n[ELIZA PoC] Testing memory system...');
    try {
        // Create a test memory
        const testMemory = {
            userId: 'test-user-123',
            agentId: runtime.agentId,
            roomId: 'test-room',
            content: {
                text: 'Remember this test interaction',
                metadata: {
                    type: 'test',
                    timestamp: Date.now()
                }
            }
        };

        await databaseAdapter.createMemory(testMemory as any);
        console.log('[ELIZA PoC] ✅ Memory created successfully!');

        // Retrieve memories
        const memories = await databaseAdapter.getMemories({
            roomId: 'test-room',
            agentId: runtime.agentId,
            count: 10
        });

        console.log(`[ELIZA PoC] ✅ Retrieved ${memories.length} memories`);
    } catch (error) {
        console.error('[ELIZA PoC] ❌ Error with memory system:', error);
    }

    // Test character data
    console.log('\n[ELIZA PoC] Character Configuration:');
    console.log(`  Name: ${runtime.character.name}`);
    console.log(`  Model: ${runtime.character.model}`);
    console.log(`  Provider: ${runtime.character.modelProvider}`);
    console.log(`  Topics: ${runtime.character.topics?.slice(0, 5).join(', ')}...`);

    console.log('\n[ELIZA PoC] ✅ Proof of concept complete!');
    console.log('\nNext steps:');
    console.log('  1. Create custom actions for Fathom (signal generation, etc.)');
    console.log('  2. Test with real OpenAI API calls');
    console.log('  3. Integrate with existing services');
    console.log('  4. Migrate Farcaster bot to use this runtime\n');

    process.exit(0);
}

main().catch((error) => {
    console.error('[ELIZA PoC] Fatal error:', error);
    process.exit(1);
});
