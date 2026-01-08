import { IAgentTrader, IGnosisService } from './interfaces';
import { Market } from '../types/prediction';
import { formatEther } from 'viem';
import { TokenIntelligence } from './CopyTradeOpportunityEngine';

export class AgentTrader implements IAgentTrader {
    private gnosisService: IGnosisService;
    private agentId: string;
    private walletAddress: string;

    constructor(gnosisService: IGnosisService, agentId: string, walletAddress: string) {
        this.gnosisService = gnosisService;
        this.agentId = agentId;
        this.walletAddress = walletAddress;
    }

    async evaluateMarket(market: Market): Promise<void> {
        console.log(`[${this.agentId}] Evaluating market: "${market.question}" (${market.id})`);

        // 1. Get Current Market Odds
        const marketOdds = await this.gnosisService.getCurrentOdds(market.id);
        const yesPrice = marketOdds[0];
        console.log(`[${this.agentId}] Market Implied Probability: YES=${(yesPrice * 100).toFixed(1)}%`);

        // 2. Calculate Internal Probability (The Brain)
        // Note: Intelligence will be passed from BabylonIntegration
        const myProbs = await this.calculateProbability(market);
        const myYesConf = myProbs[0];
        console.log(`[${this.agentId}] My Internal Confidence: YES=${(myYesConf * 100).toFixed(1)}%`);

        // 3. Compare & Decide
        // Simple strategy: If my confidence > market price + threshold, BUY YES.
        // If my confidence < market price - threshold, BUY NO (or sell YES).
        const THRESHOLD = 0.05; // 5% edge required
        const budget = BigInt(1000) * BigInt(1e18); // 1000 FATHOM Budget per trade (Mock)

        if (myYesConf > yesPrice + THRESHOLD) {
            console.log(`[${this.agentId}] EDGE FOUND! Investing in YES.`);
            const betAmount = this.amountToBet(myYesConf, yesPrice, budget);

            // Execute (Mock)
            await this.gnosisService.buildBuyTx(market.id, 0, betAmount);
            console.log(`[${this.agentId}] 🟢 PLACED BUY YES: ${formatEther(betAmount)} FATHOM`);
        } else if (myYesConf < yesPrice - THRESHOLD) {
            console.log(`[${this.agentId}] EDGE FOUND (Bearish)! Investing in NO.`);
            const noPrice = marketOdds[1];
            const myNoConf = myProbs[1];
            const betAmount = this.amountToBet(myNoConf, noPrice, budget);

            await this.gnosisService.buildBuyTx(market.id, 1, betAmount);
            console.log(`[${this.agentId}] 🔴 PLACED BUY NO: ${formatEther(betAmount)} FATHOM`);
        } else {
            console.log(`[${this.agentId}] No significant edge. Holding.`);
        }
    }

    async calculateProbability(
        market: Market,
        intelligence?: TokenIntelligence
    ): Promise<number[]> {
        // Base probability from technical analysis
        let baseProb = 0.5;

        // Apply category-based bias (fallback if no intelligence)
        if (!intelligence) {
            const hash = market.question.length;
            const baseBias = (hash % 100) / 100;

            // Simulate some research latency
            await new Promise(r => setTimeout(r, 500));

            // Category-based fallback
            if (market.category === 'CRYPTO') return [0.72, 0.28];
            if (market.category === 'TECH') return [0.40, 0.60];

            return [0.5, 0.5];
        }

        // Enhanced probability calculation with intelligence data

        // Sentiment adjustment (30% weight)
        const sentimentWeight = 0.3;
        const sentimentAdjustment =
            (intelligence.sentimentSignals.averageSentiment - 0.5) * sentimentWeight;

        // Trading activity adjustment (25% weight)
        const tradingWeight = 0.25;
        // Normalize net flow to -0.25 to +0.25 range
        const normalizedNetFlow = Math.max(-1, Math.min(1, intelligence.tradingSignals.netFlow / 10000));
        const tradingAdjustment = normalizedNetFlow * tradingWeight;

        // Prediction market adjustment (20% weight)
        const marketWeight = 0.2;
        const marketAdjustment =
            (intelligence.marketSignals.averageMarketPrice - 0.5) * marketWeight;

        // Correlation bonus (15% weight)
        // If all signals align, increase confidence
        const correlationWeight = 0.15;
        const correlationBonus =
            (intelligence.correlation.overallAlignment / 100) * correlationWeight;

        // Technical analysis (10% weight) - use base probability
        const technicalWeight = 0.1;
        const technicalAdjustment =
            (baseProb - 0.5) * technicalWeight;

        // Combine all adjustments
        baseProb = 0.5 +
            sentimentAdjustment +
            tradingAdjustment +
            marketAdjustment +
            correlationBonus +
            technicalAdjustment;

        // Clamp to reasonable bounds (5% to 95%)
        baseProb = Math.min(0.95, Math.max(0.05, baseProb));

        console.log(`[${this.agentId}] Probability breakdown:`, {
            base: 0.5,
            sentiment: sentimentAdjustment.toFixed(3),
            trading: tradingAdjustment.toFixed(3),
            market: marketAdjustment.toFixed(3),
            correlation: correlationBonus.toFixed(3),
            technical: technicalAdjustment.toFixed(3),
            final: baseProb.toFixed(3)
        });

        return [baseProb, 1 - baseProb];
    }

    amountToBet(confidence: number, currentOdds: number, budget: bigint): bigint {
        // Kelly Criterion (Fractional)
        // f = (bp - q) / b
        // where b = odds - 1 (decimal odds).
        // For binary markets, if payout is 1/price. b = (1/p) - 1.

        // Simplified Kelly for Binary Options:
        // f = p - (1-p)/b_odds
        // Wait, simpler: f = (p * (b+1) - 1) / b
        // Where b = net fractional odds.
        // If price is 0.60, payout is 1.66x. Profit is 0.66x. b = 0.66.

        // Let's use simple Edge Sizing for now to avoid complexity:
        // Size = Budget * (Edge / 2)
        const edge = confidence - currentOdds;
        const fraction = edge * 2; // Aggressive

        // Cap at 20% of budget
        const safeFraction = Math.min(Math.max(fraction, 0.01), 0.20);

        const amount = Number(formatEther(budget)) * safeFraction;
        return BigInt(Math.floor(amount * 1e18));
    }
}
