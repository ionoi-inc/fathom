import { AgentRuntime, ModelProviderName, CacheManager, MemoryCacheAdapter } from '@ai16z/eliza';
import { SupabaseDatabaseAdapter } from '@ai16z/adapter-supabase';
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
    private static architectRuntime: AgentRuntime | null = null;
    private static hunterRuntime: AgentRuntime | null = null;
    private static isInitialized: boolean = false;

    /**
     * Initialize both Architect and Hunter agent runtimes
     */
    static async initialize(): Promise<void> {
        if (this.isInitialized) {
            console.log('[ElizaRuntime] Already initialized');
            return;
        }

        console.log('[ElizaRuntime] Initializing Architect and Hunter agents...');

        try {
            // Load character files
            const architectPath = path.join(process.cwd(), 'characters', 'architect.character.json');
            const hunterPath = path.join(process.cwd(), 'characters', 'hunter.character.json');

            if (!fs.existsSync(architectPath)) {
                throw new Error(`Architect character file not found: ${architectPath}`);
            }
            if (!fs.existsSync(hunterPath)) {
                throw new Error(`Hunter character file not found: ${hunterPath}`);
            }

            const architectCharacter = JSON.parse(fs.readFileSync(architectPath, 'utf-8'));
            const hunterCharacter = JSON.parse(fs.readFileSync(hunterPath, 'utf-8'));

            console.log(`[ElizaRuntime] Loaded characters: ${architectCharacter.name}, ${hunterCharacter.name}`);

            // Initialize Supabase adapter
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

            if (!supabaseUrl || !supabaseKey) {
                throw new Error('Supabase credentials not found in environment');
            }

            // Create separate database adapters for each agent (separate memory spaces)
            const architectDb = new SupabaseDatabaseAdapter(supabaseUrl, supabaseKey);
            const hunterDb = new SupabaseDatabaseAdapter(supabaseUrl, supabaseKey);

            // Verify OpenAI API key
            const openaiKey = process.env.OPENAI_API_KEY;
            if (!openaiKey) {
                throw new Error('OPENAI_API_KEY not found in environment');
            }

            // Create cache manager for Architect
            const architectCacheManager = new CacheManager(new MemoryCacheAdapter());

            // Create Architect runtime
            console.log('[ElizaRuntime] Creating Architect runtime...');
            this.architectRuntime = new AgentRuntime({
                databaseAdapter: architectDb,
                token: openaiKey,
                serverUrl: 'http://localhost:5101',
                character: architectCharacter,
                modelProvider: ModelProviderName.OPENAI,
                cacheManager: architectCacheManager,
                actions: [
                    generateSignalAction,
                    analyzeSentimentAction,
                    evaluateCopyTradeAction,
                    executePaperTradeAction
                ]
            });

            console.log(`[ElizaRuntime] ✅ Architect runtime created: ${this.architectRuntime.agentId}`);

            // Create cache manager for Hunter
            const hunterCacheManager = new CacheManager(new MemoryCacheAdapter());

            // Create Hunter runtime
            console.log('[ElizaRuntime] Creating Hunter runtime...');
            this.hunterRuntime = new AgentRuntime({
                databaseAdapter: hunterDb,
                token: openaiKey,
                serverUrl: 'http://localhost:5101',
                character: hunterCharacter,
                modelProvider: ModelProviderName.OPENAI,
                cacheManager: hunterCacheManager,
                actions: [
                    generateSignalAction,
                    analyzeSentimentAction,
                    evaluateCopyTradeAction,
                    executePaperTradeAction
                ]
            });

            console.log(`[ElizaRuntime] ✅ Hunter runtime created: ${this.hunterRuntime.agentId}`);

            this.isInitialized = true;
            console.log('[ElizaRuntime] ✅ Both agents initialized successfully');

        } catch (error: any) {
            console.error('[ElizaRuntime] ❌ Initialization failed:', error.message);
            throw error;
        }
    }

    /**
     * Get The Architect runtime
     */
    static getArchitect(): AgentRuntime {
        if (!this.architectRuntime) {
            throw new Error('ElizaRuntime not initialized. Call initialize() first.');
        }
        return this.architectRuntime;
    }

    /**
     * Get The Hunter runtime
     */
    static getHunter(): AgentRuntime {
        if (!this.hunterRuntime) {
            throw new Error('ElizaRuntime not initialized. Call initialize() first.');
        }
        return this.hunterRuntime;
    }

    /**
     * Process a message with both agents and return both perspectives
     */
    static async processDualPerspective(
        message: string,
        userId: string,
        roomId: string
    ): Promise<{
        architect: any;
        hunter: any;
    }> {
        if (!this.isInitialized) {
            throw new Error('ElizaRuntime not initialized');
        }

        console.log('[ElizaRuntime] Processing message with both agents...');

        // TODO: Fix AgentRuntime API - processMessages doesn't exist
        // Need to check correct method name in @ai16z/eliza package
        // Temporarily returning empty responses to prevent TypeScript error
        console.warn('[ElizaRuntime] processMessages API not available - method needs to be updated');

        const architectResponse = null; // await this.architectRuntime!.processMessages([...]);
        const hunterResponse = null; // await this.hunterRuntime!.processMessages([...]);

        return {
            architect: architectResponse,
            hunter: hunterResponse
        };
    }

    /**
     * Get runtime status
     */
    static getStatus(): {
        initialized: boolean;
        architect: { agentId: string | null };
        hunter: { agentId: string | null };
    } {
        return {
            initialized: this.isInitialized,
            architect: {
                agentId: this.architectRuntime?.agentId || null
            },
            hunter: {
                agentId: this.hunterRuntime?.agentId || null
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

        this.architectRuntime = null;
        this.hunterRuntime = null;
        this.isInitialized = false;

        console.log('[ElizaRuntime] ✅ Agents shut down');
    }
}

// Export convenience functions
export const initializeEliza = () => ElizaRuntimeManager.initialize();
export const getArchitectRuntime = () => ElizaRuntimeManager.getArchitect();
export const getHunterRuntime = () => ElizaRuntimeManager.getHunter();
export const processDualPerspective = (message: string, userId: string, roomId: string) =>
    ElizaRuntimeManager.processDualPerspective(message, userId, roomId);
