import { CopyTradeOpportunityEngine, TokenIntelligence, CopyTradeOpportunity } from './CopyTradeOpportunityEngine';
import { BabylonIntegration, BabylonMarket } from './BabylonIntegration';

export interface MarketIntelligence {
    marketId: string;
    market: BabylonMarket;
    tokenIntelligence: TokenIntelligence | null;
    agentDecision: {
        outcome: 'YES' | 'NO';
        confidence: number;
        reasoning: string;
    } | null;
}

export interface AgentDecision {
    marketId: string;
    marketQuestion: string;
    outcome: 'YES' | 'NO';
    confidence: number; // 0-100
    reasoning: string;
    intelligence: TokenIntelligence | null;
    probabilityBreakdown: {
        sentiment: number;
        trading: number;
        market: number;
        correlation: number;
        technical: number;
        final: number;
    };
}

export class IntelligenceService {
    private opportunityEngine: CopyTradeOpportunityEngine;
    private babylonIntegration: BabylonIntegration;

    constructor(
        opportunityEngine: CopyTradeOpportunityEngine,
        babylonIntegration: BabylonIntegration
    ) {
        this.opportunityEngine = opportunityEngine;
        this.babylonIntegration = babylonIntegration;
    }

    /**
     * Get unified intelligence for a token
     */
    async getTokenIntelligence(tokenAddress: string): Promise<TokenIntelligence | null> {
        return this.opportunityEngine.getTokenIntelligence(tokenAddress);
    }

    /**
     * Get intelligence for a market
     */
    async getMarketIntelligence(marketId: string): Promise<MarketIntelligence | null> {
        try {
            // Get market data
            const markets = await this.babylonIntegration.getMarkets(100);
            const market = markets.find(m => m.id === marketId);

            if (!market) {
                return null;
            }

            // Get token intelligence
            const tokenIntelligence = await this.opportunityEngine.getMarketIntelligence(marketId);

            // Get agent decision (would need to calculate or fetch from history)
            const agentDecision = await this.getAgentDecisionForMarket(marketId);

            return {
                marketId,
                market,
                tokenIntelligence,
                agentDecision: agentDecision ? {
                    outcome: agentDecision.outcome,
                    confidence: agentDecision.confidence,
                    reasoning: agentDecision.reasoning
                } : null
            };
        } catch (error: any) {
            console.error(`[IntelligenceService] Failed to get market intelligence:`, error.message);
            return null;
        }
    }

    /**
     * Get top opportunities
     */
    async getTopOpportunities(options: {
        minConfidence?: number;
        maxRisk?: 'LOW' | 'MEDIUM' | 'HIGH';
        limit?: number;
    }): Promise<CopyTradeOpportunity[]> {
        return this.opportunityEngine.getTopOpportunities(options);
    }

    /**
     * Get agent decision for a market
     */
    async getAgentDecision(marketId: string): Promise<AgentDecision | null> {
        return this.getAgentDecisionForMarket(marketId);
    }

    /**
     * Internal method to get agent decision
     */
    private async getAgentDecisionForMarket(marketId: string): Promise<AgentDecision | null> {
        try {
            // Get market
            const markets = await this.babylonIntegration.getMarkets(100);
            const market = markets.find(m => m.id === marketId);

            if (!market) {
                return null;
            }

            // Get token intelligence
            const intelligence = await this.opportunityEngine.getMarketIntelligence(marketId);

            // Calculate probability breakdown (simulate what agent would do)
            let probabilityBreakdown = {
                sentiment: 0,
                trading: 0,
                market: 0,
                correlation: 0,
                technical: 0,
                final: 0.5
            };

            if (intelligence) {
                // Calculate adjustments (same logic as AgentTrader)
                const sentimentAdjustment = (intelligence.sentimentSignals.averageSentiment - 0.5) * 0.3;
                const normalizedNetFlow = Math.max(-1, Math.min(1, intelligence.tradingSignals.netFlow / 10000));
                const tradingAdjustment = normalizedNetFlow * 0.25;
                const marketAdjustment = (intelligence.marketSignals.averageMarketPrice - 0.5) * 0.2;
                const correlationBonus = (intelligence.correlation.overallAlignment / 100) * 0.15;
                const technicalAdjustment = 0; // Would come from technical analysis

                const final = 0.5 + sentimentAdjustment + tradingAdjustment + marketAdjustment + correlationBonus + technicalAdjustment;

                probabilityBreakdown = {
                    sentiment: sentimentAdjustment,
                    trading: tradingAdjustment,
                    market: marketAdjustment,
                    correlation: correlationBonus,
                    technical: technicalAdjustment,
                    final: Math.min(0.95, Math.max(0.05, final))
                };
            }

            // Determine outcome and confidence
            const finalProb = probabilityBreakdown.final;
            const outcome: 'YES' | 'NO' = finalProb > 0.5 ? 'YES' : 'NO';
            const confidence = Math.abs(finalProb - 0.5) * 200; // Convert to 0-100 scale

            // Generate reasoning
            const reasoning = intelligence
                ? `Based on unified intelligence: ${intelligence.reasoning}. Final probability: ${(finalProb * 100).toFixed(1)}%`
                : 'No intelligence data available for this market';

            return {
                marketId,
                marketQuestion: market.question,
                outcome,
                confidence: Math.round(confidence),
                reasoning,
                intelligence,
                probabilityBreakdown
            };
        } catch (error: any) {
            console.error(`[IntelligenceService] Failed to get agent decision:`, error.message);
            return null;
        }
    }
}

