"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.processDualPerspective = exports.getHunterRuntime = exports.getArchitectRuntime = exports.initializeEliza = exports.ElizaRuntimeManager = void 0;
const eliza_1 = require("@ai16z/eliza");
const adapter_supabase_1 = require("@ai16z/adapter-supabase");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
// Import all custom actions
const generateSignal_1 = require("../actions/generateSignal");
const analyzeSentiment_1 = require("../actions/analyzeSentiment");
const evaluateCopyTrade_1 = require("../actions/evaluateCopyTrade");
const executePaperTrade_1 = require("../actions/executePaperTrade");
dotenv_1.default.config();
/**
 * ElizaOS Runtime Manager
 *
 * Manages initialization and lifecycle of Architect and Hunter agent runtimes.
 * Provides singleton access to both agents throughout the application.
 */
class ElizaRuntimeManager {
    static architectRuntime = null;
    static hunterRuntime = null;
    static isInitialized = false;
    /**
     * Initialize both Architect and Hunter agent runtimes
     */
    static async initialize() {
        if (this.isInitialized) {
            console.log('[ElizaRuntime] Already initialized');
            return;
        }
        console.log('[ElizaRuntime] Initializing Architect and Hunter agents...');
        try {
            // Load character files
            const architectPath = path_1.default.join(process.cwd(), 'characters', 'architect.character.json');
            const hunterPath = path_1.default.join(process.cwd(), 'characters', 'hunter.character.json');
            if (!fs_1.default.existsSync(architectPath)) {
                throw new Error(`Architect character file not found: ${architectPath}`);
            }
            if (!fs_1.default.existsSync(hunterPath)) {
                throw new Error(`Hunter character file not found: ${hunterPath}`);
            }
            const architectCharacter = JSON.parse(fs_1.default.readFileSync(architectPath, 'utf-8'));
            const hunterCharacter = JSON.parse(fs_1.default.readFileSync(hunterPath, 'utf-8'));
            console.log(`[ElizaRuntime] Loaded characters: ${architectCharacter.name}, ${hunterCharacter.name}`);
            // Initialize Supabase adapter
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
            if (!supabaseUrl || !supabaseKey) {
                throw new Error('Supabase credentials not found in environment');
            }
            // Create separate database adapters for each agent (separate memory spaces)
            const architectDb = new adapter_supabase_1.SupabaseDatabaseAdapter(supabaseUrl, supabaseKey);
            const hunterDb = new adapter_supabase_1.SupabaseDatabaseAdapter(supabaseUrl, supabaseKey);
            // Verify OpenAI API key
            const openaiKey = process.env.OPENAI_API_KEY;
            if (!openaiKey) {
                throw new Error('OPENAI_API_KEY not found in environment');
            }
            // Create cache manager for Architect
            const architectCacheManager = new eliza_1.CacheManager(new eliza_1.MemoryCacheAdapter());
            // Create Architect runtime
            console.log('[ElizaRuntime] Creating Architect runtime...');
            this.architectRuntime = new eliza_1.AgentRuntime({
                databaseAdapter: architectDb,
                token: openaiKey,
                serverUrl: 'http://localhost:5101',
                character: architectCharacter,
                modelProvider: eliza_1.ModelProviderName.OPENAI,
                cacheManager: architectCacheManager,
                actions: [
                    generateSignal_1.generateSignalAction,
                    analyzeSentiment_1.analyzeSentimentAction,
                    evaluateCopyTrade_1.evaluateCopyTradeAction,
                    executePaperTrade_1.executePaperTradeAction
                ]
            });
            console.log(`[ElizaRuntime] ✅ Architect runtime created: ${this.architectRuntime.agentId}`);
            // Create cache manager for Hunter
            const hunterCacheManager = new eliza_1.CacheManager(new eliza_1.MemoryCacheAdapter());
            // Create Hunter runtime
            console.log('[ElizaRuntime] Creating Hunter runtime...');
            this.hunterRuntime = new eliza_1.AgentRuntime({
                databaseAdapter: hunterDb,
                token: openaiKey,
                serverUrl: 'http://localhost:5101',
                character: hunterCharacter,
                modelProvider: eliza_1.ModelProviderName.OPENAI,
                cacheManager: hunterCacheManager,
                actions: [
                    generateSignal_1.generateSignalAction,
                    analyzeSentiment_1.analyzeSentimentAction,
                    evaluateCopyTrade_1.evaluateCopyTradeAction,
                    executePaperTrade_1.executePaperTradeAction
                ]
            });
            console.log(`[ElizaRuntime] ✅ Hunter runtime created: ${this.hunterRuntime.agentId}`);
            this.isInitialized = true;
            console.log('[ElizaRuntime] ✅ Both agents initialized successfully');
        }
        catch (error) {
            console.error('[ElizaRuntime] ❌ Initialization failed:', error.message);
            throw error;
        }
    }
    /**
     * Get The Architect runtime
     */
    static getArchitect() {
        if (!this.architectRuntime) {
            throw new Error('ElizaRuntime not initialized. Call initialize() first.');
        }
        return this.architectRuntime;
    }
    /**
     * Get The Hunter runtime
     */
    static getHunter() {
        if (!this.hunterRuntime) {
            throw new Error('ElizaRuntime not initialized. Call initialize() first.');
        }
        return this.hunterRuntime;
    }
    /**
     * Process a message with both agents and return both perspectives
     */
    static async processDualPerspective(message, userId, roomId) {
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
    static getStatus() {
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
    static async shutdown() {
        console.log('[ElizaRuntime] Shutting down agents...');
        // Note: AgentRuntime doesn't have a shutdown method in current version
        // but we can clear references
        this.architectRuntime = null;
        this.hunterRuntime = null;
        this.isInitialized = false;
        console.log('[ElizaRuntime] ✅ Agents shut down');
    }
}
exports.ElizaRuntimeManager = ElizaRuntimeManager;
// Export convenience functions
const initializeEliza = () => ElizaRuntimeManager.initialize();
exports.initializeEliza = initializeEliza;
const getArchitectRuntime = () => ElizaRuntimeManager.getArchitect();
exports.getArchitectRuntime = getArchitectRuntime;
const getHunterRuntime = () => ElizaRuntimeManager.getHunter();
exports.getHunterRuntime = getHunterRuntime;
const processDualPerspective = (message, userId, roomId) => ElizaRuntimeManager.processDualPerspective(message, userId, roomId);
exports.processDualPerspective = processDualPerspective;
