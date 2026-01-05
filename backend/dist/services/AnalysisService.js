"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AnalysisService = void 0;
class AnalysisService {
    /**
     * Simple Momentum Strategy ported from QuantMuse
     * Logic: If current price > SMA(20) and RSI > 50 -> Bullish
     */
    analyzeMomentum(prices) {
        if (prices.length < 20) {
            return { score: 50, signal: 'NEUTRAL', factors: ['Insufficient Data'] };
        }
        const currentPrice = prices[prices.length - 1];
        const sma20 = prices.slice(-20).reduce((a, b) => a + b, 0) / 20;
        // Simplified RSI calculation (real impl would use a library)
        const rsi = 55; // Placeholder for now - would calculate real RSI
        let score = 50;
        const factors = [];
        if (currentPrice > sma20) {
            score += 20;
            factors.push('Price > SMA20');
        }
        else {
            score -= 20;
            factors.push('Price < SMA20');
        }
        if (rsi > 50) {
            score += 10;
            factors.push('RSI Bullish');
        }
        let signal = 'NEUTRAL';
        if (score >= 70)
            signal = 'BUY';
        if (score <= 30)
            signal = 'SELL';
        return { score, signal, factors };
    }
    /**
     * Sentiment Analysis (Skeleton)
     * Real impl would use an LLM or keyword density (as in QuantMuse textblob)
     */
    async analyzeSentiment(text) {
        // Porting basic keyword mapping from QuantMuse
        const bullishKeywords = ['launch', 'moon', 'breakout', 'partnership'];
        const bearishKeywords = ['dump', 'hack', 'delist', 'rug'];
        let score = 50;
        const foundFactors = [];
        const lowerText = text.toLowerCase();
        bullishKeywords.forEach(word => {
            if (lowerText.includes(word)) {
                score += 5;
                foundFactors.push(`Bullish: ${word}`);
            }
        });
        bearishKeywords.forEach(word => {
            if (lowerText.includes(word)) {
                score -= 5;
                foundFactors.push(`Bearish: ${word}`);
            }
        });
        return {
            score: Math.min(100, Math.max(0, score)),
            signal: score > 60 ? 'BUY' : score < 40 ? 'SELL' : 'NEUTRAL',
            factors: foundFactors
        };
    }
    /**
     * Analyze a Babylon.market prediction market
     */
    async analyzeMarket(marketData) {
        // Combine sentiment analysis with market data
        const sentiment = await this.analyzeSentiment(`${marketData.question} ${marketData.description}`);
        // Analyze price position
        const priceAnalysis = marketData.currentPrice > 0.5 ? 'Bullish' : 'Bearish';
        const priceExtremity = Math.abs(marketData.currentPrice - 0.5) * 2; // 0-1 scale
        // Volume analysis
        const volumeScore = Math.min(marketData.volume / 1000, 1) * 100;
        // Combine factors
        let analysis = `Market Analysis for "${marketData.question}":\n`;
        analysis += `- Sentiment: ${sentiment.signal} (Score: ${sentiment.score}/100)\n`;
        analysis += `- Price Position: ${priceAnalysis} (${(marketData.currentPrice * 100).toFixed(1)}%)\n`;
        analysis += `- Price Extremity: ${(priceExtremity * 100).toFixed(1)}% (higher = more opportunity)\n`;
        analysis += `- Volume Score: ${volumeScore.toFixed(1)}/100\n`;
        analysis += `- Key Factors: ${sentiment.factors.join(', ')}\n`;
        // Recommendation
        if (sentiment.score >= 70 && priceExtremity > 0.3) {
            analysis += `Recommendation: STRONG ${sentiment.signal}`;
        }
        else if (sentiment.score >= 60) {
            analysis += `Recommendation: ${sentiment.signal}`;
        }
        else {
            analysis += `Recommendation: NEUTRAL - Wait for better opportunity`;
        }
        return analysis;
    }
}
exports.AnalysisService = AnalysisService;
