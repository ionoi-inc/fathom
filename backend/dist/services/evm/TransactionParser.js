"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TransactionParser = void 0;
const viem_1 = require("viem");
const chains_1 = require("viem/chains");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
// Load .env with explicit path (same pattern as other services)
dotenv_1.default.config({ path: path_1.default.join(__dirname, '../../../.env') });
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const CACHE_FILE = path_1.default.join(process.cwd(), 'data', 'parsed_tx_cache.json');
class TransactionParser {
    client;
    cache;
    constructor() {
        this.client = (0, viem_1.createPublicClient)({
            chain: chains_1.base,
            transport: (0, viem_1.http)(process.env.BASE_RPC_URL)
        });
        this.cache = this.loadCache();
        if (!fs_1.default.existsSync(path_1.default.join(process.cwd(), 'data'))) {
            fs_1.default.mkdirSync(path_1.default.join(process.cwd(), 'data'), { recursive: true });
        }
    }
    loadCache() {
        if (!fs_1.default.existsSync(CACHE_FILE))
            return new Map();
        try {
            const data = fs_1.default.readFileSync(CACHE_FILE, 'utf-8');
            const json = JSON.parse(data);
            return new Map(Object.entries(json));
        }
        catch (e) {
            return new Map();
        }
    }
    saveCache() {
        try {
            const obj = Object.fromEntries(this.cache);
            fs_1.default.writeFileSync(CACHE_FILE, JSON.stringify(obj, null, 2));
        }
        catch (e) {
            console.error('[TxParser] Failed to save cache', e);
        }
    }
    async parseTransaction(txHash) {
        // 1. Check Cache
        if (this.cache.has(txHash)) {
            console.log(`[TxParser] ✅ Cache HIT for ${txHash}`);
            return this.cache.get(txHash);
        }
        console.log(`[TxParser] 🔍 Parsing ${txHash} with AI...`);
        // 2. Fetch Receipt
        let receipt;
        try {
            receipt = await this.client.getTransactionReceipt({ hash: txHash });
        }
        catch (e) {
            console.error(`[TxParser] Failed to fetch receipt for ${txHash}`, e);
            return null;
        }
        // 3. Parse with OpenAI
        const result = await this.parseWithOpenAI(receipt, txHash);
        if (result) {
            this.cache.set(txHash, result);
            this.saveCache();
        }
        return result;
    }
    async parseWithOpenAI(receipt, txHash) {
        if (!OPENAI_API_KEY) {
            console.error('[TxParser] Missing OPENAI_API_KEY');
            return null;
        }
        const receiptSummary = {
            hash: txHash,
            from: receipt.from,
            to: receipt.to,
            status: receipt.status,
            logs: receipt.logs.slice(0, 20).map(log => ({
                address: log.address,
                topics: log.topics,
                data: log.data?.slice(0, 100) // Truncate
            }))
        };
        const prompt = `Analyze this Base (EVM) transaction receipt.

Receipt:
${JSON.stringify(receiptSummary, null, 2)}

Extract:
1. tokenAddress: The ERC20 token address being TRADED (bought or sold). NOT the router or WETH.
2. direction: "buy" (spending ETH/WETH to get Token) or "sell" (spending Token to get ETH/WETH).
3. amount: Helper string of amount.

Return ONLY JSON: { "tokenAddress": "0x...", "direction": "buy"|"sell" } or null if invalid.`;
        try {
            const response = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${OPENAI_API_KEY}`
                },
                body: JSON.stringify({
                    model: 'gpt-4o-mini',
                    messages: [
                        { role: 'system', content: 'You are a blockchain transaction analyzer. Return strictly JSON.' },
                        { role: 'user', content: prompt }
                    ],
                    temperature: 0,
                    max_tokens: 150
                })
            });
            if (!response.ok)
                return null;
            const data = await response.json();
            const content = data.choices[0]?.message?.content?.replace(/```json|```/g, '').trim();
            if (!content)
                return null;
            const parsed = JSON.parse(content);
            if (!parsed.tokenAddress || !parsed.direction)
                return null;
            return {
                tokenAddress: parsed.tokenAddress,
                direction: parsed.direction,
                amount: parsed.amount || null,
                ethAmount: parsed.ethAmount || null
            };
        }
        catch (e) {
            console.error('[TxParser] OpenAI Error', e);
            return null;
        }
    }
}
exports.TransactionParser = TransactionParser;
