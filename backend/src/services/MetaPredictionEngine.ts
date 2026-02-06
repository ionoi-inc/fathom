import { CopyTradeOpportunityEngine, TokenIntelligence } from './CopyTradeOpportunityEngine';
import { SentimentAnalysisService } from './SentimentAnalysisService';
import {
    ConvergencePrediction,
    NarrativeFormation,
    CrossPlatformCorrelation,
    MetaFormationForecast
} from '../types/metaPrediction';

export class MetaPredictionEngine {
    private copyTradeEngine: CopyTradeOpportunityEngine;
    private sentimentService: SentimentAnalysisService;

    constructor(
        copyTradeEngine: CopyTradeOpportunityEngine,
        sentimentService: SentimentAnalysisService
    ) {
        this.copyTradeEngine = copyTradeEngine;
        this.sentimentService = sentimentService;
    }

    /**
     * Predict when signals will converge across platforms
     */
    async predictSignalConvergence(
        tokenAddress: string,
        platforms: ('farcaster' | 'discord' | 'telegram')[]
    ): Promise<ConvergencePrediction> {
        try {
            // Get current token intelligence
            const intelligence = await this.copyTradeEngine.getTokenIntelligence(tokenAddress);
            if (!intelligence) {
                throw new Error(`No intelligence found for token ${tokenAddress}`);
            }

            // Get cross-platform correlation
            const correlation = await this.analyzeCrossPlatformCorrelation(tokenAddress);

            // Calculate current alignment
            const currentAlignment = correlation.overallAlignment;

            // Temporal pattern analysis - track signal velocity
            const sentimentVelocity = this.calculateSentimentVelocity(intelligence);
            const tradingVelocity = this.calculateTradingVelocity(intelligence);

            // Predict future alignment based on velocity and trends
            const predictedAlignment = this.forecastAlignment(
                currentAlignment,
                sentimentVelocity,
                tradingVelocity,
                correlation
            );

            // Calculate convergence probability
            const convergenceProbability = this.calculateConvergenceProbability(
                currentAlignment,
                predictedAlignment,
                sentimentVelocity,
                tradingVelocity
            );

            // Estimate convergence time based on velocity
            const predictedConvergenceTime = this.estimateConvergenceTime(
                currentAlignment,
                predictedAlignment,
                sentimentVelocity,
                tradingVelocity
            );

            // Calculate confidence
            const confidence = this.calculateConfidence(
                intelligence.confidenceScore,
                convergenceProbability,
                correlation
            );

            // Generate reasoning
            const reasoning = this.generateConvergenceReasoning(
                intelligence,
                correlation,
                sentimentVelocity,
                tradingVelocity,
                predictedAlignment
            );

            return {
                tokenAddress,
                tokenSymbol: intelligence.tokenSymbol,
                platforms,
                currentAlignment,
                predictedAlignment,
                convergenceProbability,
                predictedConvergenceTime,
                confidence,
                reasoning
            };
        } catch (error: any) {
            console.error(`[MetaPredictionEngine] Failed to predict convergence for ${tokenAddress}:`, error.message);
            throw error;
        }
    }

    /**
     * Detect emerging narratives
     */
    async detectNarrativeFormation(
        tokenAddress: string,
        timeWindow: number = 24 // hours
    ): Promise<NarrativeFormation | null> {
        try {
            const intelligence = await this.copyTradeEngine.getTokenIntelligence(tokenAddress);
            if (!intelligence) {
                return null;
            }

            // Check if narrative is forming across platforms
            const platforms: string[] = [];
            if (intelligence.sentimentSignals.users.length > 0) platforms.push('farcaster');
            // Discord and Telegram would be added here when collectors are active

            if (platforms.length < 2) {
                return null; // Need at least 2 platforms for narrative formation
            }

            // Calculate formation strength based on sentiment alignment
            const formationStrength = this.calculateFormationStrength(intelligence);

            // Calculate velocity (how fast narrative is spreading)
            const velocity = this.calculateNarrativeVelocity(intelligence);

            // Determine if this is an early signal
            const earlySignal = this.isEarlySignal(intelligence, formationStrength);

            // Generate narrative description
            const narrative = this.generateNarrativeDescription(intelligence);

            return {
                tokenAddress,
                tokenSymbol: intelligence.tokenSymbol,
                narrative,
                platforms,
                formationStrength,
                velocity,
                earlySignal,
                detectedAt: new Date()
            };
        } catch (error: any) {
            console.error(`[MetaPredictionEngine] Failed to detect narrative for ${tokenAddress}:`, error.message);
            return null;
        }
    }

    /**
     * Analyze cross-platform correlation
     */
    async analyzeCrossPlatformCorrelation(
        tokenAddress: string
    ): Promise<CrossPlatformCorrelation> {
        try {
            const intelligence = await this.copyTradeEngine.getTokenIntelligence(tokenAddress);
            if (!intelligence) {
                throw new Error(`No intelligence found for token ${tokenAddress}`);
            }

            // For now, use placeholder correlations based on sentiment/trading alignment
            // When Discord/Telegram collectors are active, this will use real multi-platform data
            const multiPlatformSentiment = await this.sentimentService.getMultiPlatformSentiment(
                intelligence.sentimentSignals.users[0] || 'unknown'
            );

            // Calculate correlations based on sentiment alignment
            const sentimentScore = intelligence.sentimentSignals.averageSentiment;
            const tradingDirection = intelligence.tradingSignals.netFlow > 0 ? 1 : -1;

            // Placeholder correlations - will be enhanced with real multi-platform data
            const farcasterDiscord = 0.6; // Placeholder
            const farcasterTelegram = 0.55; // Placeholder
            const discordTelegram = 0.5; // Placeholder

            // Determine trends based on recent changes
            const trends = {
                farcasterDiscord: this.calculateTrend(intelligence, 'farcaster', 'discord'),
                farcasterTelegram: this.calculateTrend(intelligence, 'farcaster', 'telegram'),
                discordTelegram: this.calculateTrend(intelligence, 'discord', 'telegram')
            };

            // Calculate overall alignment
            const overallAlignment = (farcasterDiscord + farcasterTelegram + discordTelegram) / 3;

            return {
                tokenAddress,
                tokenSymbol: intelligence.tokenSymbol,
                farcasterDiscord,
                farcasterTelegram,
                discordTelegram,
                overallAlignment,
                trends
            };
        } catch (error: any) {
            console.error(`[MetaPredictionEngine] Failed to analyze correlation for ${tokenAddress}:`, error.message);
            throw error;
        }
    }

    /**
     * Forecast meta-formation probability
     */
    async forecastMetaFormation(
        tokenAddress: string,
        predictionHorizon: number = 24 // hours ahead
    ): Promise<MetaFormationForecast> {
        try {
            const intelligence = await this.copyTradeEngine.getTokenIntelligence(tokenAddress);
            if (!intelligence) {
                throw new Error(`No intelligence found for token ${tokenAddress}`);
            }

            // Calculate velocities
            const sentimentVelocity = this.calculateSentimentVelocity(intelligence);
            const tradingVelocity = this.calculateTradingVelocity(intelligence);
            const marketVelocity = this.calculateMarketVelocity(intelligence);

            // Calculate narrative strength
            const narrativeStrength = this.calculateNarrativeStrength(intelligence);

            // Forecast formation probability
            const formationProbability = this.calculateFormationProbability(
                sentimentVelocity,
                tradingVelocity,
                marketVelocity,
                narrativeStrength,
                predictionHorizon
            );

            // Predict formation time
            const predictedFormationTime = this.predictFormationTime(
                formationProbability,
                sentimentVelocity,
                tradingVelocity,
                predictionHorizon
            );

            // Calculate confidence
            const confidence = this.calculateForecastConfidence(
                intelligence.confidenceScore,
                formationProbability,
                sentimentVelocity,
                tradingVelocity
            );

            return {
                tokenAddress,
                tokenSymbol: intelligence.tokenSymbol,
                formationProbability,
                predictedFormationTime,
                forecastHorizon: predictionHorizon,
                factors: {
                    sentimentVelocity,
                    tradingVelocity,
                    marketVelocity,
                    narrativeStrength
                },
                confidence
            };
        } catch (error: any) {
            console.error(`[MetaPredictionEngine] Failed to forecast meta-formation for ${tokenAddress}:`, error.message);
            throw error;
        }
    }

    // Helper methods

    private calculateSentimentVelocity(intelligence: TokenIntelligence): number {
        // Track sentiment change rate (0-1 scale)
        const sentimentChange = intelligence.sentimentSignals.recentTrend === 'INCREASING' ? 0.1 :
            intelligence.sentimentSignals.recentTrend === 'DECREASING' ? -0.1 : 0;
        return Math.max(0, Math.min(1, 0.5 + sentimentChange));
    }

    private calculateTradingVelocity(intelligence: TokenIntelligence): number {
        // Normalize net flow to 0-1 scale
        const normalizedFlow = Math.min(Math.abs(intelligence.tradingSignals.netFlow) / 10000, 1);
        return normalizedFlow;
    }

    private calculateMarketVelocity(intelligence: TokenIntelligence): number {
        // Track market price trend velocity
        const marketTrend = intelligence.marketSignals.priceTrend === 'INCREASING' ? 0.1 :
            intelligence.marketSignals.priceTrend === 'DECREASING' ? -0.1 : 0;
        return Math.max(0, Math.min(1, 0.5 + marketTrend));
    }

    private calculateNarrativeStrength(intelligence: TokenIntelligence): number {
        // Combine sentiment, trading, and market signals
        const sentimentWeight = intelligence.sentimentSignals.averageSentiment;
        const tradingWeight = intelligence.tradingSignals.netFlow > 0 ? 0.6 : 0.4;
        const marketWeight = intelligence.marketSignals.averageMarketPrice;
        const correlationWeight = intelligence.correlation.overallAlignment / 100;

        return (sentimentWeight * 0.3 + tradingWeight * 0.3 + marketWeight * 0.2 + correlationWeight * 0.2);
    }

    private forecastAlignment(
        currentAlignment: number,
        sentimentVelocity: number,
        tradingVelocity: number,
        correlation: CrossPlatformCorrelation
    ): number {
        // Predict future alignment based on velocity
        const velocityBoost = (sentimentVelocity + tradingVelocity) / 2;
        const trendBoost = correlation.trends.farcasterDiscord === 'INCREASING' ? 0.1 :
            correlation.trends.farcasterDiscord === 'DECREASING' ? -0.1 : 0;

        const predicted = currentAlignment + (velocityBoost * 0.2) + trendBoost;
        return Math.max(0, Math.min(1, predicted));
    }

    private calculateConvergenceProbability(
        currentAlignment: number,
        predictedAlignment: number,
        sentimentVelocity: number,
        tradingVelocity: number
    ): number {
        // Higher probability if:
        // 1. Predicted alignment is higher than current
        // 2. Velocity is positive
        // 3. Alignment is moving in right direction
        const alignmentGap = predictedAlignment - currentAlignment;
        const velocityScore = (sentimentVelocity + tradingVelocity) / 2;

        let probability = 0.5;
        if (alignmentGap > 0) {
            probability += alignmentGap * 0.5;
        }
        probability += velocityScore * 0.3;

        return Math.max(0, Math.min(1, probability));
    }

    private estimateConvergenceTime(
        currentAlignment: number,
        predictedAlignment: number,
        sentimentVelocity: number,
        tradingVelocity: number
    ): Date | undefined {
        const alignmentGap = predictedAlignment - currentAlignment;
        if (alignmentGap <= 0) {
            return undefined; // Not converging
        }

        const avgVelocity = (sentimentVelocity + tradingVelocity) / 2;
        if (avgVelocity <= 0) {
            return undefined; // No velocity
        }

        // Estimate hours to convergence based on gap and velocity
        const hoursToConvergence = alignmentGap / avgVelocity * 12; // Scale factor

        return new Date(Date.now() + hoursToConvergence * 60 * 60 * 1000);
    }

    private calculateConfidence(
        intelligenceConfidence: number,
        convergenceProbability: number,
        correlation: CrossPlatformCorrelation
    ): number {
        // Combine factors for confidence score
        const baseConfidence = intelligenceConfidence * 0.6;
        const probabilityConfidence = convergenceProbability * 100 * 0.3;
        const correlationConfidence = correlation.overallAlignment * 0.1;

        return Math.round(baseConfidence + probabilityConfidence + correlationConfidence);
    }

    private calculateFormationStrength(intelligence: TokenIntelligence): number {
        return this.calculateNarrativeStrength(intelligence);
    }

    private calculateNarrativeVelocity(intelligence: TokenIntelligence): number {
        const sentimentVel = this.calculateSentimentVelocity(intelligence);
        const tradingVel = this.calculateTradingVelocity(intelligence);
        return (sentimentVel + tradingVel) / 2;
    }

    private isEarlySignal(intelligence: TokenIntelligence, formationStrength: number): boolean {
        // Early signal if strength is building but not yet high
        return formationStrength > 0.3 && formationStrength < 0.7 &&
            intelligence.sentimentSignals.mentionFrequency < 10;
    }

    private generateNarrativeDescription(intelligence: TokenIntelligence): string {
        const factors: string[] = [];
        if (intelligence.sentimentSignals.bullishRatio > 0.6) {
            factors.push('Bullish sentiment');
        }
        if (intelligence.tradingSignals.netFlow > 0) {
            factors.push('Positive trading flow');
        }
        if (intelligence.correlation.overallAlignment > 70) {
            factors.push('High signal alignment');
        }

        return factors.length > 0
            ? `Emerging narrative around ${intelligence.tokenSymbol}: ${factors.join(', ')}`
            : `Early signals forming for ${intelligence.tokenSymbol}`;
    }

    private calculateTrend(
        intelligence: TokenIntelligence,
        platform1: string,
        platform2: string
    ): 'INCREASING' | 'DECREASING' | 'STABLE' {
        // Placeholder - will use real multi-platform data when collectors are active
        // For now, base on sentiment trend
        if (intelligence.sentimentSignals.recentTrend === 'INCREASING') {
            return 'INCREASING';
        } else if (intelligence.sentimentSignals.recentTrend === 'DECREASING') {
            return 'DECREASING';
        }
        return 'STABLE';
    }

    private calculateFormationProbability(
        sentimentVelocity: number,
        tradingVelocity: number,
        marketVelocity: number,
        narrativeStrength: number,
        horizon: number
    ): number {
        // Weight factors based on velocity and strength
        const velocityScore = (sentimentVelocity + tradingVelocity + marketVelocity) / 3;
        const strengthScore = narrativeStrength;

        // Scale based on horizon (shorter horizons = higher probability if factors align)
        const horizonScale = horizon <= 12 ? 1.2 : horizon <= 24 ? 1.0 : 0.8;

        let probability = (velocityScore * 0.5 + strengthScore * 0.5) * horizonScale;
        return Math.max(0, Math.min(1, probability));
    }

    private predictFormationTime(
        formationProbability: number,
        sentimentVelocity: number,
        tradingVelocity: number,
        horizon: number
    ): Date | undefined {
        if (formationProbability < 0.5) {
            return undefined;
        }

        const avgVelocity = (sentimentVelocity + tradingVelocity) / 2;
        const hoursToFormation = horizon / (1 + avgVelocity);

        return new Date(Date.now() + hoursToFormation * 60 * 60 * 1000);
    }

    private calculateForecastConfidence(
        intelligenceConfidence: number,
        formationProbability: number,
        sentimentVelocity: number,
        tradingVelocity: number
    ): number {
        const baseConfidence = intelligenceConfidence * 0.7;
        const probabilityConfidence = formationProbability * 100 * 0.2;
        const velocityConfidence = ((sentimentVelocity + tradingVelocity) / 2) * 100 * 0.1;

        return Math.round(baseConfidence + probabilityConfidence + velocityConfidence);
    }

    private generateConvergenceReasoning(
        intelligence: TokenIntelligence,
        correlation: CrossPlatformCorrelation,
        sentimentVelocity: number,
        tradingVelocity: number,
        predictedAlignment: number
    ): string {
        const reasons: string[] = [];

        if (predictedAlignment > intelligence.correlation.overallAlignment / 100) {
            reasons.push(`Alignment increasing from ${(intelligence.correlation.overallAlignment).toFixed(0)}% to ${(predictedAlignment * 100).toFixed(0)}%`);
        }

        if (sentimentVelocity > 0.6) {
            reasons.push('Strong sentiment velocity');
        }

        if (tradingVelocity > 0.6) {
            reasons.push('High trading activity');
        }

        if (correlation.trends.farcasterDiscord === 'INCREASING') {
            reasons.push('Farcaster-Discord correlation increasing');
        }

        return reasons.length > 0 ? reasons.join('. ') : 'Moderate convergence signals';
    }
}
