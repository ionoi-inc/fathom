import { AgentRuntime, Memory } from '@elizaos/core';
// @ts-ignore: plugin-sql types are disconnected in alpha build
import { createDatabaseAdapter, DatabaseMigrationService, plugin } from '@elizaos/plugin-sql';
import { v4 as uuid } from 'uuid';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

// Import all custom actions
import { generateSignalAction } from '../actions/generateSignal';
import { analyzeSentimentAction } from '../actions/analyzeSentiment';
import { evaluateCopyTradeAction } from '../actions/evaluateCopyTrade';
import { executePaperTradeAction } from '../actions/executePaperTrade';

dotenv.config();

/**
 * ElizaOS Runtime Manager
 *
 * Manages initialization and lifecycle of Architect and Hunter agent runtimes.
 * Provides singleton access to both agents throughout the application.
 */
export class ElizaRuntimeManager {
    private static fathomRuntime: AgentRuntime | null = null;
    private static abyssRuntime: AgentRuntime | null = null;
    private static isInitialized: boolean = false;

    /**
     * Get or create a room in the database (v1.7.2 stub)
     */
    static async getOrCreateRoom(roomId: string, source: string, channelId?: string, agentId?: string): Promise<string> {
        // v1.7.2 migration: Room management is handled differently.
        // For now, valid UUIDs are sufficient.
        return roomId;
    }

    /**
     * Get or create an account in the database (v1.7.2 stub)
     */
    static async getOrCreateAccount(userId: string, username: string | null, name: string | null, source: string): Promise<string> {
        // v1.7.2 migration: Account management is handled differently.
        return userId;
    }

    /**
     * Initialize both Fathom and Abyss agent runtimes
     */
    static async initialize(): Promise<void> {
        if (this.isInitialized) {
            console.log('[ElizaRuntime] Already initialized');
            return;
        }

        console.log('[ElizaRuntime] Initializing Architect and Hunter agents...');

        try {
            // Load character files
            // Load character files (Switching from legacy Architect/Hunter to Fathom/Abyss)
            const fathomPath = path.join(process.cwd(), 'characters', 'fathom.character.json');
            const abyssPath = path.join(process.cwd(), 'characters', 'abyss.character.json');

            if (!fs.existsSync(fathomPath)) {
                throw new Error(`Fathom character file not found: ${fathomPath}`);
            }
            if (!fs.existsSync(abyssPath)) {
                throw new Error(`Abyss character file not found: ${abyssPath}`);
            }

            const fathomCharacter = JSON.parse(fs.readFileSync(fathomPath, 'utf-8'));
            const abyssCharacter = JSON.parse(fs.readFileSync(abyssPath, 'utf-8'));

            console.log(`[ElizaRuntime] Loaded characters: ${fathomCharacter.name}, ${abyssCharacter.name}`);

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

            console.log('[ElizaRuntime] Creating database adapter...');
            // Create shared database adapter for both agents
            const dbAdapter = createDatabaseAdapter(
                { postgresUrl },
                uuid() // Temporary agent ID for adapter creation
            );
            console.log('[ElizaRuntime] Database adapter created.');

            // Run Migrations (v1.7.2)
            console.log('[ElizaRuntime] Running migrations...');
            // Imports handled at top level

            try {
                const migrationService = new DatabaseMigrationService();
                // Access 'db' from adapter. Type might be opaque, verify at runtime.
                // If db connection fails here, catch block will handle it.
                await migrationService.initializeWithDatabase((dbAdapter as any).db);

                migrationService.registerSchema('plugin-sql', plugin.schema);
                await migrationService.runAllPluginMigrations();
                console.log('[ElizaRuntime] Migrations completed successfully.');
            } catch (migrationError: any) {
                console.warn('[ElizaRuntime] Migration warning:', migrationError.message);
                // Continue? If tables missing, runtimes will fail.
                // But if 'agents' table exists and just a migration file hash mismatch, we might continue.
                // For now log and continue, let runtime fail if critical.
            }

            // Create Fathom runtime
            console.log('[ElizaRuntime] Creating Fathom runtime...');
            // Force IDs to match Database Seeds (CRITICAL FIX)
            fathomCharacter.id = "3c507d35-c8f8-0778-ac58-14cb5c744335";
            abyssCharacter.id = "030d9312-f32b-0841-9ae6-fd45521eafa5";

            console.log(`[ElizaRuntime] Enforcing Fathom ID: ${fathomCharacter.id}`);
            console.log(`[ElizaRuntime] Enforcing Abyss ID: ${abyssCharacter.id}`);

            this.fathomRuntime = new AgentRuntime({
                adapter: dbAdapter,
                character: fathomCharacter
            });

            // Register actions after construction (v1.7.2 pattern)
            this.fathomRuntime.registerAction(generateSignalAction);
            this.fathomRuntime.registerAction(analyzeSentimentAction);
            this.fathomRuntime.registerAction(evaluateCopyTradeAction);
            this.fathomRuntime.registerAction(executePaperTradeAction);

            console.log(`[ElizaRuntime] ✅ Fathom runtime created: ${this.fathomRuntime.agentId}`);

            // Create Abyss (Hunter) runtime
            console.log('[ElizaRuntime] Creating Abyss (Hunter) runtime...');
            this.abyssRuntime = new AgentRuntime({
                adapter: dbAdapter,
                character: abyssCharacter
            });
            console.log(`[ElizaRuntime] ✅ Abyss runtime created: ${this.abyssRuntime.agentId}`);

            // Initialize Runtimes (Required for v1.7.2 to connect DB and load plugins)
            console.log('[ElizaRuntime] 🚀 Initializing Fathom runtime...');
            try {
                await this.fathomRuntime.initialize();
                console.log('[ElizaRuntime] ✅ Fathom runtime initialized.');
            } catch (err: any) {
                if (err.message && err.message.includes('participant to its own room')) {
                    console.warn('[ElizaRuntime] ⚠️ Fathom participant already exists (Ignoring Runtime Error)');
                } else {
                    console.error('[ElizaRuntime] ❌ FATHOM INIT HUNG/FAILED:', err.message);
                    throw err;
                }
            }

            console.log('[ElizaRuntime] 🚀 Initializing Abyss runtime...');
            try {
                await this.abyssRuntime.initialize();
                console.log('[ElizaRuntime] ✅ Abyss runtime initialized.');
            } catch (err: any) {
                if (err.message && err.message.includes('participant to its own room')) {
                    console.warn('[ElizaRuntime] ⚠️ Abyss participant already exists (Ignoring Runtime Error)');
                } else {
                    console.error('[ElizaRuntime] ❌ ABYSS INIT HUNG/FAILED:', err.message);
                    throw err;
                }
            }

            // Register actions for Fathom (Fathom actions were already registered before init)
            // Register actions for Abyss
            console.log('[ElizaRuntime] Registering actions for Abyss...');
            this.abyssRuntime.registerAction(generateSignalAction);
            this.abyssRuntime.registerAction(analyzeSentimentAction);
            this.abyssRuntime.registerAction(evaluateCopyTradeAction);
            this.abyssRuntime.registerAction(executePaperTradeAction);

            this.isInitialized = true;
            console.log('[ElizaRuntime] ✅ Both agents initialized successfully');

        } catch (error: any) {
            console.error('❌ [ElizaRuntime] CRITICAL INIT FAILURE ❌');
            console.error('Error:', error.message);
            if (error.stack) console.error('Stack:', error.stack);

            // FathomService.log('⚠️ ElizaOS Init Failed: ' + error.message);
            this.isInitialized = false;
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
     * Get The Abyss runtime
     */
    static getAbyss(): AgentRuntime {
        if (!this.abyssRuntime) {
            throw new Error('ElizaRuntime not initialized. Call initialize() first.');
        }
        return this.abyssRuntime;
    }

    /**
     * Process a message with both agents and return both perspectives
     */
    /**
     * Process a message with both agents and return both perspectives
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
        if (!this.isInitialized) {
            throw new Error('ElizaRuntime not initialized');
        }

        console.log('[ElizaRuntime] Processing message with both agents...');

        const processAgentMessage = async (runtime: AgentRuntime, agentName: string): Promise<string | null> => {
            if (!runtime.messageService) {
                console.error(`[ElizaRuntime] ${agentName} message service not available`);
                return null;
            }

            const messageId = uuid();
            const memory: Memory = {
                id: messageId as any, // Cast to UUID
                // userId removed for v1.7.2 compliance (use entityId)
                agentId: runtime.agentId,
                roomId: roomId as any,
                content: {
                    text: message,
                    source: 'client_chat', // Whitelisted source to ensure response
                    // action: 'WAIT' // Default action removed to let agent decide
                },
                createdAt: Date.now(),
                entityId: userId as any // Map userId to entityId for v1.7.2
            };

            // Add user metadata if provided
            if (userName || userScreenName) {
                // We could interact with the database adapter to ensure the user exists
                // but for now we'll rely on the runtime to handle ephemeral users if needed
            }

            try {
                // processMessage was internal in older versions, use handleMessage in v1.7.2
                const result = await runtime.messageService.handleMessage(
                    runtime,
                    memory
                );

                console.log(`[Eliza] ${agentName} HandleMessage Result:`, JSON.stringify(result, null, 2));

                if (result && result.responseContent) {
                    return result.responseContent.text || null;
                }

                return null;
            } catch (error: any) {
                console.error(`[ElizaRuntime] Error processing message for ${agentName}:`, error);
                return `Error: ${error.message}`;
            }
        };

        const [fathomResponse, abyssResponse] = await Promise.all([
            processAgentMessage(this.fathomRuntime!, 'Fathom'),
            processAgentMessage(this.abyssRuntime!, 'Abyss')
        ]);

        return {
            fathom: fathomResponse,
            abyss: abyssResponse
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
                agentId: this.abyssRuntime?.agentId || null
            }
        };
    }

    /**
     * Shutdown both runtimes
     */
    static async shutdown(): Promise<void> {
        console.log('[ElizaRuntime] Shutting down agents...');

        // Note: AgentRuntime doesn't have a shutdown method in current version
        // but we can clear references

        this.fathomRuntime = null;
        this.abyssRuntime = null;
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
export const getAbyssRuntime = () => ElizaRuntimeManager.getAbyss();
export const processDualPerspective = (message: string, userId: string, roomId: string, userName?: string, userScreenName?: string) =>
    ElizaRuntimeManager.processDualPerspective(message, userId, roomId, userName, userScreenName);
// Alias for backward compatibility
export const processWithPersona = (message: string, userId: string, roomId: string, userName?: string, userScreenName?: string) =>
    ElizaRuntimeManager.processDualPerspective(message, userId, roomId, userName, userScreenName);
