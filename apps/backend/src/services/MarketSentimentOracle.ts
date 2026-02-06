import { getParimutuelService } from './ParimutuelService';
import { getOracleNotekeeper, MarketNotes } from './OracleNotekeeper';

/**
 * MarketSentimentOracle (v2)
 * 
 * Now uses OracleNotekeeper for intelligent message processing:
 * - NO in-memory message storage (avoids infinite growth)
 * - Batch processing with LLM summarization
 * - SQLite persistence with FTS5 search
 * - Signals derived from running notes, not raw history
 */

export interface MarketSentimentSignal {
    marketId: number;
    question: string;
    keywords: string[];

    // From OracleNotekeeper
    yesSignals: number;
    noSignals: number;
    neutralSignals: number;
    messageCount: number;
    uniqueUsers: number;

    // Derived metrics
    aggregatedSentiment: number;  // -1 to 1
    confidenceScore: number;      // 0 to 1
    predictedOutcome: 'YES' | 'NO' | 'UNCERTAIN';
    predictionStrength: 'STRONG' | 'MODERATE' | 'WEAK';

    // Timestamps
    analyzedAt: Date;
    lastUpdated: Date | null;
}

export class MarketSentimentOracle {

    constructor() {
        // OracleNotekeeper is singleton, no initialization needed
        console.log('[MarketSentimentOracle] Initialized with OracleNotekeeper backend');
    }

    /**
     * Process an incoming message from Telegram/Farcaster
     * Routes to notekeeper for batch processing
     */
    async processMessage(
        text: string,
        userId: string,
        platform: 'telegram' | 'farcaster' | 'discord' = 'telegram'
    ): Promise<number[]> {
        const parimutuel = getParimutuelService();
        if (!parimutuel) return [];

        const notekeeper = getOracleNotekeeper();
        const relevantMarkets: number[] = [];

        try {
            const markets = await parimutuel.getActiveMarkets(0, 50);

            for (const market of markets) {
                const keywords = this.extractKeywords(market.question);
                const isRelevant = keywords.some(kw =>
                    text.toLowerCase().includes(kw.toLowerCase())
                );

                if (isRelevant) {
                    // Add to notekeeper buffer
                    const batchReady = notekeeper.addMessage(market.id, text, userId, platform);
                    relevantMarkets.push(market.id);

                    // Process batch if threshold reached
                    if (batchReady) {
                        console.log(`[MarketSentimentOracle] Batch ready for market #${market.id}`);
                        await notekeeper.processBatch(market.id, market.question);
                    }
                }
            }
        } catch (error: any) {
            console.error('[MarketSentimentOracle] Error processing message:', error.message);
        }

        return relevantMarkets;
    }

    /**
     * Get signal for a market (from notekeeper notes)
     */
    async getSignal(marketId: number, forceRefresh: boolean = false): Promise<MarketSentimentSignal | null> {
        const parimutuel = getParimutuelService();
        if (!parimutuel) return null;

        const notekeeper = getOracleNotekeeper();

        try {
            // Force regenerate synthesis if requested
            if (forceRefresh) {
                const market = await parimutuel.getMarket(marketId);
                await notekeeper.regenerateSynthesis(marketId, market.question);
            }

            const notes = notekeeper.getNotes(marketId);
            if (!notes) return null;

            return this.notesToSignal(notes);
        } catch (error: any) {
            console.error(`[MarketSentimentOracle] Error getting signal for #${marketId}:`, error.message);
            return null;
        }
    }

    /**
     * Get all active market signals
     */
    async getAllActiveSignals(): Promise<MarketSentimentSignal[]> {
        const notekeeper = getOracleNotekeeper();
        const allNotes = notekeeper.getAllNotes();
        return allNotes.map(notes => this.notesToSignal(notes));
    }

    /**
     * Convert notes to signal format
     */
    private notesToSignal(notes: MarketNotes): MarketSentimentSignal {
        const total = notes.stats.yesSignals + notes.stats.noSignals + notes.stats.neutralSignals;

        // Calculate aggregated sentiment (-1 to 1)
        let aggregatedSentiment = 0;
        if (total > 0) {
            const yesRatio = notes.stats.yesSignals / total;
            const noRatio = notes.stats.noSignals / total;
            aggregatedSentiment = yesRatio - noRatio;
        }

        // Calculate confidence
        const sampleScore = Math.min(1, notes.stats.totalMessages / 100);
        const userScore = Math.min(1, notes.stats.uniqueUsers / 20);
        const confidenceScore = notes.synthesis?.confidence ||
            (sampleScore * 0.5 + userScore * 0.5);

        // Determine prediction
        const prediction = notes.synthesis?.prediction || 'UNCERTAIN';
        let strength: 'STRONG' | 'MODERATE' | 'WEAK' = 'WEAK';
        if (confidenceScore > 0.7) strength = 'STRONG';
        else if (confidenceScore > 0.4) strength = 'MODERATE';

        return {
            marketId: notes.marketId,
            question: notes.question,
            keywords: this.extractKeywords(notes.question),
            yesSignals: notes.stats.yesSignals,
            noSignals: notes.stats.noSignals,
            neutralSignals: notes.stats.neutralSignals,
            messageCount: notes.stats.totalMessages,
            uniqueUsers: notes.stats.uniqueUsers,
            aggregatedSentiment,
            confidenceScore,
            predictedOutcome: prediction,
            predictionStrength: strength,
            analyzedAt: new Date(),
            lastUpdated: notes.stats.lastUpdated
        };
    }

    /**
     * Format signal for Telegram display
     */
    formatSignalForTelegram(signal: MarketSentimentSignal): string {
        const notekeeper = getOracleNotekeeper();
        const notes = notekeeper.getNotes(signal.marketId);

        if (notes) {
            return notekeeper.formatNotesForTelegram(notes);
        }

        // Fallback
        const emoji = signal.predictedOutcome === 'YES' ? '✅'
            : signal.predictedOutcome === 'NO' ? '❌' : '🤷';

        const confidenceBar = '█'.repeat(Math.round(signal.confidenceScore * 5)) +
            '░'.repeat(5 - Math.round(signal.confidenceScore * 5));

        return `🔮 *Oracle Signal - Market #${signal.marketId}*

❓ ${signal.question}

📊 *Signals:* YES ${signal.yesSignals} / NO ${signal.noSignals}
${emoji} *Prediction:* ${signal.predictedOutcome} (${signal.predictionStrength})
📈 *Confidence:* [${confidenceBar}] ${(signal.confidenceScore * 100).toFixed(0)}%

👥 ${signal.uniqueUsers} contributors | 📝 ${signal.messageCount} messages`;
    }

    /**
     * Check if market is ready for resolution (admin helper)
     */
    getResolutionReadiness(signal: MarketSentimentSignal): {
        ready: boolean;
        reason: string;
        suggestedOutcome?: boolean;
    } {
        const MIN_MESSAGES = 50;
        const MIN_USERS = 10;
        const MIN_CONFIDENCE = 0.65;

        if (signal.messageCount < MIN_MESSAGES) {
            return { ready: false, reason: `Need ${MIN_MESSAGES - signal.messageCount} more messages` };
        }

        if (signal.uniqueUsers < MIN_USERS) {
            return { ready: false, reason: `Need ${MIN_USERS - signal.uniqueUsers} more unique contributors` };
        }

        if (signal.confidenceScore < MIN_CONFIDENCE) {
            return { ready: false, reason: `Confidence too low (${(signal.confidenceScore * 100).toFixed(0)}% < ${MIN_CONFIDENCE * 100}%)` };
        }

        if (signal.predictedOutcome === 'UNCERTAIN') {
            return { ready: false, reason: 'Community consensus is unclear' };
        }

        return {
            ready: true,
            reason: `${signal.predictionStrength} signal with ${(signal.confidenceScore * 100).toFixed(0)}% confidence`,
            suggestedOutcome: signal.predictedOutcome === 'YES'
        };
    }

    /**
     * Extract keywords from market question
     */
    private extractKeywords(question: string): string[] {
        const stopWords = new Set([
            'will', 'the', 'be', 'to', 'a', 'an', 'is', 'at', 'by', 'of', 'in', 'on',
            'for', 'it', 'this', 'that', 'with', 'as', 'are', 'was', 'were', 'been',
            'have', 'has', 'had', 'do', 'does', 'did', 'and', 'or', 'but', 'if', 'then',
            'than', 'so', 'what', 'when', 'where', 'who', 'which', 'why', 'how'
        ]);

        const words = question
            .toLowerCase()
            .replace(/[^a-z0-9$\s]/g, '')
            .split(/\s+/)
            .filter(word => word.length > 2 && !stopWords.has(word));

        const symbolMatches = question.match(/\$[A-Z]{2,6}/gi) || [];
        const symbols = symbolMatches.map(s => s.toUpperCase());

        return [...new Set([...words, ...symbols])];
    }
}

// Singleton
let oracleInstance: MarketSentimentOracle | null = null;

export function getMarketSentimentOracle(): MarketSentimentOracle {
    if (!oracleInstance) {
        oracleInstance = new MarketSentimentOracle();
    }
    return oracleInstance;
}
