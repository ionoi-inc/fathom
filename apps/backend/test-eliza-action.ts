import { AgentRuntime, ModelProviderName } from '@ai16z/eliza';
import { SupabaseDatabaseAdapter } from '@ai16z/adapter-supabase';
import { generateSignalAction } from './eliza-actions/generateSignal';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

/**
 * Test ElizaOS Custom Action: generateSignal
 *
 * This tests both The Architect and The Hunter characters
 * generating signals for the same market condition.
 */

async function testAction(characterName: 'architect' | 'hunter') {
    console.log(`\n${'='.repeat(60)}`);
    console.log(`TESTING: ${characterName.toUpperCase()} CHARACTER`);
    console.log('='.repeat(60));

    // Load character
    const characterPath = path.join(__dirname, 'characters', `${characterName}.character.json`);
    const character = JSON.parse(fs.readFileSync(characterPath, 'utf-8'));

    console.log(`\n[✓] Loaded: ${character.name}`);
    console.log(`[✓] Bio: ${character.bio[0]}`);

    // Initialize Supabase adapter
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
        throw new Error('Supabase credentials not found');
    }

    const databaseAdapter = new SupabaseDatabaseAdapter(supabaseUrl, supabaseKey);

    // Create runtime with custom action
    console.log(`\n[→] Creating runtime with generateSignal action...`);

    const runtime = new AgentRuntime({
        databaseAdapter,
        token: process.env.OPENAI_API_KEY || '',
        serverUrl: 'http://localhost:5101',
        character,
        modelProvider: ModelProviderName.OPENAI,
        actions: [generateSignalAction] // Register our custom action
    });

    console.log(`[✓] Runtime initialized with custom action`);

    // Test message 1: Clear signal request
    console.log(`\n[→] Test 1: Analyzing ETH signal request...`);

    const testMessage1 = {
        userId: 'test-user-123',
        agentId: runtime.agentId,
        roomId: 'test-room',
        content: {
            text: 'What do you think about $ETH right now? Should we trade it?'
        },
        createdAt: Date.now()
    };

    try {
        // Validate action triggers
        const shouldRun = await generateSignalAction.validate(runtime, testMessage1 as any);
        console.log(`[✓] Action validation: ${shouldRun ? 'TRIGGERED' : 'NOT TRIGGERED'}`);

        if (shouldRun) {
            // Execute action
            let responseText = '';
            await generateSignalAction.handler(
                runtime,
                testMessage1 as any,
                {} as any,
                {},
                (response: any) => {
                    responseText = response.text;
                }
            );

            console.log(`\n[${character.name}] Response:`);
            console.log(responseText);
        }
    } catch (error: any) {
        console.error(`[✗] Error processing message:`, error.message);
    }

    // Test message 2: Implicit signal request
    console.log(`\n[→] Test 2: Analyzing SOL opportunity...`);

    const testMessage2 = {
        userId: 'test-user-123',
        agentId: runtime.agentId,
        roomId: 'test-room',
        content: {
            text: 'I\'m seeing some interesting movement on $SOL. Analyze this opportunity.'
        },
        createdAt: Date.now()
    };

    try {
        const shouldRun = await generateSignalAction.validate(runtime, testMessage2 as any);
        console.log(`[✓] Action validation: ${shouldRun ? 'TRIGGERED' : 'NOT TRIGGERED'}`);

        if (shouldRun) {
            let responseText = '';
            await generateSignalAction.handler(
                runtime,
                testMessage2 as any,
                {} as any,
                {},
                (response: any) => {
                    responseText = response.text;
                }
            );

            console.log(`\n[${character.name}] Response:`);
            console.log(responseText);
        }
    } catch (error: any) {
        console.error(`[✗] Error processing message:`, error.message);
    }

    return runtime;
}

async function main() {
    console.log('\n' + '='.repeat(60));
    console.log('  ELIZA CUSTOM ACTION TEST');
    console.log('  Testing generateSignal with Architect + Hunter');
    console.log('='.repeat(60));

    try {
        // Test The Architect (conservative, 70% threshold)
        const architectRuntime = await testAction('architect');

        // Small delay
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Test The Hunter (aggressive, 55% threshold)
        const hunterRuntime = await testAction('hunter');

        console.log('\n' + '='.repeat(60));
        console.log('  COMPARISON SUMMARY');
        console.log('='.repeat(60));
        console.log('\nThe Architect:');
        console.log('  - Confidence Threshold: 70%');
        console.log('  - Position Sizing: 1.4x (conservative)');
        console.log('  - Tone: Systematic, data-driven, cautious');

        console.log('\nThe Hunter:');
        console.log('  - Confidence Threshold: 55%');
        console.log('  - Position Sizing: 2.2x (aggressive)');
        console.log('  - Tone: Instinctive, fast-moving, opportunistic');

        console.log('\n' + '='.repeat(60));
        console.log('  ✓ CUSTOM ACTION TEST COMPLETE');
        console.log('='.repeat(60));
        console.log('\nNext Steps:');
        console.log('  1. Integrate real market data (replace mock confidence)');
        console.log('  2. Connect to FathomService for actual signal generation');
        console.log('  3. Test with Farcaster client integration');
        console.log('  4. Deploy pilot Farcaster bot using this action\n');

    } catch (error: any) {
        console.error('\n[FATAL ERROR]', error);
        process.exit(1);
    }

    process.exit(0);
}

main();
