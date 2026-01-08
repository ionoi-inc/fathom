"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseDataAdapter = void 0;
const ethers_1 = require("ethers");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
/**
 * Adapter for fetching token data from Base Network (EVM)
 * Currently uses simple RPC calls. In production, this would integrate
 * with Alchemy, Graph, or Covalent for price history.
 */
class BaseDataAdapter {
    provider;
    // Cache file for LLM token extraction (question -> token symbol/address)
    CACHE_FILE = path_1.default.join(process.cwd(), 'data', 'token_extraction_cache.json');
    tokenExtractionCache = new Map();
    constructor(rpcUrl) {
        this.provider = new ethers_1.ethers.JsonRpcProvider(rpcUrl);
        this.loadCache();
    }
    /**
     * Load cache from disk
     */
    loadCache() {
        try {
            if (fs_1.default.existsSync(this.CACHE_FILE)) {
                const data = JSON.parse(fs_1.default.readFileSync(this.CACHE_FILE, 'utf-8'));
                for (const [key, value] of Object.entries(data)) {
                    this.tokenExtractionCache.set(key, value);
                }
                console.log(`[BaseDataAdapter] Loaded ${this.tokenExtractionCache.size} token extraction mappings from disk`);
            }
        }
        catch (error) {
            console.error('[BaseDataAdapter] Failed to load token extraction cache:', error.message);
        }
    }
    /**
     * Save cache to disk
     */
    saveCache() {
        try {
            const dataDir = path_1.default.dirname(this.CACHE_FILE);
            if (!fs_1.default.existsSync(dataDir)) {
                fs_1.default.mkdirSync(dataDir, { recursive: true });
            }
            const data = Object.fromEntries(this.tokenExtractionCache);
            fs_1.default.writeFileSync(this.CACHE_FILE, JSON.stringify(data, null, 2));
        }
        catch (error) {
            console.error('[BaseDataAdapter] Failed to save token extraction cache:', error.message);
        }
    }
    async fetchTokenData(tokenAddress, days = 60) {
        // Mocking historical data for now as we don't have an indexer
        // In a real implementation this would query an indexer API
        const prices = [];
        const volumes = [];
        const timestamps = [];
        // Generate synthetic data for demo purposes
        // TODO: Replace with real API call (Coingecko/Alchemy)
        let currentPrice = 1.0;
        const now = Date.now();
        for (let i = 0; i < days; i++) {
            const time = now - (days - i) * 86400 * 1000;
            const vol = 50000 + Math.random() * 50000;
            const change = (Math.random() - 0.5) * 0.1; // +/- 5%
            currentPrice = currentPrice * (1 + change);
            timestamps.push(time);
            prices.push(currentPrice);
            volumes.push(vol);
        }
        return {
            chain: 'BASE',
            address: tokenAddress,
            symbol: 'UNKNOWN', // Would fetch from contract
            prices,
            volumes,
            timestamps,
            marketCap: 1000000,
            liquidity: 500000
        };
    }
    extractTokenFromMarket(marketQuestion) {
        // First try simple regex to find 0x addresses
        const addressMatch = marketQuestion.match(/0x[a-fA-F0-9]{40}/i);
        if (addressMatch) {
            return addressMatch[0];
        }
        // If no address found, return null (LLM extraction will be done in BabylonIntegration)
        return null;
    }
    /**
     * Extract token symbol from market question using LLM
     * Returns token symbol (e.g., "DEGEN", "ETH") or null
     * Cached to avoid repeated API calls for the same question
     */
    async extractTokenSymbolFromMarket(marketQuestion) {
        // Check cache first
        const cacheKey = marketQuestion.toLowerCase().trim();
        if (this.tokenExtractionCache.has(cacheKey)) {
            const cached = this.tokenExtractionCache.get(cacheKey);
            console.log(`[BaseDataAdapter] Using cached token extraction for: ${marketQuestion.substring(0, 50)}...`);
            return cached ?? null;
        }
        const openaiKey = process.env.OPENAI_API_KEY;
        if (!openaiKey) {
            console.warn('[BaseDataAdapter] OPENAI_API_KEY not configured for token extraction');
            this.tokenExtractionCache.set(cacheKey, null);
            this.saveCache();
            return null;
        }
        try {
            const response = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${openaiKey}`
                },
                body: JSON.stringify({
                    model: 'gpt-4o-mini',
                    messages: [
                        {
                            role: 'system',
                            content: 'You are a cryptocurrency market analyzer. Extract the token symbol or address from market questions. Return ONLY the token symbol (e.g., "DEGEN", "ETH", "BTC") or token address (0x...) as a plain string, nothing else.'
                        },
                        {
                            role: 'user',
                            content: `Market question: "${marketQuestion}"\n\nWhat cryptocurrency token is this market about? Return only the token symbol or address.`
                        }
                    ],
                    temperature: 0,
                    max_tokens: 50
                })
            });
            if (!response.ok)
                return null;
            const data = await response.json();
            const content = data.choices[0]?.message?.content?.trim();
            if (!content)
                return null;
            // Clean up response (remove quotes, etc.)
            const token = content.replace(/['"]/g, '').trim();
            // If it's an address, return as-is
            if (token.match(/^0x[a-fA-F0-9]{40}$/i)) {
                return token;
            }
            // Otherwise return uppercase symbol
            const result = token.toUpperCase();
            // Cache the result and persist to disk
            this.tokenExtractionCache.set(cacheKey, result);
            this.saveCache();
            return result;
        }
        catch (error) {
            console.error('[BaseDataAdapter] LLM token extraction failed:', error.message);
            // Cache null result to avoid retrying immediately
            this.tokenExtractionCache.set(cacheKey, null);
            this.saveCache();
            return null;
        }
    }
}
exports.BaseDataAdapter = BaseDataAdapter;
