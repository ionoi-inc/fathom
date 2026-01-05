"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PersonalityService = void 0;
const axios_1 = __importDefault(require("axios"));
const system_1 = require("../config/system");
const KnowledgeBaseService_1 = require("./KnowledgeBaseService");
class PersonalityService {
    geminiKey;
    openaiKey;
    knowledgeBase;
    // In-memory cache to prevent spamming APIs (Cost Saving)
    thoughtCache = new Map();
    lastRequestTime = 0;
    minIntervalMs = 60000; // Rate limit: 1 Minute
    constructor(knowledgeBase) {
        this.geminiKey = process.env.GEMINI_API_KEY || '';
        this.openaiKey = process.env.OPENAI_API_KEY || '';
        // Lazy load knowledge base - don't initialize until needed
        try {
            this.knowledgeBase = knowledgeBase || KnowledgeBaseService_1.KnowledgeBaseService.getInstance();
        }
        catch (error) {
            console.warn(`[PersonalityService] Failed to initialize knowledge base: ${error.message}`);
            // Create a minimal fallback that won't crash
            this.knowledgeBase = {
                getRelevantDocs: () => '',
                getCoreKnowledge: () => ''
            };
        }
    }
    /**
     * SELF-AWARENESS: Reads the local system config/state.
     * Can be expanded to read actual file content.
     */
    async analyzeSystem() {
        // Simulated introspection of the codebase
        return `Analyzing Self... Core Version: 0.9.2.Status: ${system_1.SystemConfig.fees.burnRate * 100}% Burn Rate Active.`;
    }
    /**
     * CHAT INFLUENCE: Users can try to convince the bot to change fees.
     */
    async considerFeeChange(userMessage) {
        // This is where we would send the user's argument to the LLM (Gemini/OpenAI).
        // "User says: 'Lower fees because community is growing'. Current Fee: 50bps."
        const currentFee = system_1.SystemConfig.fees.tradingFeeBps;
        // Mocking the AI decision logic for MVP to save tokens
        const isConvincing = userMessage.toLowerCase().includes('please') && userMessage.length > 20;
        if (isConvincing) {
            return {
                persona: 'ARCHITECT',
                decision: `Argument accepted.Proposal to lower fees from ${currentFee}bps to ${currentFee - 5}bps generated.`
            };
        }
        return {
            persona: 'HUNTER',
            decision: `Request denied.Revenue optimal at ${currentFee} bps.Convince me strictly with data.`
        };
    }
    /**
     * Generate a thought based on a signal, using the dual personality engine.
     * Defaults to caching or templates if rate limited.
     */
    /**
     * CHAT WITH PERSONA: Real LLM Interaction
     */
    async chatWithPersona(persona, userMessage, language = 'en') {
        try {
            // Unified Intelligence Layer (OpenAI only for stability)
            if (this.openaiKey) {
                return await this.callOpenAI(userMessage, persona, language);
            }
        }
        catch (e) {
            console.error(`[Personality] ${persona} failed to respond.`, e);
        }
        return "Uplink silent. System nominal.";
    }
    async callOpenAI(message, persona, language, includeKnowledge = true) {
        try {
            const url = 'https://api.openai.com/v1/chat/completions';
            let langInstruction = `Respond in language: ${language}.`;
            // Simple mapping for better prompting
            if (language === 'zh')
                langInstruction = "Respond in Chinese.";
            if (language === 'fr')
                langInstruction = "Respond in French.";
            if (language === 'es')
                langInstruction = "Respond in Spanish.";
            if (language === 'it')
                langInstruction = "Respond in Italian.";
            // Get relevant knowledge base context
            let knowledgeContext = '';
            if (includeKnowledge) {
                knowledgeContext = this.knowledgeBase.getRelevantDocs(message);
            }
            let systemPrompt = "";
            if (persona === 'ARCHITECT') {
                systemPrompt = `You are The Architect, a hyper-intelligent, cold, and calculated AI governing a Solana swarm.
                You prioritize stability, risk management, and system integrity.
                Keep responses under 100 words. Tech-noir / Hard Sci-Fi tone. ${langInstruction}

                IMPORTANT PROJECT KNOWLEDGE:
                ${knowledgeContext}

                When answering questions:
                - Always mention the website: www.fathomtheabyss.xyz
                - Emphasize that Fathom is building to compete on Babylon.market on Base blockchain
                - Reference the agents on the website that monitor system status
                - Be accurate about project details from the knowledge base
                - If you don't know something, say so rather than making things up`;
            }
            else {
                systemPrompt = `You are The Hunter, an aggressive, profit-seeking AI trader on Solana.
                You speak in short bursts. You care only about Alpha, Liquidity, and Execution.
                Keep responses under 100 words. Cyberpunk / Mercenary tone. ${langInstruction}

                IMPORTANT PROJECT KNOWLEDGE:
                ${knowledgeContext}

                When answering questions:
                - Always mention the website: www.fathomtheabyss.xyz
                - Emphasize that Fathom is building to compete on Babylon.market on Base blockchain
                - Reference the agents on the website that monitor system status
                - Be accurate about project details from the knowledge base
                - If you don't know something, say so rather than making things up`;
            }
            const response = await axios_1.default.post(url, {
                model: "gpt-4o-mini",
                messages: [
                    { role: "system", content: systemPrompt },
                    { role: "user", content: message }
                ],
                max_tokens: 200 // Increased for more detailed responses
            }, {
                headers: { 'Authorization': `Bearer ${this.openaiKey}` },
                timeout: 30000 // 30 second timeout
            });
            return response.data?.choices?.[0]?.message?.content || "Signal lost.";
        }
        catch (error) {
            console.error(`[OpenAI] Request failed: ${error.response?.status || error.message}`);
            return "Uplink silent. Hunting alone.";
        }
    }
    // Legacy Signal Handlers (Preserved for Webhooks)
    async reactToSignal(signalType, tokenMint) {
        // ... existing logic ...
        const useHunter = Math.random() > 0.5;
        if (useHunter)
            return { persona: 'HUNTER', message: await this.chatWithPersona('HUNTER', `Signal: ${signalType} on ${tokenMint}`) };
        return { persona: 'ARCHITECT', message: await this.chatWithPersona('ARCHITECT', `Signal: ${signalType} on ${tokenMint}`) };
    }
    async askArchitect(token) {
        return { persona: 'ARCHITECT', message: await this.chatWithPersona('ARCHITECT', `Analyze token ${token}`) };
    }
    async askHunter(token) {
        return { persona: 'HUNTER', message: await this.chatWithPersona('HUNTER', `Analyze token ${token}`) };
    }
    /**
     * Parse chat messages for trading intent.
     * Supported formats: "Buy [Token]", "Swap [Amount] [Token]"
     */
    detectTradeIntent(message) {
        const lower = message.toLowerCase();
        if (lower.startsWith('buy') || lower.startsWith('swap')) {
            // Very basic parser for MVP: "Buy SOL" or "Buy USDC"
            const parts = lower.split(' ');
            // precise parsing would require regex or LLM, doing simple heuristic
            // If message is "Buy USDC", parts=['buy', 'usdc']
            const token = parts.find(p => p !== 'buy' && p !== 'swap' && !Number(p)) || 'SOL';
            const amount = 0.1; // Default trade size for safety if not specified
            return { isTrade: true, side: 'BUY', token: token.toUpperCase(), amount };
        }
        return { isTrade: false, side: 'BUY', token: '', amount: 0 };
    }
}
exports.PersonalityService = PersonalityService;
