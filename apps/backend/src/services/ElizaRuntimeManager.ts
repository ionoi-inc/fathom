import { AgentRuntime, Memory } from '@elizaos/core';
// @ts-ignore: plugin-sql types are disconnected in alpha build
import { createDatabaseAdapter, DatabaseMigrationService, plugin } from '@elizaos/plugin-sql';
import { fathomPlugin } from '@elizaos/plugin-fathom';
import openaiPlugin from '@elizaos/plugin-openai';
import { v4 as uuid } from 'uuid';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// Import all custom actions


dotenv.config();

// Fathom Agent ID (consistent across restarts)
const FATHOM_AGENT_ID = "3c507d35-c8f8-0778-ac58-14cb5c744335";

/**
 * ElizaOS Runtime Manager
 *
 * Manages initialization and lifecycle of the Fathom agent runtime.
 * Provides singleton access to the agent throughout the application.
 */
export class ElizaRuntimeManager {
    private static fathomRuntime: AgentRuntime | null = null;
    private static isInitialized: boolean = false;

    /**
     * Get or create a room in the database
     */
    static async getOrCreateRoom(roomId: string, source: string, channelId?: string, agentId?: string): Promise<string> {
        if (!this.fathomRuntime) {
            throw new Error('Runtime not initialized');
        }

        try {
            // Check if room exists
            const rooms = await this.fathomRuntime.adapter.getRoomsByIds([roomId as any]);
            if (rooms && rooms.length > 0) {
                return roomId;
            }

            // Create room
            await this.fathomRuntime.adapter.createRooms([{
                id: roomId as any,
                agentId: this.fathomRuntime.agentId,
                source,
                type: 'GROUP' as any,
                messageServerId: this.fathomRuntime.agentId,
                worldId: this.fathomRuntime.agentId,
                name: `Room ${roomId.slice(0, 8)}`,
                metadata: {},
                channelId: channelId as any || roomId as any
            }]);

            return roomId;
        } catch (error: any) {
            console.warn('[ElizaRuntime] Room creation error (may already exist):', error.message);
            return roomId;
        }
    }

    /**
     * Get or create an entity (user account) in the database
     */
    static async getOrCreateAccount(userId: string, username: string | null, name: string | null, source: string): Promise<string> {
        if (!this.fathomRuntime) {
            throw new Error('Runtime not initialized');
        }

        try {
            // Check if entity exists
            const entities = await this.fathomRuntime.adapter.getEntitiesByIds([userId as any]);
            if (entities && entities.length > 0) {
                return userId;
            }

            // Create entity
            await this.fathomRuntime.adapter.createEntities([{
                id: userId as any,
                agentId: this.fathomRuntime.agentId,
                names: [username || name || `User ${userId.slice(0, 8)}`],
                metadata: { source }
            }]);

            return userId;
        } catch (error: any) {
            console.warn('[ElizaRuntime] Entity creation error (may already exist):', error.message);
            return userId;
        }
    }

    /**
     * Initialize the Fathom agent runtime
     */
    static async initialize(): Promise<void> {
        if (this.isInitialized) {
            console.log('[ElizaRuntime] Already initialized');
            return;
        }

        console.log('[ElizaRuntime] Initializing Fathom agent...');

        try {
            // Load character file
            const fathomPath = path.join(process.cwd(), 'characters', 'fathom.character.json');

            if (!fs.existsSync(fathomPath)) {
                throw new Error(`Fathom character file not found: ${fathomPath}`);
            }

            const fathomCharacter = JSON.parse(fs.readFileSync(fathomPath, 'utf-8'));
            console.log(`[ElizaRuntime] Loaded character: ${fathomCharacter.name}`);

            // Verify OpenAI API key
            const openaiKey = process.env.OPENAI_API_KEY;
            if (!openaiKey) {
                console.error('[ElizaRuntime] OPENAI_API_KEY missing');
                throw new Error('OPENAI_API_KEY not found in environment');
            }

            // Database Connection Logic
            const postgresUrl = process.env.POSTGRES_URL;
            if (!postgresUrl) {
                console.error('[ElizaRuntime] POSTGRES_URL missing in environment');
                throw new Error('POSTGRES_URL is required in .env. Format: postgresql://postgres:[password]@[host]:5432/[db]');
            }

            // Set agent ID on character (MUST be done before creating adapter)
            fathomCharacter.id = FATHOM_AGENT_ID;
            console.log(`[ElizaRuntime] Using Fathom Agent ID: ${FATHOM_AGENT_ID}`);

            // Create database adapter with correct agent ID
            console.log('[ElizaRuntime] Creating database adapter...');
            const dbAdapter = createDatabaseAdapter(
                { postgresUrl },
                FATHOM_AGENT_ID as any
            );
            console.log('[ElizaRuntime] Database adapter created.');

            // Run Migrations
            console.log('[ElizaRuntime] Running migrations...');
            try {
                const migrationService = new DatabaseMigrationService();
                await migrationService.initializeWithDatabase((dbAdapter as any).db);
                migrationService.registerSchema('plugin-sql', plugin.schema);
                await migrationService.runAllPluginMigrations();
                console.log('[ElizaRuntime] Migrations completed successfully.');
            } catch (migrationError: any) {
                console.error('[ElizaRuntime] ❌ MIGRATION FAILED:', migrationError.message);
                throw new Error(`Database migration failed: ${migrationError.message}`);
            }

            // Create Fathom runtime
            console.log('[ElizaRuntime] Creating Fathom runtime...');
            this.fathomRuntime = new AgentRuntime({
                adapter: dbAdapter,
                character: fathomCharacter,
                plugins: [openaiPlugin, fathomPlugin]
            });

            // Register actions


            console.log(`[ElizaRuntime] ✅ Fathom runtime created: ${this.fathomRuntime.agentId}`);

            // Initialize Runtime
            console.log('[ElizaRuntime] 🚀 Initializing Fathom runtime...');
            try {
                await this.fathomRuntime.initialize();
                console.log('[ElizaRuntime] ✅ Fathom runtime initialized.');
            } catch (err: any) {
                if (err.message && err.message.includes('participant to its own room')) {
                    console.warn('[ElizaRuntime] ⚠️ Fathom participant already exists (Ignoring)');
                } else {
                    console.error('[ElizaRuntime] ❌ FATHOM INIT FAILED:', err.message);
                    throw err;
                }
            }

            this.isInitialized = true;
            console.log('[ElizaRuntime] ✅ Fathom agent initialized successfully');

            // DEBUG: Print loaded actions and character
            console.log('--- DEBUG DIAGNOSTICS ---');
            console.log('Character Name:', this.fathomRuntime.character.name);
            console.log('System Prompt Length:', this.fathomRuntime.character.system?.length);
            console.log('Registered Actions:', this.fathomRuntime.actions.map(a => a.name).join(', '));
            console.log('-------------------------');

        } catch (error: any) {
            console.error('❌ [ElizaRuntime] CRITICAL INIT FAILURE ❌');
            console.error('Error:', error.message);
            if (error.stack) console.error('Stack:', error.stack);
            this.isInitialized = false;
            throw error;
        }
    }

    /**
     * Get The Fathom runtime
     */
    static getFathom(): AgentRuntime {
        if (!this.fathomRuntime) {
            throw new Error('ElizaRuntime not initialized. Call initialize() first.');
        }
        return this.fathomRuntime;
    }

    /**
     * Get The Abyss runtime (deprecated - returns Fathom for backwards compatibility)
     */
    static getAbyss(): AgentRuntime {
        console.warn('[ElizaRuntime] getAbyss() is deprecated - returning Fathom runtime');
        return this.getFathom();
    }

    /**
     * Process a message with Fathom agent
     */
    static async processMessage(
        message: string,
        userId: string,
        roomId: string,
        userName?: string,
        userScreenName?: string
    ): Promise<string | null> {
        if (!this.isInitialized || !this.fathomRuntime) {
            throw new Error('ElizaRuntime not initialized');
        }

        console.log('[ElizaRuntime] Processing message with Fathom...');

        if (!this.fathomRuntime.messageService) {
            console.error('[ElizaRuntime] Message service not available');
            return null;
        }

        const messageId = uuid();
        const memory: Memory = {
            id: messageId as any,
            agentId: this.fathomRuntime.agentId,
            roomId: roomId as any,
            content: {
                text: message,
                source: 'client_chat',
            },
            createdAt: Date.now(),
            entityId: userId as any
        };

        try {
            const result = await this.fathomRuntime.messageService.handleMessage(
                this.fathomRuntime,
                memory
            );

            console.log('[Eliza] Fathom HandleMessage Result:', JSON.stringify(result, null, 2));

            if (result && result.responseContent) {
                return result.responseContent.text || null;
            }

            return null;
        } catch (error: any) {
            console.error('[ElizaRuntime] Error processing message:', error);
            return `Error: ${error.message}`;
        }
    }

    /**
     * Process a message with both agents (deprecated - returns Fathom only)
     */
    static async processDualPerspective(
        message: string,
        userId: string,
        roomId: string,
        userName?: string,
        userScreenName?: string
    ): Promise<{
        fathom: string | null;
        abyss: string | null;
    }> {
        const response = await this.processMessage(message, userId, roomId, userName, userScreenName);
        return {
            fathom: response,
            abyss: response  // Same response for backwards compatibility
        };
    }

    /**
     * Get runtime status
     */
    static getStatus(): {
        initialized: boolean;
        fathom: { agentId: string | null };
        abyss: { agentId: string | null };
    } {
        return {
            initialized: this.isInitialized,
            fathom: {
                agentId: this.fathomRuntime?.agentId || null
            },
            abyss: {
                agentId: this.fathomRuntime?.agentId || null  // Same as Fathom for backwards compatibility
            }
        };
    }

    /**
     * Shutdown runtime
     */
    static async shutdown(): Promise<void> {
        console.log('[ElizaRuntime] Shutting down agents...');
        this.fathomRuntime = null;
        this.isInitialized = false;
        console.log('[ElizaRuntime] ✅ Agents shut down');
    }

    // Alias for backward compatibility
    static async processWithPersona(
        message: string,
        userId: string,
        roomId: string,
        userName?: string,
        userScreenName?: string
    ): Promise<{ fathom: any, abyss: any }> {
        return this.processDualPerspective(message, userId, roomId, userName, userScreenName);
    }
}

// Export convenience functions
export const initializeEliza = () => ElizaRuntimeManager.initialize();
export const getFathomRuntime = () => ElizaRuntimeManager.getFathom();
export const getAbyssRuntime = () => ElizaRuntimeManager.getAbyss(); // Deprecated - returns Fathom
export const processDualPerspective = (message: string, userId: string, roomId: string, userName?: string, userScreenName?: string) =>
    ElizaRuntimeManager.processDualPerspective(message, userId, roomId, userName, userScreenName);
export const processWithPersona = (message: string, userId: string, roomId: string, userName?: string, userScreenName?: string) =>
    ElizaRuntimeManager.processDualPerspective(message, userId, roomId, userName, userScreenName);
