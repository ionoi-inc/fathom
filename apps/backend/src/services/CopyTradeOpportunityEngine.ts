import { SentimentAnalysisService, UserSentimentInsights, TokenMention } from './SentimentAnalysisService';
import { BaseMonitoringService, TokenTrade } from './evm/BaseMonitoringService';
import { BabylonIntegration, MarketTokenMapping } from './BabylonIntegration';
import { FathomService } from './FathomService';
import { IdentityService } from './IdentityService';
import { MetaPredictionEngine } from './MetaPredictionEngine';
import fs from 'fs';
import path from 'path';

export interface TokenIntelligence {
    tokenAddress: string;
    tokenSymbol: string;
    sentimentSignals: {
        users: string[]; // Who mentions it
        averageSentiment: number; // 0-1
        mentionFrequency: number; // Total mentions
        bullishRatio: number; // % of mentions that are bullish
        recentTrend: 'INCREASING' | 'DECREASING' | 'STABLE';
    };
    tradingSignals: {
        users: string[]; // Who trades it
        recentBuyVolume: number; // Last 24h
        recentSellVolume: number; // Last 24h
        netFlow: number; // Buy - Sell
        tradeFrequency: number; // Trades per day
        averageTradeSize: number;
    };
    marketSignals: {
        markets: string[]; // Market IDs related to this token
        averageMarketPrice: number; // Average probability across markets
        marketVolume: number; // Total volume in markets
        marketConfidence: number; // How much the market believes
        priceTrend: 'INCREASING' | 'DECREASING' | 'STABLE';
    };
    correlation: {
        sentimentTradingCorrelation: number; // 0-1, do talkers also trade?
        sentimentMarketCorrelation: number; // 0-1, do talkers align with market?
        tradingMarketCorrelation: number; // 0-1, do traders align with market?
        overallAlignment: number; // 0-100, how aligned are all signals
    };
    recommendation: 'STRONG_BUY' | 'BUY' | 'WATCH' | 'AVOID' | 'SELL';
    confidenceScore: number; // 0-100
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
    reasoning: string;
    metaPrediction?: {
        convergenceForecast?: import('../types/metaPrediction').ConvergencePrediction;
        narrativeFormation?: import('../types/metaPrediction').NarrativeFormation;
        crossPlatformCorrelation?: import('../types/metaPrediction').CrossPlatformCorrelation;
        formationProbability: number; // 0-1
        predictedFormationTime?: Date; // When signals predicted to converge
    };
}

export interface CopyTradeOpportunity {
    tokenAddress: string;
    tokenSymbol: string;
    confidenceScore: number; // 0-100
    reasons: string[];
    sentimentSignals: {
        users: string[];
        averageSentiment: number;
        mentionFrequency: number;
    };
    tradingSignals: {
        users: string[];
        recentBuyVolume: number;
        recentSellVolume: number;
        netFlow: number;
    };
    recommendation: 'STRONG_BUY' | 'BUY' | 'WATCH' | 'AVOID' | 'SELL';
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
}

export interface OpportunityScore {
    tokenAddress: string;
    tokenSymbol: string;
    score: number; // 0-100
    breakdown: {
        sentiment: number;
        trading: number;
        market: number;
        correlation: number;
    };
    recommendation: 'STRONG_BUY' | 'BUY' | 'WATCH' | 'AVOID' | 'SELL';
}

export class CopyTradeOpportunityEngine {
    private sentimentService: SentimentAnalysisService;
    private monitoringService: BaseMonitoringService;
    private babylonIntegration: BabylonIntegration;
    private fathomService: FathomService;
    private metaPredictionEngine?: MetaPredictionEngine; // Optional - injected when available

    // Token symbol to address mapping cache - persisted to disk
    private tokenSymbolToAddress: Map<string, string> = new Map();
    private readonly SYMBOL_TO_ADDRESS_CACHE_FILE = path.join(process.cwd(), 'data', 'symbol_to_address_cache.json');

    constructor(
        sentimentService: SentimentAnalysisService,
        monitoringService: BaseMonitoringService,
        babylonIntegration: BabylonIntegration,
        fathomService: FathomService,
        metaPredictionEngine?: MetaPredictionEngine
    ) {
        this.sentimentService = sentimentService;
        this.monitoringService = monitoringService;
        this.babylonIntegration = babylonIntegration;
        this.fathomService = fathomService;
        this.metaPredictionEngine = metaPredictionEngine;
        this.loadSymbolToAddressCache();
    }

    /**
     * Set meta-prediction engine (allows late injection)
     */
    setMetaPredictionEngine(engine: MetaPredictionEngine): void {
        this.metaPredictionEngine = engine;
    }

    /**
     * Load symbol to address cache from disk
     */
    private loadSymbolToAddressCache(): void {
        try {
            if (fs.existsSync(this.SYMBOL_TO_ADDRESS_CACHE_FILE)) {
                const data = JSON.parse(fs.readFileSync(this.SYMBOL_TO_ADDRESS_CACHE_FILE, 'utf-8'));
                for (const [symbol, address] of Object.entries(data)) {
                    this.tokenSymbolToAddress.set(symbol.toUpperCase(), address as string);
                }
                console.log(`[CopyTradeOpportunityEngine] Loaded ${this.tokenSymbolToAddress.size} symbol-to-address mappings from disk`);
            }
        } catch (error: any) {
            console.error('[CopyTradeOpportunityEngine] Failed to load symbol-to-address cache:', error.message);
        }
    }

    /**
     * Save symbol to address cache to disk
     */
    private saveSymbolToAddressCache(): void {
        try {
            const dataDir = path.dirname(this.SYMBOL_TO_ADDRESS_CACHE_FILE);
            if (!fs.existsSync(dataDir)) {
                fs.mkdirSync(dataDir, { recursive: true });
            }
            const data = Object.fromEntries(this.tokenSymbolToAddress);
            fs.writeFileSync(this.SYMBOL_TO_ADDRESS_CACHE_FILE, JSON.stringify(data, null, 2));
        } catch (error: any) {
            console.error('[CopyTradeOpportunityEngine] Failed to save symbol-to-address cache:', error.message);
        }
    }

    /**
     * Get unified intelligence for a token with meta-predictions
     */
    async getTokenIntelligenceWithPrediction(tokenAddress: string): Promise<TokenIntelligence | null> {
        // This is now the default behavior - getTokenIntelligence includes predictions if engine is available
        return this.getTokenIntelligence(tokenAddress);
    }

    /**
     * Get unified intelligence for a token
     */
    async getTokenIntelligence(tokenAddress: string): Promise<TokenIntelligence | null> {
        try {
            // Normalize address
            const normalizedAddress = tokenAddress.toLowerCase();

            // Get token symbol (try to resolve from trades or use address)
            let tokenSymbol = this.getTokenSymbolFromTrades(normalizedAddress);
            if (!tokenSymbol) {
                tokenSymbol = normalizedAddress.slice(0, 10) + '...';
            }

            // Get all tracked users
            const targets = this.fathomService.getTargets();
            const usernames = await this.resolveTargetsToUsernames(targets);

            // Collect sentiment signals
            const sentimentSignals = await this.collectSentimentSignals(usernames, normalizedAddress, tokenSymbol);

            // Collect trading signals
            const tradingSignals = await this.collectTradingSignals(usernames, normalizedAddress);

            // Collect market signals
            const marketSignals = await this.collectMarketSignals(normalizedAddress, tokenSymbol);

            // Calculate correlations
            const correlation = this.calculateCorrelations(sentimentSignals, tradingSignals, marketSignals);

            // Generate recommendation
            const { recommendation, confidenceScore, riskLevel, reasoning } =
                this.generateRecommendation(sentimentSignals, tradingSignals, marketSignals, correlation);

            // Get base intelligence
            const baseIntelligence: TokenIntelligence = {
                tokenAddress: normalizedAddress,
                tokenSymbol,
                sentimentSignals,
                tradingSignals,
                marketSignals,
                correlation,
                recommendation,
                confidenceScore,
                riskLevel,
                reasoning
            };

            // Add meta-prediction if engine is available
            if (this.metaPredictionEngine) {
                try {
                    const platforms: ('farcaster' | 'discord' | 'telegram')[] = ['farcaster'];
                    // Add discord/telegram when collectors are active

                    const convergenceForecast = await this.metaPredictionEngine.predictSignalConvergence(
                        normalizedAddress,
                        platforms
                    );

                    const narrativeFormation = await this.metaPredictionEngine.detectNarrativeFormation(normalizedAddress);

                    const crossPlatformCorrelation = await this.metaPredictionEngine.analyzeCrossPlatformCorrelation(
                        normalizedAddress
                    );

                    const formationForecast = await this.metaPredictionEngine.forecastMetaFormation(normalizedAddress);

                    baseIntelligence.metaPrediction = {
                        convergenceForecast,
                        narrativeFormation: narrativeFormation || undefined,
                        crossPlatformCorrelation,
                        formationProbability: formationForecast.formationProbability,
                        predictedFormationTime: formationForecast.predictedFormationTime
                    };
                } catch (error: any) {
                    console.warn(`[CopyTradeOpportunityEngine] Failed to add meta-prediction for ${normalizedAddress}:`, error.message);
                    // Continue without meta-prediction
                }
            }

            return baseIntelligence;
        } catch (error: any) {
            console.error(`[CopyTradeOpportunityEngine] Failed to get token intelligence:`, error.message);
            return null;
        }
    }

    /**
     * Get intelligence for a market
     */
    async getMarketIntelligence(marketId: string): Promise<TokenIntelligence | null> {
        const mapping = this.babylonIntegration.getMarketTokenMapping(marketId);
        if (!mapping || !mapping.tokenAddress) {
            return null;
        }

        return this.getTokenIntelligence(mapping.tokenAddress);
    }

    /**
     * Get top opportunities
     */
    async getTopOpportunities(options: {
        minConfidence?: number;
        maxRisk?: 'LOW' | 'MEDIUM' | 'HIGH';
        limit?: number;
    }): Promise<CopyTradeOpportunity[]> {
        const minConfidence = options.minConfidence || 70;
        const maxRisk = options.maxRisk || 'HIGH';
        const limit = options.limit || 10;

        // Get all unique tokens from sentiment and trading
        const tokenSet = new Set<string>();

        // From sentiment
        const targets = this.fathomService.getTargets();
        const usernames = await this.resolveTargetsToUsernames(targets);
        for (const username of usernames) {
            const insights = await this.sentimentService.getUserInsights(username);
            if (insights?.tokenMentions) {
                for (const symbol of Object.keys(insights.tokenMentions)) {
                    // Try to resolve symbol to address
                    const address = this.tokenSymbolToAddress.get(symbol) || symbol;
                    if (address.match(/^0x[a-f0-9]{40}$/i)) {
                        tokenSet.add(address.toLowerCase());
                    }
                }
            }
        }

        // From trades
        for (const username of usernames) {
            const trades = this.monitoringService.getUserTrades(username);
            for (const trade of trades) {
                tokenSet.add(trade.tokenAddress);
            }
        }

        // Score each token
        const opportunities: CopyTradeOpportunity[] = [];
        for (const tokenAddress of tokenSet) {
            const intelligence = await this.getTokenIntelligence(tokenAddress);
            if (!intelligence) continue;

            if (intelligence.confidenceScore >= minConfidence) {
                const riskOrder = { 'LOW': 1, 'MEDIUM': 2, 'HIGH': 3 };
                if (riskOrder[intelligence.riskLevel] <= riskOrder[maxRisk]) {
                    opportunities.push({
                        tokenAddress: intelligence.tokenAddress,
                        tokenSymbol: intelligence.tokenSymbol,
                        confidenceScore: intelligence.confidenceScore,
                        reasons: this.extractReasons(intelligence),
                        sentimentSignals: {
                            users: intelligence.sentimentSignals.users,
                            averageSentiment: intelligence.sentimentSignals.averageSentiment,
                            mentionFrequency: intelligence.sentimentSignals.mentionFrequency
                        },
                        tradingSignals: {
                            users: intelligence.tradingSignals.users,
                            recentBuyVolume: intelligence.tradingSignals.recentBuyVolume,
                            recentSellVolume: intelligence.tradingSignals.recentSellVolume,
                            netFlow: intelligence.tradingSignals.netFlow
                        },
                        recommendation: intelligence.recommendation,
                        riskLevel: intelligence.riskLevel
                    });
                }
            }
        }

        // Sort by confidence and return top N
        return opportunities
            .sort((a, b) => b.confidenceScore - a.confidenceScore)
            .slice(0, limit);
    }

    /**
     * Score a specific opportunity
     */
    async scoreOpportunity(tokenAddress: string): Promise<OpportunityScore> {
        const intelligence = await this.getTokenIntelligence(tokenAddress);
        if (!intelligence) {
            return {
                tokenAddress,
                tokenSymbol: tokenAddress.slice(0, 10) + '...',
                score: 0,
                breakdown: { sentiment: 0, trading: 0, market: 0, correlation: 0 },
                recommendation: 'AVOID'
            };
        }

        return {
            tokenAddress: intelligence.tokenAddress,
            tokenSymbol: intelligence.tokenSymbol,
            score: intelligence.confidenceScore,
            breakdown: {
                sentiment: intelligence.sentimentSignals.averageSentiment * 100,
                trading: Math.min(100, (intelligence.tradingSignals.netFlow / 1000) * 10), // Scale net flow
                market: intelligence.marketSignals.averageMarketPrice * 100,
                correlation: intelligence.correlation.overallAlignment
            },
            recommendation: intelligence.recommendation
        };
    }

    // Private helper methods

    private async resolveTargetsToUsernames(targets: (string | number)[]): Promise<string[]> {
        const usernames: string[] = [];
        for (const target of targets) {
            if (typeof target === 'string' && !target.match(/^\d+$/)) {
                // Already a username
                usernames.push(target);
            } else {
                // FID or numeric string - try to resolve
                const wallets = await IdentityService.resolveFidToWallets(target);
                if (wallets.length > 0) {
                    // Try to get username from first wallet
                    const identity = await IdentityService.resolveWalletToUser(wallets[0]);
                    if (identity) {
                        usernames.push(identity.username);
                    }
                }
            }
        }
        return usernames;
    }

    /**
     * Identify primary curator from token intelligence
     * Returns the most active user (by mention count or trade volume)
     */
    async identifyPrimaryCurator(intelligence: TokenIntelligence): Promise<{
        wallet: string;
        username?: string;
    } | null> {
        try {
            // Get all tracked users
            const targets = this.fathomService.getTargets();
            const usernames = await this.resolveTargetsToUsernames(targets);

            // Find user with highest activity
            let maxActivity = 0;
            let primaryUsername: string | null = null;

            // Check sentiment signals
            for (const username of intelligence.sentimentSignals.users) {
                const insights = await this.sentimentService.getUserInsights(username);
                if (insights?.tokenMentions) {
                    // Find mentions for this token
                    for (const [symbol, mention] of Object.entries(insights.tokenMentions)) {
                        if (mention.count > maxActivity) {
                            maxActivity = mention.count;
                            primaryUsername = username;
                        }
                    }
                }
            }

            // Check trading signals (volume-based)
            for (const username of intelligence.tradingSignals.users) {
                const trades = this.monitoringService.getUserTrades(username);
                const tokenTrades = trades.filter(t =>
                    t.tokenAddress.toLowerCase() === intelligence.tokenAddress.toLowerCase()
                );
                const totalVolume = tokenTrades.reduce((sum, t) => sum + t.amountUSD, 0);

                if (totalVolume > maxActivity) {
                    maxActivity = totalVolume;
                    primaryUsername = username;
                }
            }

            if (!primaryUsername) {
                return null;
            }

            // Resolve username to wallet
            const wallets = await IdentityService.resolveFidToWallets(primaryUsername);
            if (wallets.length > 0) {
                return {
                    wallet: wallets[0],
                    username: primaryUsername
                };
            }

            return null;
        } catch (error: any) {
            console.error(`[CopyTradeOpportunityEngine] Failed to identify primary curator:`, error.message);
            return null;
        }
    }

    private getTokenSymbolFromTrades(tokenAddress: string): string {
        // Check all trades to find symbol for this address
        const targets = this.fathomService.getTargets();
        // This is a simplified lookup - in production would cache better
        return 'UNKNOWN';
    }

    private async collectSentimentSignals(
        usernames: string[],
        tokenAddress: string,
        tokenSymbol: string
    ): Promise<TokenIntelligence['sentimentSignals']> {
        const users: string[] = [];
        const sentiments: number[] = [];
        let totalMentions = 0;
        let bullishMentions = 0;
        const mentionTimestamps: number[] = [];

        for (const username of usernames) {
            const insights = await this.sentimentService.getUserInsights(username);
            if (!insights?.tokenMentions) continue;

            // Check if user mentions this token (by symbol or address)
            for (const [symbol, mention] of Object.entries(insights.tokenMentions)) {
                if (symbol.toUpperCase() === tokenSymbol.toUpperCase() ||
                    mention.tokenAddress?.toLowerCase() === tokenAddress) {
                    users.push(username);
                    totalMentions += mention.count;
                    sentiments.push(mention.averageSentimentScore);

                    if (mention.sentiment === 'BULLISH') {
                        bullishMentions += mention.count;
                    }

                    // Track timestamps
                    mentionTimestamps.push(new Date(mention.firstMentioned).getTime());
                    mentionTimestamps.push(new Date(mention.lastMentioned).getTime());

                    // Cache symbol to address mapping and persist to disk
                    if (mention.tokenAddress) {
                        this.tokenSymbolToAddress.set(symbol.toUpperCase(), mention.tokenAddress.toLowerCase());
                        this.saveSymbolToAddressCache();
                    }
                }
            }
        }

        // Calculate average sentiment
        const averageSentiment = sentiments.length > 0
            ? sentiments.reduce((sum, s) => sum + s, 0) / sentiments.length
            : 0.5;

        // Calculate bullish ratio
        const bullishRatio = totalMentions > 0 ? bullishMentions / totalMentions : 0;

        // Determine recent trend
        let recentTrend: 'INCREASING' | 'DECREASING' | 'STABLE' = 'STABLE';
        if (mentionTimestamps.length >= 2) {
            const sorted = mentionTimestamps.sort((a, b) => b - a);
            const recent = sorted.slice(0, Math.floor(sorted.length / 2));
            const older = sorted.slice(Math.floor(sorted.length / 2));
            const recentAvg = recent.reduce((sum, t) => sum + t, 0) / recent.length;
            const olderAvg = older.reduce((sum, t) => sum + t, 0) / older.length;

            if (recentAvg > olderAvg * 1.1) recentTrend = 'INCREASING';
            else if (recentAvg < olderAvg * 0.9) recentTrend = 'DECREASING';
        }

        return {
            users: [...new Set(users)],
            averageSentiment,
            mentionFrequency: totalMentions,
            bullishRatio,
            recentTrend
        };
    }

    private async collectTradingSignals(
        usernames: string[],
        tokenAddress: string
    ): Promise<TokenIntelligence['tradingSignals']> {
        const users: string[] = [];
        let recentBuyVolume = 0;
        let recentSellVolume = 0;
        const tradeTimestamps: number[] = [];
        const tradeSizes: number[] = [];

        const now = Date.now();
        const oneDayAgo = now - (24 * 60 * 60 * 1000);

        for (const username of usernames) {
            const trades = this.monitoringService.getUserTrades(username);
            const tokenTrades = trades.filter(t =>
                t.tokenAddress.toLowerCase() === tokenAddress
            );

            if (tokenTrades.length > 0) {
                users.push(username);

                for (const trade of tokenTrades) {
                    tradeTimestamps.push(trade.timestamp);
                    tradeSizes.push(trade.amountUSD);

                    // Recent trades (last 24h)
                    if (trade.timestamp >= oneDayAgo) {
                        if (trade.action === 'BUY') {
                            recentBuyVolume += trade.amountUSD;
                        } else {
                            recentSellVolume += trade.amountUSD;
                        }
                    }
                }
            }
        }

        const netFlow = recentBuyVolume - recentSellVolume;
        const tradeFrequency = tradeTimestamps.length > 0
            ? tradeTimestamps.length / Math.max(1, (now - Math.min(...tradeTimestamps)) / (24 * 60 * 60 * 1000))
            : 0;
        const averageTradeSize = tradeSizes.length > 0
            ? tradeSizes.reduce((sum, s) => sum + s, 0) / tradeSizes.length
            : 0;

        return {
            users: [...new Set(users)],
            recentBuyVolume,
            recentSellVolume,
            netFlow,
            tradeFrequency,
            averageTradeSize
        };
    }

    private async collectMarketSignals(
        tokenAddress: string,
        tokenSymbol: string
    ): Promise<TokenIntelligence['marketSignals']> {
        const markets: string[] = [];
        const marketPrices: number[] = [];
        let totalVolume = 0;

        // Get all market mappings
        const allMappings = this.babylonIntegration.getAllMarketTokenMappings();

        for (const mapping of allMappings) {
            if (mapping.tokenAddress?.toLowerCase() === tokenAddress ||
                mapping.tokenSymbol?.toUpperCase() === tokenSymbol.toUpperCase()) {
                markets.push(mapping.marketId);

                // Get market data (would need to fetch from BabylonIntegration)
                // For now, use a placeholder - would need to integrate with getMarkets()
                marketPrices.push(0.5); // Placeholder
                totalVolume += 1000; // Placeholder
            }
        }

        const averageMarketPrice = marketPrices.length > 0
            ? marketPrices.reduce((sum, p) => sum + p, 0) / marketPrices.length
            : 0.5;

        // Determine price trend (placeholder - would need historical data)
        const priceTrend: 'INCREASING' | 'DECREASING' | 'STABLE' = 'STABLE';

        return {
            markets,
            averageMarketPrice,
            marketVolume: totalVolume,
            marketConfidence: markets.length > 0 ? 0.7 : 0, // Placeholder
            priceTrend
        };
    }

    private calculateCorrelations(
        sentiment: TokenIntelligence['sentimentSignals'],
        trading: TokenIntelligence['tradingSignals'],
        market: TokenIntelligence['marketSignals']
    ): TokenIntelligence['correlation'] {
        // Sentiment ↔ Trading correlation
        const sentimentUsers = new Set(sentiment.users);
        const tradingUsers = new Set(trading.users);
        const usersWhoDoBoth = [...sentimentUsers].filter(u => tradingUsers.has(u));
        const sentimentTradingCorrelation = Math.max(sentimentUsers.size, tradingUsers.size) > 0
            ? usersWhoDoBoth.length / Math.max(sentimentUsers.size, tradingUsers.size)
            : 0;

        // Sentiment ↔ Market correlation
        // Compare sentiment score with market price
        const sentimentMarketCorrelation = Math.abs(sentiment.averageSentiment - market.averageMarketPrice) < 0.3
            ? 1 - Math.abs(sentiment.averageSentiment - market.averageMarketPrice) / 0.3
            : 0;

        // Trading ↔ Market correlation
        // If net flow is positive and market is bullish (>0.5), or vice versa
        const tradingDirection = trading.netFlow > 0 ? 1 : trading.netFlow < 0 ? -1 : 0;
        const marketDirection = market.averageMarketPrice > 0.5 ? 1 : market.averageMarketPrice < 0.5 ? -1 : 0;
        const tradingMarketCorrelation = tradingDirection === marketDirection && tradingDirection !== 0
            ? 0.8
            : tradingDirection === 0 || marketDirection === 0
            ? 0.5
            : 0.2;

        // Overall alignment (weighted average)
        const overallAlignment = (
            sentimentTradingCorrelation * 0.4 +
            sentimentMarketCorrelation * 0.3 +
            tradingMarketCorrelation * 0.3
        ) * 100;

        return {
            sentimentTradingCorrelation,
            sentimentMarketCorrelation,
            tradingMarketCorrelation,
            overallAlignment
        };
    }

    private generateRecommendation(
        sentiment: TokenIntelligence['sentimentSignals'],
        trading: TokenIntelligence['tradingSignals'],
        market: TokenIntelligence['marketSignals'],
        correlation: TokenIntelligence['correlation']
    ): {
        recommendation: TokenIntelligence['recommendation'];
        confidenceScore: number;
        riskLevel: TokenIntelligence['riskLevel'];
        reasoning: string;
    } {
        // Calculate base score from signals
        let score = 50; // Start neutral

        // Sentiment contribution (0-30 points)
        const sentimentScore = (sentiment.averageSentiment - 0.5) * 60; // -30 to +30
        score += sentimentScore * 0.5; // Weighted

        // Trading contribution (0-25 points)
        const tradingScore = Math.sign(trading.netFlow) * Math.min(Math.abs(trading.netFlow) / 10000, 25);
        score += tradingScore;

        // Market contribution (0-20 points)
        const marketScore = (market.averageMarketPrice - 0.5) * 40; // -20 to +20
        score += marketScore * 0.5; // Weighted

        // Correlation bonus (0-15 points)
        const correlationBonus = (correlation.overallAlignment / 100) * 15;
        score += correlationBonus;

        // Clamp score
        score = Math.max(0, Math.min(100, score));

        // Determine recommendation
        let recommendation: TokenIntelligence['recommendation'];
        if (score >= 80) recommendation = 'STRONG_BUY';
        else if (score >= 60) recommendation = 'BUY';
        else if (score >= 40) recommendation = 'WATCH';
        else if (score >= 20) recommendation = 'AVOID';
        else recommendation = 'SELL';

        // Determine risk level
        let riskLevel: TokenIntelligence['riskLevel'];
        const volatility = Math.abs(sentiment.averageSentiment - 0.5) + Math.abs(trading.netFlow) / 10000;
        if (volatility < 0.2 && correlation.overallAlignment > 70) riskLevel = 'LOW';
        else if (volatility < 0.5) riskLevel = 'MEDIUM';
        else riskLevel = 'HIGH';

        // Generate reasoning
        const reasons: string[] = [];
        if (sentiment.averageSentiment > 0.6) reasons.push(`Bullish sentiment (${(sentiment.averageSentiment * 100).toFixed(0)}%)`);
        if (trading.netFlow > 0) reasons.push(`Positive trading flow (+$${trading.netFlow.toFixed(0)})`);
        if (market.averageMarketPrice > 0.6) reasons.push(`Market bullish (${(market.averageMarketPrice * 100).toFixed(0)}%)`);
        if (correlation.overallAlignment > 70) reasons.push(`High signal alignment (${correlation.overallAlignment.toFixed(0)}%)`);

        const reasoning = reasons.length > 0
            ? reasons.join('. ')
            : 'Mixed or neutral signals';

        return {
            recommendation,
            confidenceScore: Math.round(score),
            riskLevel,
            reasoning
        };
    }

    private extractReasons(intelligence: TokenIntelligence): string[] {
        const reasons: string[] = [];

        if (intelligence.sentimentSignals.users.length > 0) {
            reasons.push(`${intelligence.sentimentSignals.users.length} users mention this token`);
        }
        if (intelligence.tradingSignals.users.length > 0) {
            reasons.push(`${intelligence.tradingSignals.users.length} users actively trading`);
        }
        if (intelligence.marketSignals.markets.length > 0) {
            reasons.push(`${intelligence.marketSignals.markets.length} related prediction markets`);
        }
        if (intelligence.correlation.overallAlignment > 70) {
            reasons.push(`High signal alignment (${intelligence.correlation.overallAlignment.toFixed(0)}%)`);
        }

        return reasons;
    }
}

