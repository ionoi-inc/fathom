import { CopyTradingNetwork, CopyTrade } from './CopyTradingNetwork';
import { AgentSignalService, TradingSignal } from './AgentSignalService';

export interface TradingPattern {
    id: string;
    name: string;
    description: string;
    confidence: number;
    frequency: number;
    profitability: number;
    conditions: Record<string, any>;
}

export interface PatternInsight {
    pattern: TradingPattern;
    recommendation: string;
    expectedOutcome: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL';
    confidence: number;
}

export class PatternAnalyzer {
    private copyTradingNetwork: CopyTradingNetwork;
    private signalService: AgentSignalService;
    private patterns: Map<string, TradingPattern> = new Map();
    private readonly MIN_PATTERN_FREQUENCY = 5; // Minimum occurrences to be considered a pattern

    constructor(
        copyTradingNetwork: CopyTradingNetwork,
        signalService: AgentSignalService
    ) {
        this.copyTradingNetwork = copyTradingNetwork;
        this.signalService = signalService;
    }

    /**
     * Analyze copy trading data to identify patterns
     */
    async analyzePatterns(): Promise<TradingPattern[]> {
        const trades = Array.from(this.copyTradingNetwork['trades'].values())
            .filter(t => t.status === 'COMPLETED' && t.result);

        if (trades.length < this.MIN_PATTERN_FREQUENCY) {
            console.log('[PatternAnalyzer] Insufficient data for pattern analysis');
            return [];
        }

        const patterns: TradingPattern[] = [];

        // Pattern 1: High-confidence signals perform better
        const highConfidencePattern = this.analyzeConfidencePattern(trades);
        if (highConfidencePattern) patterns.push(highConfidencePattern);

        // Pattern 2: Time-based patterns (time of day, day of week)
        const timePattern = this.analyzeTimePattern(trades);
        if (timePattern) patterns.push(timePattern);

        // Pattern 3: Token-specific patterns
        const tokenPattern = this.analyzeTokenPattern(trades);
        if (tokenPattern) patterns.push(tokenPattern);

        // Pattern 4: Copy trading volume correlation
        const volumePattern = this.analyzeVolumePattern(trades);
        if (volumePattern) patterns.push(volumePattern);

        // Store patterns
        patterns.forEach(pattern => {
            this.patterns.set(pattern.id, pattern);
        });

        console.log(`[PatternAnalyzer] Identified ${patterns.length} trading patterns`);
        return patterns;
    }

    /**
     * Analyze confidence-based patterns
     */
    private analyzeConfidencePattern(trades: CopyTrade[]): TradingPattern | null {
        // Get signals for these trades
        const signalIds = new Set(trades.map(t => t.signalId));
        const signals = Array.from(signalIds)
            .map(id => this.signalService.getSignal(id))
            .filter(s => s !== undefined) as TradingSignal[];

        if (signals.length === 0) return null;

        // Group by confidence levels
        const highConf = signals.filter(s => s.confidence >= 80);
        const midConf = signals.filter(s => s.confidence >= 50 && s.confidence < 80);
        const lowConf = signals.filter(s => s.confidence < 50);

        // Calculate profitability for each group
        const getProfitability = (confGroup: TradingSignal[]) => {
            const relatedTrades = trades.filter(t =>
                confGroup.some(s => s.id === t.signalId)
            );
            if (relatedTrades.length === 0) return 0;

            const totalProfit = relatedTrades.reduce((sum, t) =>
                sum + (t.result?.profit || 0), 0
            );
            return totalProfit / relatedTrades.length;
        };

        const highProfit = getProfitability(highConf);
        const midProfit = getProfitability(midConf);
        const lowProfit = getProfitability(lowConf);

        if (highProfit > midProfit && highProfit > lowProfit && highConf.length >= this.MIN_PATTERN_FREQUENCY) {
            return {
                id: 'high-confidence-profitability',
                name: 'High Confidence Profitability',
                description: 'Signals with confidence >= 80% show higher profitability',
                confidence: 0.75,
                frequency: highConf.length,
                profitability: highProfit,
                conditions: {
                    minConfidence: 80,
                    expectedProfit: highProfit,
                },
            };
        }

        return null;
    }

    /**
     * Analyze time-based patterns
     */
    private analyzeTimePattern(trades: CopyTrade[]): TradingPattern | null {
        // Group by hour of day
        const hourlyGroups = new Map<number, CopyTrade[]>();
        trades.forEach(trade => {
            const hour = trade.timestamp.getHours();
            if (!hourlyGroups.has(hour)) {
                hourlyGroups.set(hour, []);
            }
            hourlyGroups.get(hour)!.push(trade);
        });

        // Find most profitable hour
        let bestHour = -1;
        let bestProfit = -Infinity;

        hourlyGroups.forEach((hourTrades, hour) => {
            if (hourTrades.length < this.MIN_PATTERN_FREQUENCY) return;

            const avgProfit = hourTrades.reduce((sum, t) =>
                sum + (t.result?.profit || 0), 0
            ) / hourTrades.length;

            if (avgProfit > bestProfit) {
                bestProfit = avgProfit;
                bestHour = hour;
            }
        });

        if (bestHour >= 0 && bestProfit > 0) {
            return {
                id: 'time-based-profitability',
                name: `Hour ${bestHour} Profitability`,
                description: `Trades executed around hour ${bestHour} show higher profitability`,
                confidence: 0.65,
                frequency: hourlyGroups.get(bestHour)!.length,
                profitability: bestProfit,
                conditions: {
                    optimalHour: bestHour,
                    expectedProfit: bestProfit,
                },
            };
        }

        return null;
    }

    /**
     * Analyze token-specific patterns
     */
    private analyzeTokenPattern(trades: CopyTrade[]): TradingPattern | null {
        // Group by token
        const tokenGroups = new Map<string, CopyTrade[]>();
        trades.forEach(trade => {
            const token = trade.tokenOut;
            if (!tokenGroups.has(token)) {
                tokenGroups.set(token, []);
            }
            tokenGroups.get(token)!.push(trade);
        });

        // Find most profitable token
        let bestToken = '';
        let bestProfit = -Infinity;

        tokenGroups.forEach((tokenTrades, token) => {
            if (tokenTrades.length < this.MIN_PATTERN_FREQUENCY) return;

            const avgProfit = tokenTrades.reduce((sum, t) =>
                sum + (t.result?.profit || 0), 0
            ) / tokenTrades.length;

            if (avgProfit > bestProfit) {
                bestProfit = avgProfit;
                bestToken = token;
            }
        });

        if (bestToken && bestProfit > 0) {
            return {
                id: `token-${bestToken}-profitability`,
                name: `${bestToken} Profitability`,
                description: `Trades involving ${bestToken} show higher profitability`,
                confidence: 0.70,
                frequency: tokenGroups.get(bestToken)!.length,
                profitability: bestProfit,
                conditions: {
                    token: bestToken,
                    expectedProfit: bestProfit,
                },
            };
        }

        return null;
    }

    /**
     * Analyze volume-based patterns
     */
    private analyzeVolumePattern(trades: CopyTrade[]): TradingPattern | null {
        // Group by signal (to see copy trading volume)
        const signalGroups = new Map<string, CopyTrade[]>();
        trades.forEach(trade => {
            if (!signalGroups.has(trade.signalId)) {
                signalGroups.set(trade.signalId, []);
            }
            signalGroups.get(trade.signalId)!.push(trade);
        });

        // Find correlation between copy volume and profitability
        const volumeProfitPairs: Array<{ volume: number; profit: number }> = [];

        signalGroups.forEach((signalTrades, signalId) => {
            if (signalTrades.length < 3) return; // Need at least 3 copy trades

            const volume = signalTrades.length;
            const avgProfit = signalTrades.reduce((sum, t) =>
                sum + (t.result?.profit || 0), 0
            ) / signalTrades.length;

            volumeProfitPairs.push({ volume, profit: avgProfit });
        });

        if (volumeProfitPairs.length < this.MIN_PATTERN_FREQUENCY) return null;

        // Simple correlation: higher volume = higher profit?
        const highVolume = volumeProfitPairs.filter(p => p.volume >= 10);
        const lowVolume = volumeProfitPairs.filter(p => p.volume < 10);

        if (highVolume.length === 0 || lowVolume.length === 0) return null;

        const highVolumeAvgProfit = highVolume.reduce((sum, p) => sum + p.profit, 0) / highVolume.length;
        const lowVolumeAvgProfit = lowVolume.reduce((sum, p) => sum + p.profit, 0) / lowVolume.length;

        if (highVolumeAvgProfit > lowVolumeAvgProfit * 1.2) {
            return {
                id: 'volume-profitability-correlation',
                name: 'High Copy Volume Profitability',
                description: 'Signals with high copy trading volume (10+ traders) show higher profitability',
                confidence: 0.68,
                frequency: highVolume.length,
                profitability: highVolumeAvgProfit,
                conditions: {
                    minCopyTrades: 10,
                    expectedProfit: highVolumeAvgProfit,
                },
            };
        }

        return null;
    }

    /**
     * Get insights for agent decision-making
     */
    async getInsights(): Promise<PatternInsight[]> {
        const patterns = await this.analyzePatterns();
        const insights: PatternInsight[] = [];

        patterns.forEach(pattern => {
            let recommendation = '';
            let expectedOutcome: 'POSITIVE' | 'NEGATIVE' | 'NEUTRAL' = 'NEUTRAL';

            if (pattern.profitability > 0) {
                expectedOutcome = 'POSITIVE';
                recommendation = `Consider ${pattern.name.toLowerCase()}. Historical data shows ${pattern.profitability.toFixed(4)} average profit.`;
            } else {
                expectedOutcome = 'NEGATIVE';
                recommendation = `Avoid ${pattern.name.toLowerCase()}. Historical data shows negative profitability.`;
            }

            insights.push({
                pattern,
                recommendation,
                expectedOutcome,
                confidence: pattern.confidence,
            });
        });

        return insights;
    }

    /**
     * Get pattern by ID
     */
    getPattern(id: string): TradingPattern | undefined {
        return this.patterns.get(id);
    }

    /**
     * Get all patterns
     */
    getAllPatterns(): TradingPattern[] {
        return Array.from(this.patterns.values());
    }
}

