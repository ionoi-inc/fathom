"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getOrCreateAccount = exports.getOrCreateRoom = exports.processWithPersona = exports.processDualPerspective = exports.getAbyssRuntime = exports.getFathomRuntime = exports.initializeEliza = exports.ElizaRuntimeManager = void 0;
const adapter_supabase_1 = require("@ai16z/adapter-supabase");
// Using @elizaos/core built from research/eliza/packages/core
const core_1 = require("@elizaos/core");
const dotenv_1 = __importDefault(require("dotenv"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const uuid_1 = require("uuid");
// Import all custom actions
const analyzeSentiment_1 = require("../actions/analyzeSentiment");
const askFathom_1 = require("../actions/askFathom");
const evaluateCopyTrade_1 = require("../actions/evaluateCopyTrade");
const executePaperTrade_1 = require("../actions/executePaperTrade");
const generateSignal_1 = require("../actions/generateSignal");
const readFile_1 = require("../actions/readFile");
const searchCodebase_1 = require("../actions/searchCodebase");
const writeFile_1 = require("../actions/writeFile");
// Load .env with explicit path (same pattern as other services)
dotenv_1.default.config({ path: path_1.default.join(__dirname, '../../.env') });
/**
 * Parse boolean from text string (helper function)
 * Matches ElizaOS parseBooleanFromText behavior
 */
function parseBooleanFromText(value) {
    if (!value)
        return false;
    if (typeof value === 'boolean')
        return value;
    const normalized = value.trim().toUpperCase();
    const affirmative = ['YES', 'Y', 'TRUE', 'T', '1', 'ON', 'ENABLE'];
    return affirmative.includes(normalized);
}
/**
 * ElizaOS Runtime Manager
 *
 * Manages initialization and lifecycle of Fathom and Abyss agent runtimes.
 * Provides singleton access to both agents throughout the application.
 */
class ElizaRuntimeManager {
    static fathomRuntime = null;
    static abyssRuntime = null;
    static isInitialized = false;
    /**
     * Initialize both Fathom and Abyss agent runtimes
     */
    static async initialize() {
        if (this.isInitialized) {
            console.log('[ElizaRuntime] Already initialized');
            return;
        }
        // Initializing Fathom and Abyss agents
        try {
            // Load character files - check multiple possible locations
            const possiblePaths = [
                path_1.default.join(process.cwd(), 'characters'),
                path_1.default.join(__dirname, '..', '..', 'characters'),
                path_1.default.join(__dirname, '..', 'characters'),
            ];
            let charactersDir = null;
            for (const possiblePath of possiblePaths) {
                if (fs_1.default.existsSync(possiblePath)) {
                    charactersDir = possiblePath;
                    break;
                }
            }
            if (!charactersDir) {
                throw new Error(`Characters directory not found. Checked: ${possiblePaths.join(', ')}. Current working directory: ${process.cwd()}`);
            }
            const fathomPath = path_1.default.join(charactersDir, 'fathom.character.json');
            const abyssPath = path_1.default.join(charactersDir, 'abyss.character.json');
            if (!fs_1.default.existsSync(fathomPath)) {
                throw new Error(`Fathom character file not found: ${fathomPath}`);
            }
            if (!fs_1.default.existsSync(abyssPath)) {
                throw new Error(`Abyss character file not found: ${abyssPath}`);
            }
            const fathomCharacter = JSON.parse(fs_1.default.readFileSync(fathomPath, 'utf-8'));
            const abyssCharacter = JSON.parse(fs_1.default.readFileSync(abyssPath, 'utf-8'));
            // Initialize Supabase adapter
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
            if (!supabaseUrl || !supabaseKey) {
                throw new Error('Supabase credentials not found in environment');
            }
            // Create separate database adapters for each agent (separate memory spaces)
            const fathomDb = new adapter_supabase_1.SupabaseDatabaseAdapter(supabaseUrl, supabaseKey);
            const abyssDb = new adapter_supabase_1.SupabaseDatabaseAdapter(supabaseUrl, supabaseKey);
            // Verify OpenAI API key
            const openaiKey = process.env.OPENAI_API_KEY;
            if (!openaiKey) {
                throw new Error('OPENAI_API_KEY not found in environment');
            }
            // Create cache manager for Fathom
            const fathomCacheManager = new core_1.CacheManager(new core_1.MemoryCacheAdapter());
            // Create Fathom runtime
            this.fathomRuntime = new core_1.AgentRuntime({
                databaseAdapter: fathomDb,
                token: openaiKey,
                serverUrl: 'http://localhost:5101',
                character: fathomCharacter,
                modelProvider: core_1.ModelProviderName.OPENAI,
                cacheManager: fathomCacheManager,
                actions: [
                    generateSignal_1.generateSignalAction,
                    analyzeSentiment_1.analyzeSentimentAction,
                    evaluateCopyTrade_1.evaluateCopyTradeAction,
                    executePaperTrade_1.executePaperTradeAction,
                    readFile_1.readFileAction,
                    writeFile_1.writeFileAction,
                    searchCodebase_1.searchCodebaseAction
                ]
            });
            // DefaultMessageService is initialized automatically by AgentRuntime.initialize()
            // FATHOM uses single-shot by default (multi-step can be enabled via options in processMessage)
            // Create cache manager for Abyss
            const abyssCacheManager = new core_1.CacheManager(new core_1.MemoryCacheAdapter());
            // Create Abyss runtime
            this.abyssRuntime = new core_1.AgentRuntime({
                databaseAdapter: abyssDb,
                token: openaiKey,
                serverUrl: 'http://localhost:5101',
                character: abyssCharacter,
                modelProvider: core_1.ModelProviderName.OPENAI,
                cacheManager: abyssCacheManager,
                actions: [
                    generateSignal_1.generateSignalAction,
                    analyzeSentiment_1.analyzeSentimentAction,
                    evaluateCopyTrade_1.evaluateCopyTradeAction,
                    executePaperTrade_1.executePaperTradeAction,
                    readFile_1.readFileAction,
                    writeFile_1.writeFileAction,
                    searchCodebase_1.searchCodebaseAction,
                    askFathom_1.askFathomAction // Allow ABYSS to delegate to FATHOM
                ]
            });
            // DefaultMessageService is initialized automatically by AgentRuntime.initialize()
            // ABYSS uses multi-step by default (coding tasks need it)
            // Note: We don't need to register models manually - messageService.handleMessage()
            // uses the modelProvider and token from the runtime configuration
            // Initialize both runtimes (this sets up messageService at line 442 in runtime.initialize())
            // Diagnostic logging to understand why messageService might not be set
            try {
                console.log('[ElizaRuntime] Starting FATHOM runtime initialization...');
                console.log('[ElizaRuntime] FATHOM runtime state before initialize():', {
                    hasAdapter: !!this.fathomRuntime.databaseAdapter,
                    adapterReady: this.fathomRuntime.databaseAdapter ? await this.fathomRuntime.databaseAdapter.isReady?.() : 'N/A',
                    hasMessageService: !!this.fathomRuntime.messageService,
                    messageServiceType: this.fathomRuntime.messageService?.constructor?.name || 'null'
                });
                await this.fathomRuntime.initialize();
                console.log('[ElizaRuntime] ✅ FATHOM runtime initialize() completed');
                // Comprehensive check for messageService
                const fathomMessageService = this.fathomRuntime.messageService;
                const fathomMessageServiceAlt = this.fathomRuntime._messageService;
                const fathomMessageServiceGetter = this.fathomRuntime.getMessageService?.();
                console.log('[ElizaRuntime] FATHOM messageService check:', {
                    messageService: !!fathomMessageService,
                    messageServiceType: fathomMessageService?.constructor?.name || 'null',
                    _messageService: !!fathomMessageServiceAlt,
                    getMessageService: !!fathomMessageServiceGetter,
                    runtimeKeys: Object.keys(this.fathomRuntime).slice(0, 20),
                    hasMessageServiceProperty: 'messageService' in this.fathomRuntime
                });
                // Verify messageService was set during initialize()
                // This should work once we switch to @elizaos/core (built from source)
                if (!fathomMessageService) {
                    throw new Error('FATHOM messageService is null after initialize() - @ai16z/eliza@0.1.6 is broken. Need to build @elizaos/core from source.');
                }
                console.log('[ElizaRuntime] ✅ FATHOM messageService verified (set during initialize())');
            }
            catch (initError) {
                console.error(`[ElizaRuntime] ❌ FATHOM initialization failed: ${initError.message}`);
                console.error(`[ElizaRuntime] ❌ FATHOM initialization stack:`, initError.stack);
                // Re-throw - we need proper initialization, no workarounds
                throw initError;
            }
            try {
                console.log('[ElizaRuntime] Starting ABYSS runtime initialization...');
                const abyssAdapter = this.abyssRuntime.databaseAdapter;
                console.log('[ElizaRuntime] ABYSS runtime state before initialize():', {
                    hasAdapter: !!abyssAdapter,
                    adapterType: abyssAdapter?.constructor?.name || 'null',
                    hasMessageService: !!this.abyssRuntime.messageService,
                    messageServiceType: this.abyssRuntime.messageService?.constructor?.name || 'null'
                });
                await this.abyssRuntime.initialize();
                console.log('[ElizaRuntime] ✅ ABYSS runtime initialize() completed');
                // Comprehensive check for messageService
                const abyssMessageService = this.abyssRuntime.messageService;
                const abyssMessageServiceAlt = this.abyssRuntime._messageService;
                const abyssMessageServiceGetter = this.abyssRuntime.getMessageService?.();
                console.log('[ElizaRuntime] ABYSS messageService check:', {
                    messageService: !!abyssMessageService,
                    messageServiceType: abyssMessageService?.constructor?.name || 'null',
                    _messageService: !!abyssMessageServiceAlt,
                    getMessageService: !!abyssMessageServiceGetter,
                    runtimeKeys: Object.keys(this.abyssRuntime).slice(0, 20),
                    hasMessageServiceProperty: 'messageService' in this.abyssRuntime
                });
                // Verify messageService was set during initialize()
                // This should work once we switch to @elizaos/core (built from source)
                if (!abyssMessageService) {
                    throw new Error('ABYSS messageService is null after initialize() - @ai16z/eliza@0.1.6 is broken. Need to build @elizaos/core from source.');
                }
                console.log('[ElizaRuntime] ✅ ABYSS messageService verified (set during initialize())');
            }
            catch (initError) {
                console.error(`[ElizaRuntime] ❌ ABYSS initialization failed: ${initError.message}`);
                console.error(`[ElizaRuntime] ❌ ABYSS initialization stack:`, initError.stack);
                // Re-throw - we need proper initialization, no workarounds
                throw initError;
            }
            this.isInitialized = true;
            console.log('[ElizaRuntime] ✅ Initialization complete - isInitialized = true');
        }
        catch (error) {
            console.error('[ElizaRuntime] ❌ Initialization failed:', error.message);
            console.error('[ElizaRuntime] ❌ Initialization stack:', error.stack);
            // Report error to health service
            const { HealthService } = await Promise.resolve().then(() => __importStar(require('./HealthService')));
            HealthService.getInstance().reportError('ElizaRuntime', `Initialization failed: ${error.message}`);
            throw error;
        }
    }
    // Note: registerOpenAIModels removed - messageService.handleMessage() uses the runtime's
    // modelProvider and token configuration automatically. No manual model registration needed.
    /**
     * Get The Fathom runtime
     */
    static getFathom() {
        if (!this.fathomRuntime) {
            throw new Error('ElizaRuntime not initialized. Call initialize() first.');
        }
        return this.fathomRuntime;
    }
    /**
     * Get The Abyss runtime
     */
    static getAbyss() {
        if (!this.abyssRuntime) {
            throw new Error('ElizaRuntime not initialized. Call initialize() first.');
        }
        return this.abyssRuntime;
    }
    /**
     * Get or create a room in the database
     */
    static async getOrCreateRoom(roomId, source, channelId, agentId) {
        if (!this.isInitialized) {
            throw new Error('ElizaRuntime not initialized');
        }
        // Use the first available runtime's database adapter
        const db = (this.fathomRuntime || this.abyssRuntime).databaseAdapter;
        try {
            // Just try to create the room - the RPC function handles conflicts with ON CONFLICT DO NOTHING
            const createdId = await db.createRoom(roomId);
            return createdId || roomId;
        }
        catch (error) {
            // REPORT ERROR TO HEALTH SERVICE
            const { HealthService } = await Promise.resolve().then(() => __importStar(require('./HealthService')));
            HealthService.getInstance().reportError('ElizaRuntime', `Room creation failed: ${error.message}`);
            console.error('[ElizaRuntime] Room creation error:', error.message);
            console.error('[ElizaRuntime] Room creation stack:', error.stack);
            // If creation failed, check if room exists by trying to get it
            // If getRoom throws (room doesn't exist), try direct insert as fallback
            try {
                const existing = await db.getRoom(roomId);
                if (existing) {
                    return roomId;
                }
            }
            catch (getError) {
                // Room doesn't exist, try direct insert as final fallback
                const dbAny = db;
                try {
                    const { error: insertError } = await dbAny.supabase
                        .from('rooms')
                        .insert({ id: roomId })
                        .select('id')
                        .maybeSingle();
                    if (!insertError) {
                        return roomId;
                    }
                    // If insert failed but it's a duplicate, room exists
                    if (insertError.code === '23505' || insertError.message.includes('duplicate')) {
                        return roomId;
                    }
                }
                catch (insertException) {
                    console.error('[ElizaRuntime] Failed to create room via direct insert:', insertException);
                    const errorMessage = insertException instanceof Error ? insertException.message : String(insertException);
                    HealthService.getInstance().reportError('ElizaRuntime', `Direct room insert also failed: ${errorMessage}`);
                }
            }
            // If all else fails, log and return the ID anyway (room might exist)
            console.warn('[ElizaRuntime] Room creation failed, assuming room exists:', roomId, error.message);
            return roomId;
        }
    }
    /**
     * Get or create an account in the database
     */
    static async getOrCreateAccount(userId, username, name, source) {
        if (!this.isInitialized) {
            throw new Error('ElizaRuntime not initialized');
        }
        try {
            // Use the first available runtime's database adapter
            const db = (this.fathomRuntime || this.abyssRuntime).databaseAdapter;
            // Check if account exists
            const existing = await db.getAccountById(userId);
            if (existing) {
                return userId;
            }
            // Create new account
            await db.createAccount({
                id: userId,
                name: name || username || 'Unknown User',
                username: username || '',
                details: {
                    source,
                    createdAt: Date.now()
                }
            });
            return userId;
        }
        catch (error) {
            // REPORT ERROR TO HEALTH SERVICE
            const { HealthService } = await Promise.resolve().then(() => __importStar(require('./HealthService')));
            HealthService.getInstance().reportError('ElizaRuntime', `Account creation failed: ${error.message}`);
            console.error('[ElizaRuntime] Account creation error:', error.message);
            // FORCE SUCCESS: Same logic as getOrCreateRoom.
            // If the account query fails (e.g. duplicate rows), assume user exists.
            console.warn('[ElizaRuntime] checking/creating account encountered error (ignoring):', error.message);
            return userId;
        }
    }
    /**
     * Process a message with a specific agent and return response
     */
    static async processMessage(runtime, message, userId, roomId, userName, userScreenName) {
        try {
            // Ensure user and room exist using helper methods (handles errors gracefully)
            try {
                await this.getOrCreateAccount(userId, userName || null, userScreenName || userName || null, 'api');
                await this.getOrCreateRoom(roomId, 'api');
                // Ensure participant is in room - Handle FK errors and duplicate key errors gracefully
                const db = runtime.databaseAdapter;
                try {
                    await db.addParticipant(userId, roomId);
                }
                catch (participantError) {
                    // Handle duplicate key (participant already exists) - this is OK, just continue
                    if (participantError.message?.includes('duplicate key') ||
                        participantError.message?.includes('participants_pkey') ||
                        participantError.code === '23505') {
                        // Participant already exists - this is fine, continue
                        console.debug('[ElizaRuntime] Participant already exists, continuing...');
                    }
                    else {
                        // Other errors (like room missing) - log but continue
                        console.warn('[ElizaRuntime] Failed to add participant, proceeding with chat:', participantError.message);
                        const { HealthService } = await Promise.resolve().then(() => __importStar(require('./HealthService')));
                        HealthService.getInstance().reportError('ElizaRuntime', `Failed to add participant: ${participantError.message}`);
                    }
                    // Do not rethrow - allow chat generation to continue
                }
            }
            catch (error) {
                // Report to health service - room/account creation might have race conditions
                const { HealthService } = await Promise.resolve().then(() => __importStar(require('./HealthService')));
                HealthService.getInstance().reportError('ElizaRuntime', `Warning ensuring user/room: ${error.message}`);
                console.warn('[ElizaRuntime] Warning ensuring user/room:', error.message);
            }
            // Create memory for the user message
            const userMemory = {
                id: (0, uuid_1.v4)(),
                userId: userId,
                agentId: runtime.agentId,
                roomId: roomId,
                content: {
                    text: message,
                    source: 'api'
                },
                createdAt: Date.now()
            };
            // Save user message to memory
            await runtime.messageManager.createMemory(userMemory, false);
            // Use the FULL ElizaOS messageService.handleMessage() for proper multi-step reasoning and actions
            // This is "the good eliza" - it handles:
            // - Multi-step reasoning (iterative decision making)
            // - Action execution (reads files, searches code, etc.)
            // - Proper state management
            // - Streaming responses
            let messageService = runtime.messageService;
            // messageService should exist after initialize() - if not, the package is broken
            if (!messageService) {
                throw new Error('messageService is null - @ai16z/eliza@0.1.6 is broken. Need to build @elizaos/core from source and switch packages.');
            }
            // Use handleMessage with multi-step enabled for ABYSS (coding tasks need it)
            // FATHOM can use single-shot for faster responses
            const useMultiStep = runtime === this.abyssRuntime;
            const maxIterations = useMultiStep ? 6 : 1;
            const result = await messageService.handleMessage(runtime, userMemory, undefined, // callback (optional)
            {
                useMultiStep,
                maxMultiStepIterations: maxIterations
            });
            // Extract text from MessageProcessingResult
            // MessageProcessingResult structure:
            // - responseContent: Content | null (the main response)
            // - responseMessages: Memory[] (array of response messages)
            // - didRespond: boolean
            // - state: State
            // - mode: 'simple' | 'actions' | 'none'
            // Try responseContent first (main response)
            if (result.responseContent) {
                if (typeof result.responseContent === 'string') {
                    return result.responseContent;
                }
                else if (result.responseContent.text) {
                    return result.responseContent.text;
                }
                else if (Array.isArray(result.responseContent)) {
                    const textParts = result.responseContent.map((c) => {
                        if (typeof c === 'string')
                            return c;
                        return c?.text || '';
                    });
                    return textParts.filter(Boolean).join(' ').trim() || 'Response generated.';
                }
            }
            // Try responseMessages (array of Memory objects)
            if (result.responseMessages && Array.isArray(result.responseMessages) && result.responseMessages.length > 0) {
                const textParts = result.responseMessages.map((msg) => {
                    if (msg.content) {
                        if (typeof msg.content === 'string')
                            return msg.content;
                        if (msg.content.text)
                            return msg.content.text;
                    }
                    return '';
                });
                const combined = textParts.filter(Boolean).join(' ').trim();
                if (combined)
                    return combined;
            }
            // Fallback
            return 'Response generated.';
        }
        catch (error) {
            console.error('[ElizaRuntime] Error processing message:', error.message);
            console.error('[ElizaRuntime] Error stack:', error.stack);
            // Report error to health service
            const { HealthService } = await Promise.resolve().then(() => __importStar(require('./HealthService')));
            HealthService.getInstance().reportError('ElizaRuntime', `Message processing failed: ${error.message}`);
            throw error;
        }
    }
    /**
     * Process a message with both agents and return both perspectives
     */
    static async processDualPerspective(message, userId, roomId, userName) {
        if (!this.isInitialized) {
            throw new Error('ElizaRuntime not initialized');
        }
        try {
            // Process with both agents in parallel
            const [fathomResponse, abyssResponse] = await Promise.all([
                this.processMessage(this.fathomRuntime, message, userId, roomId, userName, userName),
                this.processMessage(this.abyssRuntime, message, userId, roomId, userName, userName)
            ]);
            return {
                fathom: fathomResponse,
                abyss: abyssResponse
            };
        }
        catch (error) {
            console.error('[ElizaRuntime] Error in dual perspective:', error.message);
            // Report error to health service
            const { HealthService } = await Promise.resolve().then(() => __importStar(require('./HealthService')));
            HealthService.getInstance().reportError('ElizaRuntime', `Dual perspective failed: ${error.message}`);
            // Return fallback responses
            return {
                fathom: 'Fathom: System processing...',
                abyss: 'Abyss: Analyzing...'
            };
        }
    }
    /**
     * Process a message with a specific persona
     */
    static async processWithPersona(persona, message, userId, roomId, userName) {
        if (!this.isInitialized) {
            throw new Error('ElizaRuntime not initialized');
        }
        const runtime = persona === 'FATHOM' ? this.fathomRuntime : this.abyssRuntime;
        return this.processMessage(runtime, message, userId, roomId, userName, userName);
    }
    /**
     * Get The Architect runtime (maps to Fathom)
     */
    static getArchitect() {
        return this.getFathom();
    }
    /**
     * Get The Hunter runtime (maps to Abyss)
     */
    static getHunter() {
        return this.getAbyss();
    }
    /**
     * Check if ElizaOS runtime is fully initialized
     */
    static isReady() {
        return this.isInitialized && !!this.fathomRuntime && !!this.abyssRuntime;
    }
    /**
     * Get runtime status
     */
    static getStatus() {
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
    static async shutdown() {
        console.log('[ElizaRuntime] Shutting down agents...');
        // Note: AgentRuntime doesn't have a shutdown method in current version
        // but we can clear references
        this.fathomRuntime = null;
        this.abyssRuntime = null;
        this.isInitialized = false;
        console.log('[ElizaRuntime] ✅ Agents shut down');
    }
}
exports.ElizaRuntimeManager = ElizaRuntimeManager;
// Export convenience functions
const initializeEliza = () => ElizaRuntimeManager.initialize();
exports.initializeEliza = initializeEliza;
const getFathomRuntime = () => ElizaRuntimeManager.getFathom();
exports.getFathomRuntime = getFathomRuntime;
const getAbyssRuntime = () => ElizaRuntimeManager.getAbyss();
exports.getAbyssRuntime = getAbyssRuntime;
const processDualPerspective = (message, userId, roomId, userName) => ElizaRuntimeManager.processDualPerspective(message, userId, roomId, userName);
exports.processDualPerspective = processDualPerspective;
const processWithPersona = (persona, message, userId, roomId, userName) => ElizaRuntimeManager.processWithPersona(persona, message, userId, roomId, userName);
exports.processWithPersona = processWithPersona;
const getOrCreateRoom = (roomId, source, channelId, agentId) => ElizaRuntimeManager.getOrCreateRoom(roomId, source, channelId, agentId);
exports.getOrCreateRoom = getOrCreateRoom;
const getOrCreateAccount = (userId, username, name, source) => ElizaRuntimeManager.getOrCreateAccount(userId, username, name, source);
exports.getOrCreateAccount = getOrCreateAccount;
