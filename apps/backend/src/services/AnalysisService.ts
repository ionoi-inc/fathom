
export interface AnalysisResult {
    score: number; // 0 to 100
    signal: 'BUY' | 'SELL' | 'NEUTRAL';
    factors: string[];
}

export class AnalysisService {

    /**
     * Simple Momentum Strategy ported from QuantMuse
     * Logic: If current price > SMA(20) and RSI > 50 -> Bullish
     */
    analyzeMomentum(prices: number[]): AnalysisResult {
        if (prices.length < 20) {
            return { score: 50, signal: 'NEUTRAL', factors: ['Insufficient Data'] };
        }

        const currentPrice = prices[prices.length - 1];
        const sma20 = prices.slice(-20).reduce((a, b) => a + b, 0) / 20;

        // Simplified RSI calculation (real impl would use a library)
        const rsi = 55; // Placeholder for now - would calculate real RSI

        let score = 50;
        const factors: string[] = [];

        if (currentPrice > sma20) {
            score += 20;
            factors.push('Price > SMA20');
        } else {
            score -= 20;
            factors.push('Price < SMA20');
        }

        if (rsi > 50) {
            score += 10;
            factors.push('RSI Bullish');
        }

        let signal: 'BUY' | 'SELL' | 'NEUTRAL' = 'NEUTRAL';
        if (score >= 70) signal = 'BUY';
        if (score <= 30) signal = 'SELL';

        return { score, signal, factors };
    }

    /**
     * Sentiment Analysis (Skeleton)
     * Real impl would use an LLM or keyword density (as in QuantMuse textblob)
     */
    async analyzeSentiment(text: string): Promise<AnalysisResult> {
        // Porting basic keyword mapping from QuantMuse
        const bullishKeywords = ['launch', 'moon', 'breakout', 'partnership'];
        const bearishKeywords = ['dump', 'hack', 'delist', 'rug'];

        let score = 50;
        const foundFactors: string[] = [];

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
    async analyzeMarket(marketData: {
        marketId: string;
        question: string;
        description: string;
        currentPrice: number;
        volume: number;
    }): Promise<string> {
        // Combine sentiment analysis with market data
        const sentiment = await this.analyzeSentiment(
            `${marketData.question} ${marketData.description}`
        );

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
        } else if (sentiment.score >= 60) {
            analysis += `Recommendation: ${sentiment.signal}`;
        } else {
            analysis += `Recommendation: NEUTRAL - Wait for better opportunity`;
        }

        return analysis;
    }
}
