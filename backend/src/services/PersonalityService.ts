import axios from 'axios';
import { SystemConfig } from '../config/system';
import { KnowledgeBaseService } from './KnowledgeBaseService';

type Persona = 'ARCHITECT' | 'HUNTER';

export class PersonalityService {
    private geminiKey: string;
    private openaiKey: string;
    private knowledgeBase: KnowledgeBaseService;

    // In-memory cache to prevent spamming APIs (Cost Saving)
    private thoughtCache: Map<string, string> = new Map();
    private lastRequestTime: number = 0;
    private minIntervalMs: number = 60000; // Rate limit: 1 Minute

    constructor(knowledgeBase?: KnowledgeBaseService) {
        this.geminiKey = process.env.GEMINI_API_KEY || '';
        this.openaiKey = process.env.OPENAI_API_KEY || '';
        // Lazy load knowledge base - don't initialize until needed
        try {
            this.knowledgeBase = knowledgeBase || KnowledgeBaseService.getInstance();
        } catch (error: any) {
            console.warn(`[PersonalityService] Failed to initialize knowledge base: ${error.message}`);
            // Create a minimal fallback that won't crash
            this.knowledgeBase = {
                getRelevantDocs: () => '',
                getCoreKnowledge: () => ''
            } as any;
        }
    }

    /**
     * SELF-AWARENESS: Reads the local system config/state.
     * Can be expanded to read actual file content.
     */
    async analyzeSystem(): Promise<string> {
        // Simulated introspection of the codebase
        return `Analyzing Self... Core Version: 0.9.2.Status: ${SystemConfig.fees.burnRate * 100}% Burn Rate Active.`;
    }

    /**
     * CHAT INFLUENCE: Users can try to convince the bot to change fees.
     */
    async considerFeeChange(userMessage: string): Promise<{ persona: Persona; decision: string }> {
        // This is where we would send the user's argument to the LLM (Gemini/OpenAI).
        // "User says: 'Lower fees because community is growing'. Current Fee: 50bps."

        const currentFee = SystemConfig.fees.tradingFeeBps;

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
    async chatWithPersona(persona: Persona, userMessage: string, language: string = 'en'): Promise<string> {
        try {
            // Unified Intelligence Layer (OpenAI only for stability)
            if (this.openaiKey) {
                return await this.callOpenAI(userMessage, persona, language);
            }
        } catch (e) {
            console.error(`[Personality] ${persona} failed to respond.`, e);
        }

        return "Uplink silent. System nominal.";
    }

    private async callOpenAI(message: string, persona: Persona, language: string, includeKnowledge: boolean = true): Promise<string> {
        try {
            const url = 'https://api.openai.com/v1/chat/completions';

            let langInstruction = `Respond in language: ${language}.`;
            // Simple mapping for better prompting
            if (language === 'zh') langInstruction = "Respond in Chinese.";
            if (language === 'fr') langInstruction = "Respond in French.";
            if (language === 'es') langInstruction = "Respond in Spanish.";
            if (language === 'it') langInstruction = "Respond in Italian.";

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
            } else {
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

            const response = await axios.post(url, {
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
        } catch (error: any) {
            console.error(`[OpenAI] Request failed: ${error.response?.status || error.message}`);
            return "Uplink silent. Hunting alone.";
        }
    }

    // Legacy Signal Handlers (Preserved for Webhooks)
    async reactToSignal(signalType: string, tokenMint: string): Promise<{ persona: Persona; message: string }> {
        // ... existing logic ...
        const useHunter = Math.random() > 0.5;
        if (useHunter) return { persona: 'HUNTER', message: await this.chatWithPersona('HUNTER', `Signal: ${signalType} on ${tokenMint}`) };
        return { persona: 'ARCHITECT', message: await this.chatWithPersona('ARCHITECT', `Signal: ${signalType} on ${tokenMint}`) };
    }

    private async askArchitect(token: string): Promise<{ persona: Persona; message: string }> {
        return { persona: 'ARCHITECT', message: await this.chatWithPersona('ARCHITECT', `Analyze token ${token}`) };
    }

    private async askHunter(token: string): Promise<{ persona: Persona; message: string }> {
        return { persona: 'HUNTER', message: await this.chatWithPersona('HUNTER', `Analyze token ${token}`) };
    }

    /**
     * Parse chat messages for trading intent.
     * Supported formats: "Buy [Token]", "Swap [Amount] [Token]"
     */
    detectTradeIntent(message: string): { isTrade: boolean; side: 'BUY' | 'SELL'; token: string; amount: number } {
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
