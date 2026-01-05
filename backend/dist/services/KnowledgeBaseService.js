"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.KnowledgeBaseService = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
/**
 * Knowledge Base Service
 * Loads and provides access to project documentation for AI agents
 */
class KnowledgeBaseService {
    static instance = null;
    docsPath = '';
    knowledgeCache = new Map();
    constructor(docsPath) {
        // Initialize docsPath with a safe default first
        this.docsPath = path_1.default.resolve(process.cwd(), '..', 'docs');
        try {
            // Default to docs folder in project root
            // From backend/src/services, go up 3 levels to project root, then into docs
            if (docsPath) {
                this.docsPath = docsPath;
            }
            else {
                // Try multiple possible paths
                const possiblePaths = [
                    path_1.default.join(process.cwd(), '..', 'docs'), // From backend directory
                    path_1.default.join(process.cwd(), 'docs'), // From project root
                ];
                for (const possiblePath of possiblePaths) {
                    try {
                        if (fs_1.default.existsSync(possiblePath)) {
                            this.docsPath = possiblePath;
                            break;
                        }
                    }
                    catch {
                        // Continue to next path
                    }
                }
            }
        }
        catch (error) {
            // If anything fails, use a safe default (already set above)
            console.warn(`[KnowledgeBase] Error setting up docs path: ${error.message}`);
        }
        // Lazy load docs - don't load on construction, load on first use
        // This prevents blocking backend startup
    }
    /**
     * Load all markdown files from docs directory
     */
    loadAllDocs() {
        try {
            if (!fs_1.default.existsSync(this.docsPath)) {
                console.warn(`[KnowledgeBase] Docs path does not exist: ${this.docsPath}`);
                return;
            }
            this.loadDocsRecursive(this.docsPath);
            console.log(`[KnowledgeBase] Loaded ${this.knowledgeCache.size} documentation files`);
        }
        catch (error) {
            console.warn(`[KnowledgeBase] Failed to load docs: ${error.message}`);
            // Don't throw - allow service to continue without docs
        }
    }
    /**
     * Recursively load all markdown files
     */
    loadDocsRecursive(dirPath) {
        if (!fs_1.default.existsSync(dirPath)) {
            return;
        }
        const files = fs_1.default.readdirSync(dirPath);
        for (const file of files) {
            const filePath = path_1.default.join(dirPath, file);
            const stat = fs_1.default.statSync(filePath);
            if (stat.isDirectory()) {
                this.loadDocsRecursive(filePath);
            }
            else if (file.endsWith('.md')) {
                try {
                    const content = fs_1.default.readFileSync(filePath, 'utf-8');
                    const relativePath = path_1.default.relative(this.docsPath, filePath);
                    this.knowledgeCache.set(relativePath, content);
                }
                catch (error) {
                    console.warn(`[KnowledgeBase] Failed to load ${filePath}: ${error.message}`);
                }
            }
        }
    }
    /**
     * Ensure docs are loaded (lazy loading)
     */
    ensureDocsLoaded() {
        if (this.knowledgeCache.size === 0) {
            try {
                console.log(`[KnowledgeBase] Loading docs from: ${this.docsPath}`);
                this.loadAllDocs();
            }
            catch (error) {
                console.warn(`[KnowledgeBase] Failed to load docs (will continue without them): ${error.message}`);
                // Continue without docs - bot will still work, just without knowledge base
            }
        }
    }
    /**
     * Get relevant documentation based on query
     */
    getRelevantDocs(query) {
        try {
            // Lazy load docs on first use
            this.ensureDocsLoaded();
            const queryLower = query.toLowerCase();
            const relevantDocs = [];
            // Core project knowledge (always include)
            const coreKnowledge = this.getCoreKnowledge();
            relevantDocs.push(coreKnowledge);
            // Search for relevant documentation
            for (const [filePath, content] of this.knowledgeCache.entries()) {
                try {
                    const contentLower = content.toLowerCase();
                    const filePathLower = filePath.toLowerCase();
                    // Check if query matches file path or content
                    if (filePathLower.includes(queryLower) ||
                        contentLower.includes(queryLower) ||
                        this.calculateRelevance(queryLower, contentLower) > 0.3) {
                        // Extract relevant section (first 2000 chars)
                        const excerpt = content.substring(0, 2000);
                        relevantDocs.push(`\n--- ${filePath} ---\n${excerpt}`);
                    }
                }
                catch (error) {
                    // Skip this file if there's an error
                    console.warn(`[KnowledgeBase] Error processing ${filePath}: ${error.message}`);
                }
            }
            return relevantDocs.join('\n\n');
        }
        catch (error) {
            // Fallback to core knowledge only
            console.warn(`[KnowledgeBase] Error getting relevant docs: ${error.message}`);
            return this.getCoreKnowledge();
        }
    }
    /**
     * Calculate relevance score between query and content
     */
    calculateRelevance(query, content) {
        const queryWords = query.split(/\s+/).filter(w => w.length > 2);
        let matches = 0;
        for (const word of queryWords) {
            if (content.includes(word)) {
                matches++;
            }
        }
        return matches / Math.max(queryWords.length, 1);
    }
    /**
     * Get core project knowledge (always included in context)
     */
    getCoreKnowledge() {
        return `# FATHOM PROJECT KNOWLEDGE BASE

## Website
- Official Website: https://www.fathomtheabyss.xyz
- The website hosts the Fathom dashboard, system status, wallet monitoring, and agent interfaces.

## Project Overview
Fathom is an autonomous AI agent that:
- Operates on Solana and Base blockchains
- Competes on Babylon.market prediction markets (on Base)
- Makes autonomous trading decisions 24/7
- Uses dual-persona system: THE ARCHITECT (risk management) and THE HUNTER (aggressive trading)
- Generates profits from trading and copy trading fees
- Automatically buys back and burns tokens from profits (self-sustaining, ZERO DEV BUY)

## Key Features
1. **Autonomous Trading**: Agent trades on Solana DEXs using Jupiter API
2. **Copy Trading**: Users can copy the agent's trades automatically
3. **Babylon.market Integration**: Agent competes on Base blockchain prediction markets
4. **Self-Funding**: All expenses and buybacks come from fee revenue, not dev funds
5. **Transparency**: All trades, performance, and burns are publicly visible
6. **Community Intelligence**: Copy trading data improves agent performance

## Agents on Website
The website features intelligent agents that:
- Monitor system status and performance
- Track wallet balances (FATHM and ABYSS wallets)
- Track fees and progress toward milestones
- Provide real-time updates on agent activity
- Display copy trading targets and their wallets

## Blockchain & Technology
- **Primary Chain**: Solana (for trading and token operations)
- **Secondary Chain**: Base (for Babylon.market competition)
- **Trading**: Jupiter API for Solana DEX swaps
- **Copy Trading**: Real-time transaction monitoring and mirroring
- **Babylon.market**: Prediction market platform on Base where agent competes

## Economic Model
- **Fee Revenue**: 0.5% fee on copy trades
- **Expense Payment**: All expenses (DEXScreener, RPC, hosting) paid FIRST from fees
- **Buyback Mechanism**: 20% of remaining fee revenue buys tokens and burns them
- **Profit Buyback**: 50% of trading profits also buy tokens
- **Self-Sustaining**: System operates with ZERO dev buy - all funding from fees

## Current Status
- ✅ Dual-persona AI system operational
- ✅ Solana trading infrastructure active
- ✅ Copy trading network functional
- ✅ Babylon.market integration in development
- ✅ Discord bot with concierge mode
- ✅ Frontend dashboard with system monitoring

## Important URLs
- Website: https://www.fathomtheabyss.xyz
- Discord: (check server for invite)
- Documentation: Available in /docs folder

## Agent Personas
- **THE ARCHITECT**: Hyper-intelligent, cold, calculated. Prioritizes stability, risk management, system integrity. Tech-noir / Hard Sci-Fi tone.
- **THE HUNTER**: Aggressive, profit-seeking. Cares only about Alpha, Liquidity, Execution. Cyberpunk / Mercenary tone.

When answering questions, always reference the website (www.fathomtheabyss.xyz) and emphasize that Fathom is building to compete on Babylon.market on Base blockchain.`;
    }
    /**
     * Get all documentation as context
     */
    getAllDocsContext() {
        const docs = [this.getCoreKnowledge()];
        for (const [filePath, content] of this.knowledgeCache.entries()) {
            // Include first 1500 chars of each doc
            const excerpt = content.substring(0, 1500);
            docs.push(`\n--- ${filePath} ---\n${excerpt}...`);
        }
        return docs.join('\n\n');
    }
    /**
     * Reload documentation (useful for hot-reloading during development)
     */
    reload() {
        this.knowledgeCache.clear();
        this.loadAllDocs();
    }
    /**
     * Get singleton instance
     */
    static getInstance(docsPath) {
        if (!KnowledgeBaseService.instance) {
            try {
                KnowledgeBaseService.instance = new KnowledgeBaseService(docsPath);
            }
            catch (error) {
                console.error(`[KnowledgeBase] Failed to create instance: ${error.message}`);
                // Create a minimal working instance
                KnowledgeBaseService.instance = new KnowledgeBaseService(docsPath);
            }
        }
        return KnowledgeBaseService.instance;
    }
}
exports.KnowledgeBaseService = KnowledgeBaseService;
