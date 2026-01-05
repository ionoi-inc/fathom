import { Connection } from '@solana/web3.js';
import { ethers } from 'ethers';

/**
 * Token data structure for factor calculation
 */
export interface TokenData {
    chain: 'SOLANA' | 'BASE';
    address: string;
    symbol: string;
    prices: number[];
    volumes: number[];
    timestamps: number[];
    marketCap?: number;
    liquidity?: number;
}

/**
 * Factor calculation result
 */
export interface FactorResult {
    chain: 'SOLANA' | 'BASE';
    tokenAddress: string;
    symbol: string;
    factors: {
        // Momentum factors
        momentum_20d: number;
        momentum_60d: number;
        momentum_252d?: number;
        momentum_acceleration_20d?: number;
        volume_momentum_20d: number;
        volume_momentum_60d: number;

        // Volatility factors
        volatility_20d: number;
        volatility_60d: number;
        beta?: number;
        sharpe_ratio?: number;
        max_drawdown?: number;

        // Liquidity factors
        liquidity_score: number;
        volume_price_trend: number;
        average_volume: number;

        // Technical factors
        rsi?: number;
        price_vs_sma20?: number;
        price_vs_sma60?: number;
    };
    score: number; // Combined factor score (0-100)
    rank?: number; // Rank among all tokens analyzed
}

/**
 * Factor weights for multi-factor scoring
 */
export interface FactorWeights {
    momentum: number;
    volatility: number;
    liquidity: number;
    technical?: number;
}

/**
 * Default factor weights (QuantMuse style)
 */
const DEFAULT_FACTOR_WEIGHTS: FactorWeights = {
    momentum: 0.3,
    volatility: 0.2,
    liquidity: 0.2,
    technical: 0.3,
};

/**
 * Quantitative Factor Analysis Service
 * Calculates factors for both Solana and Base tokens
 * Based on QuantMuse factor analysis framework
 */
export class QuantFactorService {
    private solanaConnection: Connection | null = null;
    private baseProvider: ethers.Provider | null = null;

    constructor(
        solanaRpcUrl?: string,
        baseRpcUrl?: string
    ) {
        if (solanaRpcUrl) {
            this.solanaConnection = new Connection(solanaRpcUrl, 'confirmed');
        }
        if (baseRpcUrl) {
            this.baseProvider = new ethers.JsonRpcProvider(baseRpcUrl);
        }
    }

    /**
     * Calculate all factors for a token
     */
    async calculateFactors(tokenData: TokenData, factorWeights?: FactorWeights): Promise<FactorResult> {
        const weights = factorWeights || DEFAULT_FACTOR_WEIGHTS;

        // Calculate momentum factors
        const momentumFactors = this.calculateMomentumFactors(tokenData.prices, tokenData.volumes);

        // Calculate volatility factors
        const volatilityFactors = this.calculateVolatilityFactors(tokenData.prices);

        // Calculate liquidity factors
        const liquidityFactors = this.calculateLiquidityFactors(tokenData.prices, tokenData.volumes, tokenData.liquidity);

        // Calculate technical factors
        const technicalFactors = this.calculateTechnicalFactors(tokenData.prices);

        // Combine all factors
        const factors = {
            ...momentumFactors,
            ...volatilityFactors,
            ...liquidityFactors,
            ...technicalFactors,
        };

        // Calculate combined score
        const score = this.calculateFactorScore(factors, weights);

        return {
            chain: tokenData.chain,
            tokenAddress: tokenData.address,
            symbol: tokenData.symbol,
            factors: factors as any, // Cast because Partial<Factors> logic ensures population but TS is strict
            score,
        };
    }

    /**
     * Calculate momentum factors (QuantMuse style)
     */
    private calculateMomentumFactors(prices: number[], volumes: number[]): Partial<FactorResult['factors']> {
        // ... (Same implementation logic, just restoring support)
        const factors: Partial<FactorResult['factors']> = {};

        // 20-day momentum
        if (prices.length >= 20) {
            const momentum20d = ((prices[prices.length - 1] / prices[prices.length - 20]) - 1) * 100;
            factors.momentum_20d = momentum20d;
        }

        // 60-day momentum
        if (prices.length >= 60) {
            const momentum60d = ((prices[prices.length - 1] / prices[prices.length - 60]) - 1) * 100;
            factors.momentum_60d = momentum60d;

            // Momentum acceleration
            if (prices.length >= 120) {
                const momentum1 = ((prices[prices.length - 60] / prices[prices.length - 120]) - 1) * 100;
                const momentum2 = momentum60d;
                factors.momentum_acceleration_20d = momentum2 - momentum1;
            }
        }

        // 252-day momentum (annual)
        if (prices.length >= 252) {
            const momentum252d = ((prices[prices.length - 1] / prices[prices.length - 252]) - 1) * 100;
            factors.momentum_252d = momentum252d;
        }

        // Volume momentum
        if (volumes.length >= 40) {
            const recentVolume = volumes.slice(-20).reduce((a, b) => a + b, 0) / 20;
            const previousVolume = volumes.slice(-40, -20).reduce((a, b) => a + b, 0) / 20;
            factors.volume_momentum_20d = ((recentVolume / previousVolume) - 1) * 100;
        }

        if (volumes.length >= 120) {
            const recentVolume = volumes.slice(-60).reduce((a, b) => a + b, 0) / 60;
            const previousVolume = volumes.slice(-120, -60).reduce((a, b) => a + b, 0) / 60;
            factors.volume_momentum_60d = ((recentVolume / previousVolume) - 1) * 100;
        }

        // Volume-price trend
        if (factors.momentum_20d !== undefined && factors.volume_momentum_20d !== undefined) {
            factors.volume_price_trend = factors.momentum_20d * (factors.volume_momentum_20d / 100);
        }

        return factors;
    }

    /**
     * Calculate volatility factors
     */
    private calculateVolatilityFactors(prices: number[]): Partial<FactorResult['factors']> {
        // ... (Same logic)
        const factors: Partial<FactorResult['factors']> = {};

        // Calculate returns
        const returns = [];
        for (let i = 1; i < prices.length; i++) {
            returns.push((prices[i] / prices[i - 1]) - 1);
        }

        // 20-day volatility (annualized)
        if (returns.length >= 20) {
            const recentReturns = returns.slice(-20);
            const mean = recentReturns.reduce((a, b) => a + b, 0) / recentReturns.length;
            const variance = recentReturns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / recentReturns.length;
            const stdDev = Math.sqrt(variance);
            factors.volatility_20d = stdDev * Math.sqrt(365) * 100; // Annualized percentage
        }

        // 60-day volatility
        if (returns.length >= 60) {
            const recentReturns = returns.slice(-60);
            const mean = recentReturns.reduce((a, b) => a + b, 0) / recentReturns.length;
            const variance = recentReturns.reduce((sum, r) => sum + Math.pow(r - mean, 2), 0) / recentReturns.length;
            const stdDev = Math.sqrt(variance);
            factors.volatility_60d = stdDev * Math.sqrt(365) * 100; // Annualized percentage
        }

        // Sharpe ratio (simplified - would need risk-free rate)
        if (factors.volatility_20d && factors.momentum_20d) {
            // Assuming 0% risk-free rate for crypto
            factors.sharpe_ratio = (factors.momentum_20d / 100) / (factors.volatility_20d / 100);
        }

        // Maximum drawdown
        if (prices.length >= 20) {
            let maxDrawdown = 0;
            let peak = prices[0];

            for (let i = 1; i < prices.length; i++) {
                if (prices[i] > peak) {
                    peak = prices[i];
                }
                const drawdown = (peak - prices[i]) / peak;
                if (drawdown > maxDrawdown) {
                    maxDrawdown = drawdown;
                }
            }
            factors.max_drawdown = maxDrawdown * 100;
        }

        return factors;
    }

    /**
     * Calculate liquidity factors
     */
    private calculateLiquidityFactors(
        prices: number[],
        volumes: number[],
        liquidity?: number
    ): Partial<FactorResult['factors']> {
        const factors: Partial<FactorResult['factors']> = {};

        // Average volume
        if (volumes.length > 0) {
            const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length;
            factors.average_volume = avgVolume;
        }

        // Liquidity score (combines volume and price stability)
        if (volumes.length >= 20 && prices.length >= 20) {
            const avgVolume = factors.average_volume || 0;
            const volatility = factors.volatility_20d || 50;

            // Higher volume + lower volatility = better liquidity score
            // Normalize volume (assuming max volume of 1M for scoring)
            const normalizedVolume = Math.min(avgVolume / 1000000, 1) * 100;
            const volatilityPenalty = Math.max(0, 100 - volatility);

            factors.liquidity_score = (normalizedVolume * 0.6 + volatilityPenalty * 0.4);
        } else if (liquidity !== undefined) {
            // Use provided liquidity if available
            factors.liquidity_score = Math.min(liquidity / 100000, 100); // Normalize
        }

        return factors;
    }

    /**
     * Calculate technical indicators
     */
    private calculateTechnicalFactors(prices: number[]): Partial<FactorResult['factors']> {
        const factors: Partial<FactorResult['factors']> = {};

        // SMA calculations
        if (prices.length >= 20) {
            const sma20 = prices.slice(-20).reduce((a, b) => a + b, 0) / 20;
            factors.price_vs_sma20 = ((prices[prices.length - 1] / sma20) - 1) * 100;
        }

        if (prices.length >= 60) {
            const sma60 = prices.slice(-60).reduce((a, b) => a + b, 0) / 60;
            factors.price_vs_sma60 = ((prices[prices.length - 1] / sma60) - 1) * 100;
        }

        // RSI calculation (simplified)
        if (prices.length >= 14) {
            const recentPrices = prices.slice(-14);
            let gains = 0;
            let losses = 0;

            for (let i = 1; i < recentPrices.length; i++) {
                const change = recentPrices[i] - recentPrices[i - 1];
                if (change > 0) {
                    gains += change;
                } else {
                    losses += Math.abs(change);
                }
            }

            const avgGain = gains / 14;
            const avgLoss = losses / 14;

            if (avgLoss !== 0) {
                const rs = avgGain / avgLoss;
                factors.rsi = 100 - (100 / (1 + rs));
            } else {
                factors.rsi = 100; // All gains, no losses
            }
        }

        return factors;
    }

    /**
     * Calculate combined factor score (0-100)
     */
    private calculateFactorScore(
        factors: Partial<FactorResult['factors']>,
        weights: FactorWeights
    ): number {
        let score = 50; // Start neutral

        // Momentum contribution (higher is better)
        if (factors.momentum_20d !== undefined) {
            // Normalize momentum to 0-100 scale (assuming -50% to +50% range)
            const normalizedMomentum = Math.max(0, Math.min(100, (factors.momentum_20d + 50)));
            score += (normalizedMomentum - 50) * (weights.momentum / 50);
        }

        // Volatility contribution (lower volatility is better, but some volatility is needed)
        if (factors.volatility_20d !== undefined) {
            // Optimal volatility around 30-40%, penalize extremes
            const optimalVol = 35;
            const volDeviation = Math.abs(factors.volatility_20d - optimalVol);
            const volScore = Math.max(0, 100 - (volDeviation * 2));
            score += (volScore - 50) * (weights.volatility / 50);
        }

        // Liquidity contribution (higher is better)
        if (factors.liquidity_score !== undefined) {
            score += (factors.liquidity_score - 50) * (weights.liquidity / 50);
        }

        // Technical contribution
        if (weights.technical && factors.rsi !== undefined) {
            // RSI: 30-70 is optimal, extremes are overbought/oversold
            let rsiScore = 50;
            if (factors.rsi > 70) rsiScore = 30; // Overbought
            else if (factors.rsi < 30) rsiScore = 70; // Oversold (opportunity)
            else rsiScore = 50 + (50 - Math.abs(factors.rsi - 50));

            score += (rsiScore - 50) * (weights.technical / 50);
        }

        // Clamp to 0-100
        return Math.max(0, Math.min(100, score));
    }

    /**
     * Screen tokens based on factor criteria
     */
    async screenTokens(
        tokens: TokenData[],
        criteria: {
            minMomentum?: number;
            maxVolatility?: number;
            minLiquidity?: number;
            minScore?: number;
        }
    ): Promise<FactorResult[]> {
        const results: FactorResult[] = [];

        for (const token of tokens) {
            const result = await this.calculateFactors(token);

            // Apply filters
            if (criteria.minMomentum && (result.factors.momentum_20d || 0) < criteria.minMomentum) {
                continue;
            }
            if (criteria.maxVolatility && (result.factors.volatility_20d || 100) > criteria.maxVolatility) {
                continue;
            }
            if (criteria.minLiquidity && (result.factors.liquidity_score || 0) < criteria.minLiquidity) {
                continue;
            }
            if (criteria.minScore && result.score < criteria.minScore) {
                continue;
            }

            results.push(result);
        }

        // Sort by score (highest first)
        results.sort((a, b) => b.score - a.score);

        // Add ranks
        results.forEach((result, index) => {
            result.rank = index + 1;
        });

        return results;
    }

    /**
     * Compare tokens across chains
     */
    async compareCrossChain(
        solanaToken: TokenData,
        baseToken: TokenData
    ): Promise<{
        solana: FactorResult;
        base: FactorResult;
        comparison: {
            momentumDiff: number;
            volatilityDiff: number;
            liquidityDiff: number;
            scoreDiff: number;
        };
    }> {
        const solanaResult = await this.calculateFactors(solanaToken);
        const baseResult = await this.calculateFactors(baseToken);

        return {
            solana: solanaResult,
            base: baseResult,
            comparison: {
                momentumDiff: (solanaResult.factors.momentum_20d || 0) - (baseResult.factors.momentum_20d || 0),
                volatilityDiff: (solanaResult.factors.volatility_20d || 0) - (baseResult.factors.volatility_20d || 0),
                liquidityDiff: (solanaResult.factors.liquidity_score || 0) - (baseResult.factors.liquidity_score || 0),
                scoreDiff: solanaResult.score - baseResult.score,
            },
        };
    }
}
