"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgentSignalService = void 0;
const events_1 = require("events");
const CopyTrader_1 = require("./CopyTrader");
const PersonalityService_1 = require("./PersonalityService");
const SolanaWalletManager_1 = require("./SolanaWalletManager");
class AgentSignalService extends events_1.EventEmitter {
    copyTrader;
    personalityService;
    curatorService;
    signals = new Map();
    subscriptions = new Map();
    MAX_SIGNAL_HISTORY = 1000;
    constructor(rpcUrl, curatorService) {
        super();
        const walletManager = new SolanaWalletManager_1.SolanaWalletManager(rpcUrl);
        this.copyTrader = new CopyTrader_1.CopyTrader(walletManager);
        this.personalityService = new PersonalityService_1.PersonalityService();
        this.curatorService = curatorService;
    }
    /**
     * Broadcast a trading signal to all subscribers
     */
    async broadcastSignal(signal) {
        // Increment curator signals generated if curator exists
        if (signal.curatorWallet && this.curatorService) {
            this.curatorService.incrementSignalsGenerated(signal.curatorWallet);
        }
        // Store signal
        this.signals.set(signal.id, signal);
        // Maintain history limit
        if (this.signals.size > this.MAX_SIGNAL_HISTORY) {
            const oldestId = Array.from(this.signals.keys())[0];
            this.signals.delete(oldestId);
        }
        // Emit event for real-time subscribers
        this.emit('signal', signal);
        // Notify all active subscriptions
        for (const [wallet, subscription] of this.subscriptions.entries()) {
            if (!subscription.enabled)
                continue;
            // Apply filters
            if (subscription.filters) {
                if (subscription.filters.minConfidence &&
                    signal.confidence < subscription.filters.minConfidence) {
                    continue;
                }
                if (subscription.filters.types &&
                    !subscription.filters.types.includes(signal.type)) {
                    continue;
                }
                // Access tier filtering (if subscriber has maxAccessTier set)
                if (subscription.filters.maxAccessTier && signal.accessTier) {
                    const tierOrder = { 'BASIC': 1, 'PREMIUM': 2, 'ELITE': 3 };
                    const subscriberTier = tierOrder[subscription.filters.maxAccessTier];
                    const signalTier = tierOrder[signal.accessTier];
                    if (signalTier > subscriberTier) {
                        continue; // Skip if signal requires higher tier than subscriber has
                    }
                }
            }
            /*
            const quote = await this.copyTrader.buildSwapTransaction(signal, 'USER_PUBKEY_PLACEHOLDER');
            if (quote) {
                // Signal Validated
            }
            */
            // Skipping validation for now as CopyTrader is simplified for Agents
            // In production, this would send to Discord, WebSocket, or push notification
            console.log(`[AgentSignalService] Signal sent to ${wallet}: ${signal.type} ${signal.tokenOut || signal.tokenIn} (${signal.confidence}% confidence)`);
        }
        console.log(`[AgentSignalService] Signal broadcasted: ${signal.id} - ${signal.type} - ${signal.confidence}% confidence${signal.curatorWallet ? ` by curator ${signal.curatorWallet}` : ''}`);
    }
    /**
     * Generate a signal from agent analysis
     */
    async generateSignalFromAnalysis(marketData, analysisResult, curatorWallet, curatorUsername, curatorFathomStaked, curatorReputation, accessTier) {
        // Use PersonalityService to determine action
        const persona = marketData.urgency > 0.7 ? 'HUNTER' : 'ARCHITECT';
        const prompt = `Based on this market analysis: ${analysisResult}. Should we trade? If yes, what action (BUY/SELL/SWAP), which token, and confidence level (0-100)?`;
        const response = await this.personalityService.chatWithPersona(persona, prompt, 'en');
        // Parse response (in production, use structured output)
        const signal = this.parseSignalFromResponse(response, marketData);
        // Add curator info if provided
        if (curatorWallet) {
            signal.curatorWallet = curatorWallet;
            signal.curatorUsername = curatorUsername;
            signal.curatorFathomStaked = curatorFathomStaked;
            signal.curatorReputation = curatorReputation;
            signal.accessTier = accessTier || 'BASIC';
        }
        await this.broadcastSignal(signal);
        return signal;
    }
    /**
     * Parse trading signal from LLM response
     * In production, use structured output or function calling
     */
    parseSignalFromResponse(response, marketData) {
        const lower = response.toLowerCase();
        // Determine signal type
        let type = 'BUY';
        if (lower.includes('sell'))
            type = 'SELL';
        else if (lower.includes('swap'))
            type = 'SWAP';
        // Extract confidence (look for numbers)
        const confidenceMatch = response.match(/(\d+)%/);
        const confidence = confidenceMatch ? parseInt(confidenceMatch[1]) : 50;
        // Extract token (from marketData or response)
        const tokenOut = marketData.token || 'SOL';
        return {
            id: `signal-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            timestamp: new Date(),
            type,
            tokenOut,
            confidence: Math.min(100, Math.max(0, confidence)),
            reason: response.substring(0, 200),
            source: 'AGENT',
            metadata: {
                marketData,
                rawResponse: response,
            },
        };
    }
    /**
     * Subscribe to signals
     */
    subscribe(wallet, subscription) {
        this.subscriptions.set(wallet, subscription);
        console.log(`[AgentSignalService] Subscription added for ${wallet}`);
    }
    /**
     * Update subscription access tier based on FATHOM balance
     */
    async updateSubscriptionAccessTier(wallet) {
        if (!this.curatorService)
            return;
        const subscription = this.subscriptions.get(wallet);
        if (!subscription)
            return;
        const accessTier = await this.curatorService.getAccessTier(wallet);
        if (!subscription.filters) {
            subscription.filters = {};
        }
        subscription.filters.maxAccessTier = accessTier;
    }
    /**
     * Unsubscribe from signals
     */
    unsubscribe(wallet) {
        this.subscriptions.delete(wallet);
        console.log(`[AgentSignalService] Subscription removed for ${wallet}`);
    }
    /**
     * Get recent signals
     */
    getRecentSignals(limit = 10) {
        const signals = Array.from(this.signals.values());
        return signals
            .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
            .slice(0, limit);
    }
    /**
     * Get signal by ID
     */
    getSignal(id) {
        return this.signals.get(id);
    }
    /**
     * Get subscription status
     */
    getSubscription(wallet) {
        return this.subscriptions.get(wallet);
    }
    /**
     * Enable/disable copy trading for a wallet
     */
    setCopyTradingEnabled(wallet, enabled) {
        const subscription = this.subscriptions.get(wallet);
        if (subscription) {
            subscription.enabled = enabled;
            console.log(`[AgentSignalService] Copy trading ${enabled ? 'enabled' : 'disabled'} for ${wallet}`);
        }
    }
    /**
     * Get signal statistics
     */
    getSignalStats() {
        const signals = Array.from(this.signals.values());
        const recent = signals.filter(s => Date.now() - s.timestamp.getTime() < 24 * 60 * 60 * 1000);
        const byType = {};
        let totalConfidence = 0;
        signals.forEach(signal => {
            byType[signal.type] = (byType[signal.type] || 0) + 1;
            totalConfidence += signal.confidence;
        });
        return {
            totalSignals: signals.length,
            byType,
            averageConfidence: signals.length > 0 ? totalConfidence / signals.length : 0,
            recentSignals: recent.length,
        };
    }
}
exports.AgentSignalService = AgentSignalService;
