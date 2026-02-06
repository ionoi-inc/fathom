"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ElizaFarcasterService = void 0;
exports.getArchitectFarcasterService = getArchitectFarcasterService;
exports.getHunterFarcasterService = getHunterFarcasterService;
const core_1 = require("@elizaos/core");
const adapter_supabase_1 = require("@ai16z/adapter-supabase");
const client_farcaster_1 = require("@ai16z/client-farcaster");
const nodejs_sdk_1 = require("@neynar/nodejs-sdk");
const generateSignal_1 = require("../actions/generateSignal");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
// Load .env with explicit path (same pattern as other services)
dotenv_1.default.config({ path: path_1.default.join(__dirname, '../../.env') });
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
class ElizaFarcasterService {
    runtime = null;
    client = null;
    characterName = 'architect';
    isRunning = false;
    constructor(characterName = 'architect') {
        this.characterName = characterName;
    }
    /**
     * Initialize the Eliza agent runtime with Farcaster client
     */
    async initialize() {
        console.log(`[ElizaFarcaster] Initializing ${this.characterName} agent...`);
        // Load character file
        const characterPath = path_1.default.join(process.cwd(), 'characters', `${this.characterName}.character.json`);
        if (!fs_1.default.existsSync(characterPath)) {
            throw new Error(`Character file not found: ${characterPath}`);
        }
        const character = JSON.parse(fs_1.default.readFileSync(characterPath, 'utf-8'));
        console.log(`[ElizaFarcaster] Loaded character: ${character.name}`);
        // Initialize Supabase adapter
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
        if (!supabaseUrl || !supabaseKey) {
            throw new Error('Supabase credentials not found');
        }
        const databaseAdapter = new adapter_supabase_1.SupabaseDatabaseAdapter(supabaseUrl, supabaseKey);
        // Initialize Neynar client
        const neynarApiKey = process.env.NEYNAR_API_KEY;
        if (!neynarApiKey) {
            throw new Error('NEYNAR_API_KEY not found');
        }
        const signerUuid = process.env.NEYNAR_SIGNER_UUID;
        if (!signerUuid) {
            throw new Error('NEYNAR_SIGNER_UUID not found - required for posting');
        }
        // Create cache manager
        const cacheManager = new core_1.CacheManager(new core_1.MemoryCacheAdapter());
        // Create AgentRuntime with custom actions
        this.runtime = new core_1.AgentRuntime({
            databaseAdapter,
            token: process.env.OPENAI_API_KEY || '',
            serverUrl: 'http://localhost:5101',
            character,
            modelProvider: core_1.ModelProviderName.OPENAI,
            cacheManager,
            actions: [generateSignal_1.generateSignalAction] // Include our custom signal generation action
        });
        console.log(`[ElizaFarcaster] Runtime created for agent: ${this.runtime.agentId}`);
        // Create Farcaster client (will use manually for posting)
        // Note: FarcasterAgentClient handles its own client initialization
        // Note: FarcasterAgentClient will be initialized but we'll use manual control
        // for initial testing rather than autonomous mode
        this.client = new client_farcaster_1.FarcasterAgentClient(this.runtime);
        console.log(`[ElizaFarcaster] ✅ ${character.name} initialized successfully`);
    }
    /**
     * Start autonomous Farcaster behavior
     *
     * WARNING: This will make the agent post autonomously based on its character.
     * Use with caution in production.
     */
    async start() {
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
    async stop() {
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
    async generateAndPostCast(context) {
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
            const config = new nodejs_sdk_1.Configuration({ apiKey: neynarApiKey });
            const neynarClient = new nodejs_sdk_1.NeynarAPIClient(config);
            const response = await neynarClient.publishCast({
                signerUuid: signerUuid,
                text: castText
            });
            if (response?.cast?.hash) {
                console.log(`[ElizaFarcaster] Cast posted successfully: ${response.cast.hash}`);
                return response.cast.hash;
            }
            throw new Error('No hash returned from cast publication');
        }
        catch (error) {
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
    async generateCastFromCharacter(context) {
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
    getStatus() {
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
    async getMemory(limit = 10) {
        if (!this.runtime) {
            return [];
        }
        try {
            // Fetch recent memories from database
            // Generate a stable UUID for farcaster-timeline room
            // Using a deterministic UUID based on the string 'farcaster-timeline'
            const farcasterRoomId = '00000000-0000-0000-0000-000000000001';
            const memories = await this.runtime.messageManager.getMemories({
                roomId: farcasterRoomId, // Farcaster timeline as "room" (deterministic UUID)
                count: limit
            });
            return memories;
        }
        catch (error) {
            console.error(`[ElizaFarcaster] Failed to fetch memory:`, error.message);
            return [];
        }
    }
}
exports.ElizaFarcasterService = ElizaFarcasterService;
/**
 * Singleton instances for each character
 */
let architectFarcasterService = null;
let hunterFarcasterService = null;
/**
 * Get or create The Architect Farcaster service
 */
function getArchitectFarcasterService() {
    if (!architectFarcasterService) {
        architectFarcasterService = new ElizaFarcasterService('architect');
    }
    return architectFarcasterService;
}
/**
 * Get or create The Hunter Farcaster service
 */
function getHunterFarcasterService() {
    if (!hunterFarcasterService) {
        hunterFarcasterService = new ElizaFarcasterService('hunter');
    }
    return hunterFarcasterService;
}
