import { AgentRuntime } from '@elizaos/core';
import createDatabaseAdapter from '@elizaos/plugin-sql';
import { FarcasterAgentClient } from '@ai16z/client-farcaster';
import { NeynarAPIClient, Configuration } from '@neynar/nodejs-sdk';
import { generateSignalAction } from '../actions/generateSignal';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// Load .env with explicit path (same pattern as other services)
dotenv.config({ path: path.join(__dirname, '../../.env') });

/**
 * ElizaOS-powered Farcaster Service
 *
 * This service runs The Architect agent on Farcaster using the ElizaOS framework.
 * It replaces the manual FarcasterService with autonomous agent behavior.
 *
 * Features:
 * - Autonomous posting based on character personality
 * - Memory of previous casts and interactions
 * - Character-driven response generation
 * - Integration with custom actions (generateSignal)
 */

export class ElizaFarcasterService {
    private runtime: AgentRuntime | null = null;
    private client: FarcasterAgentClient | null = null;
    private characterName: 'architect' | 'hunter' = 'architect';
    private isRunning: boolean = false;

    constructor(characterName: 'architect' | 'hunter' = 'architect') {
        this.characterName = characterName;
    }

    /**
     * Initialize the Eliza agent runtime with Farcaster client
     */
    async initialize(): Promise<void> {
        console.log(`[ElizaFarcaster] Initializing ${this.characterName} agent...`);

        // Load character file
        const characterPath = path.join(process.cwd(), 'characters', `${this.characterName}.character.json`);
        if (!fs.existsSync(characterPath)) {
            throw new Error(`Character file not found: ${characterPath}`);
        }

        const character = JSON.parse(fs.readFileSync(characterPath, 'utf-8'));
        console.log(`[ElizaFarcaster] Loaded character: ${character.name}`);

        // Initialize database adapter using plugin-sql (Supabase is Postgres-compatible)
        // v1.7.2 uses createDatabaseAdapter with postgresUrl
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

        if (!supabaseUrl || !supabaseKey) {
            throw new Error('Supabase credentials not found');
        }

        // Construct Postgres connection string for Supabase
        const postgresUrl = `postgresql://postgres.${supabaseUrl.split('//')[1].split('.')[0]}:${supabaseKey}@${supabaseUrl.split('//')[1]}/postgres`;

        // Create database adapter
        const dbAdapter = createDatabaseAdapter(
            { postgresUrl },
            character.id || 'farcaster-agent'
        );

        // Initialize Neynar client
        const neynarApiKey = process.env.NEYNAR_API_KEY;
        if (!neynarApiKey) {
            throw new Error('NEYNAR_API_KEY not found');
        }

        const signerUuid = process.env.NEYNAR_SIGNER_UUID;
        if (!signerUuid) {
            throw new Error('NEYNAR_SIGNER_UUID not found - required for posting');
        }

        // Create AgentRuntime with custom actions
        // v1.7.2 API: adapter instead of databaseAdapter, no deprecated options
        this.runtime = new AgentRuntime({
            adapter: dbAdapter,
            character
        });

        // Register actions after construction (v1.7.2 pattern)
        this.runtime.registerAction(generateSignalAction);

        console.log(`[ElizaFarcaster] Runtime created for agent: ${this.runtime.agentId}`);

        // Create Farcaster client (will use manually for posting)
        // Note: FarcasterAgentClient handles its own client initialization
        // Note: FarcasterAgentClient will be initialized but we'll use manual control
        // for initial testing rather than autonomous mode
        // Type cast needed as AgentRuntime implements IAgentRuntime in v1.7.2
        this.client = new FarcasterAgentClient(this.runtime as any);

        console.log(`[ElizaFarcaster] ✅ ${character.name} initialized successfully`);
    }

    /**
     * Start autonomous Farcaster behavior
     *
     * WARNING: This will make the agent post autonomously based on its character.
     * Use with caution in production.
     */
    async start(): Promise<void> {
        if (!this.runtime || !this.client) {
            throw new Error('Service not initialized. Call initialize() first.');
        }

        if (this.isRunning) {
            console.log(`[ElizaFarcaster] Already running`);
            return;
        }

        console.log(`[ElizaFarcaster] 🚀 Starting autonomous ${this.characterName} agent...`);

        await this.client.start();
        this.isRunning = true;

        console.log(`[ElizaFarcaster] ✅ Agent is now live on Farcaster`);
        console.log(`[ElizaFarcaster] The ${this.runtime.character.name} will:`);
        console.log(`  - Post autonomously based on character traits`);
        console.log(`  - Respond to mentions`);
        console.log(`  - Remember conversation history`);
        console.log(`  - Execute custom actions when triggered`);
    }

    /**
     * Stop autonomous behavior
     */
    async stop(): Promise<void> {
        if (!this.client || !this.isRunning) {
            console.log(`[ElizaFarcaster] Not running`);
            return;
        }

        console.log(`[ElizaFarcaster] Stopping ${this.characterName} agent...`);

        await this.client.stop();
        this.isRunning = false;

        console.log(`[ElizaFarcaster] ✅ Agent stopped`);
    }

    /**
     * Manually generate and post a cast (for testing)
     *
     * This bypasses autonomous behavior and directly generates a cast
     * based on the character's personality.
     */
    async generateAndPostCast(context?: string): Promise<string> {
        if (!this.runtime) {
            throw new Error('Service not initialized');
        }

        console.log(`[ElizaFarcaster] Generating cast for ${this.characterName}...`);

        // Use the runtime to generate a message based on character
        // In a real implementation, this would use the character's post examples
        // and current market context to generate an appropriate cast

        const prompt = context || 'Generate a market update cast based on current conditions';

        // For MVP, we'll use a simple template-based approach
        // In production, this should call runtime.composeState() or similar
        const castText = await this.generateCastFromCharacter(prompt);

        console.log(`[ElizaFarcaster] Generated cast: "${castText}"`);

        // Post the cast using Neynar SDK
        const neynarApiKey = process.env.NEYNAR_API_KEY;
        const signerUuid = process.env.NEYNAR_SIGNER_UUID;

        if (!neynarApiKey) {
            throw new Error('NEYNAR_API_KEY required');
        }

        if (!signerUuid) {
            throw new Error('NEYNAR_SIGNER_UUID required');
        }

        try {
            const config = new Configuration({ apiKey: neynarApiKey });
            const neynarClient = new NeynarAPIClient(config);
            const response = await neynarClient.publishCast({
                signerUuid: signerUuid,
                text: castText
            });

            if (response?.cast?.hash) {
                console.log(`[ElizaFarcaster] Cast posted successfully: ${response.cast.hash}`);
                return response.cast.hash;
            }

            throw new Error('No hash returned from cast publication');
        } catch (error: any) {
            console.error(`[ElizaFarcaster] Failed to post cast:`, error.response?.data || error.message);
            throw new Error(`Failed to post cast: ${error.message}`);
        }
    }

    /**
     * Generate a cast based on character personality
     *
     * This is a simplified version for testing.
     * In production, should use Eliza's message generation system.
     */
    private async generateCastFromCharacter(context: string): Promise<string> {
        if (!this.runtime) {
            throw new Error('Runtime not initialized');
        }

        const character = this.runtime.character;

        // Use character's post examples as templates
        if (character.postExamples && character.postExamples.length > 0) {
            // For MVP, return a random post example
            // In production, should use LLM to generate new posts in this style
            const randomIndex = Math.floor(Math.random() * character.postExamples.length);
            return character.postExamples[randomIndex];
        }

        // Fallback
        return `${character.name} monitoring systems. All nominal.`;
    }

    /**
     * Get runtime statistics
     */
    getStatus(): {
        initialized: boolean;
        running: boolean;
        character: string;
        agentId: string | null;
    } {
        return {
            initialized: this.runtime !== null,
            running: this.isRunning,
            character: this.characterName,
            agentId: this.runtime?.agentId || null
        };
    }

    /**
     * Get agent's conversation memory (recent casts and interactions)
     */
    async getMemory(limit: number = 10): Promise<any[]> {
        if (!this.runtime) {
            return [];
        }

        try {
            // Fetch recent memories from database
            // v1.7.2: getMemories requires tableName parameter
            // Generate a stable UUID for farcaster-timeline room
            const farcasterRoomId = '00000000-0000-0000-0000-000000000001' as `${string}-${string}-${string}-${string}-${string}`;
            const memories = await this.runtime.getMemories({
                tableName: 'messages',
                roomId: farcasterRoomId,
                count: limit
            });

            return memories;
        } catch (error: any) {
            console.error(`[ElizaFarcaster] Failed to fetch memory:`, error.message);
            return [];
        }
    }
}

/**
 * Singleton instances for each character
 */
let architectFarcasterService: ElizaFarcasterService | null = null;
let hunterFarcasterService: ElizaFarcasterService | null = null;

/**
 * Get or create The Architect Farcaster service
 */
export function getArchitectFarcasterService(): ElizaFarcasterService {
    if (!architectFarcasterService) {
        architectFarcasterService = new ElizaFarcasterService('architect');
    }
    return architectFarcasterService;
}

/**
 * Get or create The Hunter Farcaster service
 */
export function getHunterFarcasterService(): ElizaFarcasterService {
    if (!hunterFarcasterService) {
        hunterFarcasterService = new ElizaFarcasterService('hunter');
    }
    return hunterFarcasterService;
}
