import { QuantFactorService, TokenData, FactorResult } from './QuantFactorService';
import { FathomPriceService } from './FathomPriceService';
import { TradeSignal, AgentType, PositionSize } from '../types/paperTrading';
import { PAPER_TRADING_CONFIG, FATHOM_TOKEN_ADDRESS } from './constants';

/**
 * Base FATHOM Trading Strategy
 * Adapts QuantMuse momentum framework for FATHOM token trading
 */
export class FathomTradingStrategy {
    protected quantService: QuantFactorService;
    protected priceService: FathomPriceService;
    protected agent: AgentType;

    constructor(
        quantService: QuantFactorService,
        priceService: FathomPriceService,
        agent: AgentType
    ) {
        this.quantService = quantService;
        this.priceService = priceService;
        this.agent = agent;
    }

    /**
     * Analyze market and generate trade signal
     */
    async analyzeEntry(): Promise<TradeSignal> {
        try {
            // 1. Get current price data
            const priceData = await this.priceService.getPriceData();

            // 2. Get token data for factor calculation
            const tokenDataRaw = await this.priceService.getTokenDataForFactors();

            const tokenData: TokenData = {
                chain: 'BASE',
                address: FATHOM_TOKEN_ADDRESS,
                symbol: 'FATHOM',
                prices: tokenDataRaw.prices,
                volumes: tokenDataRaw.volumes,
                timestamps: tokenDataRaw.timestamps,
                marketCap: priceData.price * 1000000000, // Assuming 1B supply
                liquidity: priceData.liquidity,
            };

            // 3. Calculate factors
            const factors = await this.quantService.calculateFactors(tokenData);

            // 4. Evaluate entry conditions
            return this.evaluateEntry(factors, priceData.price);
        } catch (error: any) {
            console.error(`[${this.agent}Strategy] Error analyzing entry:`, error.message);
            return {
                action: 'HOLD',
                confidence: 0,
                size: null,
                reason: `Analysis failed: ${error.message}`,
            };
        }
    }

    /**
     * Evaluate entry conditions based on factors
     * Base implementation - conservative momentum strategy
     */
    protected evaluateEntry(factors: FactorResult, currentPrice: number): TradeSignal {
        const reasons: string[] = [];
        let bullishSignals = 0;
        let bearishSignals = 0;
        let confidence = 0.5; // Start neutral

        // === MOMENTUM SIGNALS ===

        // 1. Short-term momentum (20-day)
        if (factors.factors.momentum_20d > 0.05) {
            // > 5% gain over 20 days
            bullishSignals++;
            confidence += 0.05;
            reasons.push(`Strong 20d momentum (+${(factors.factors.momentum_20d * 100).toFixed(1)}%)`);
        } else if (factors.factors.momentum_20d < -0.05) {
            bearishSignals++;
            confidence -= 0.05;
            reasons.push(`Weak 20d momentum (${(factors.factors.momentum_20d * 100).toFixed(1)}%)`);
        }

        // 2. Medium-term momentum (60-day)
        if (factors.factors.momentum_60d > 0.10) {
            // > 10% gain over 60 days
            bullishSignals++;
            confidence += 0.05;
            reasons.push(`Strong 60d momentum (+${(factors.factors.momentum_60d * 100).toFixed(1)}%)`);
        }

        // 3. Momentum acceleration
        if (factors.factors.momentum_acceleration_20d && factors.factors.momentum_acceleration_20d > 0) {
            bullishSignals++;
            confidence += 0.05;
            reasons.push('Momentum accelerating');
        }

        // 4. Volume momentum
        if (factors.factors.volume_momentum_20d > 1.5) {
            // Volume 50% above average
            bullishSignals++;
            confidence += 0.08;
            reasons.push(`Volume surge (${(factors.factors.volume_momentum_20d * 100).toFixed(0)}% of avg)`);
        } else if (factors.factors.volume_momentum_20d < 0.7) {
            bearishSignals++;
            confidence -= 0.05;
            reasons.push('Low volume');
        }

        // === TECHNICAL SIGNALS ===

        // 5. RSI (overbought/oversold)
        if (factors.factors.rsi) {
            if (factors.factors.rsi > 50 && factors.factors.rsi < 70) {
                // Bullish but not overbought
                bullishSignals++;
                confidence += 0.05;
                reasons.push(`RSI in bullish zone (${factors.factors.rsi.toFixed(1)})`);
            } else if (factors.factors.rsi > 70) {
                // Overbought
                bearishSignals++;
                confidence -= 0.08;
                reasons.push(`RSI overbought (${factors.factors.rsi.toFixed(1)})`);
            } else if (factors.factors.rsi < 30) {
                // Oversold (contrarian buy signal)
                bullishSignals++;
                confidence += 0.03;
                reasons.push(`RSI oversold (${factors.factors.rsi.toFixed(1)} - reversal potential)`);
            }
        }

        // 6. Price vs SMA
        if (factors.factors.price_vs_sma20 && factors.factors.price_vs_sma20 > 0) {
            bullishSignals++;
            confidence += 0.05;
            reasons.push(`Price above 20-SMA (+${(factors.factors.price_vs_sma20 * 100).toFixed(1)}%)`);
        } else if (factors.factors.price_vs_sma20 && factors.factors.price_vs_sma20 < -0.05) {
            bearishSignals++;
            confidence -= 0.05;
            reasons.push('Price below 20-SMA');
        }

        // === VOLATILITY/RISK SIGNALS ===

        // 7. Volatility check
        if (factors.factors.volatility_20d > 0.5) {
            // Very high volatility - reduce confidence
            confidence -= 0.05;
            reasons.push('High volatility (increased risk)');
        }

        // 8. Sharpe ratio
        if (factors.factors.sharpe_ratio && factors.factors.sharpe_ratio > 1.0) {
            bullishSignals++;
            confidence += 0.05;
            reasons.push(`Strong risk-adjusted returns (Sharpe: ${factors.factors.sharpe_ratio.toFixed(2)})`);
        }

        // === LIQUIDITY SIGNALS ===

        // 9. Liquidity score
        if (factors.factors.liquidity_score > 0.7) {
            confidence += 0.03;
            reasons.push('Good liquidity');
        } else if (factors.factors.liquidity_score < 0.3) {
            confidence -= 0.05;
            reasons.push('Low liquidity warning');
        }

        // === DECISION LOGIC ===

        // Clamp confidence to 0-1 range
        confidence = Math.max(0, Math.min(1, confidence));

        // Determine action based on confidence and agent personality
        const minConfidence = this.getMinConfidence();

        if (confidence >= minConfidence && bullishSignals > bearishSignals) {
            return {
                action: 'BUY',
                confidence,
                size: this.determinePositionSize(confidence),
                reason: reasons.join('; '),
                factors,
            };
        } else if (confidence < 0.3 && bearishSignals > bullishSignals) {
            return {
                action: 'SELL',
                confidence: 1 - confidence,
                size: this.determinePositionSize(1 - confidence),
                reason: reasons.join('; '),
                factors,
            };
        } else {
            return {
                action: 'HOLD',
                confidence,
                size: null,
                reason: `Insufficient edge (${bullishSignals} bullish vs ${bearishSignals} bearish signals); ` + reasons.join('; '),
                factors,
            };
        }
    }

    /**
     * Analyze exit conditions for an open position
     */
    async analyzeExit(
        entryPrice: number,
        entryTimestamp: number,
        currentPrice: number
    ): Promise<{
        shouldExit: boolean;
        reason: string;
    }> {
        // Calculate P&L
        const pnlPercent = ((currentPrice - entryPrice) / entryPrice) * 100;
        const holdTimeHours = (Date.now() - entryTimestamp) / (1000 * 60 * 60);

        // 1. Take profit check
        if (pnlPercent >= PAPER_TRADING_CONFIG.TAKE_PROFIT_PERCENT) {
            return {
                shouldExit: true,
                reason: `Take profit at +${pnlPercent.toFixed(2)}%`,
            };
        }

        // 2. Stop loss check
        if (pnlPercent <= -PAPER_TRADING_CONFIG.STOP_LOSS_PERCENT) {
            return {
                shouldExit: true,
                reason: `Stop loss at ${pnlPercent.toFixed(2)}%`,
            };
        }

        // 3. Time-based exit
        const maxHoldHours = this.getMaxHoldHours();
        if (holdTimeHours >= maxHoldHours) {
            return {
                shouldExit: true,
                reason: `Time-based exit (${holdTimeHours.toFixed(1)}h / ${maxHoldHours}h max)`,
            };
        }

        // 4. Factor-based exit (momentum reversal)
        try {
            const factors = await this.getCurrentFactors();

            // Exit if momentum turns strongly negative
            if (
                factors.factors.momentum_20d < -0.05 &&
                factors.factors.volume_momentum_20d < 0.8
            ) {
                return {
                    shouldExit: true,
                    reason: 'Momentum reversal detected',
                };
            }

            // Exit if RSI hits extreme overbought
            if (factors.factors.rsi && factors.factors.rsi > 80) {
                return {
                    shouldExit: true,
                    reason: `Extreme overbought (RSI: ${factors.factors.rsi.toFixed(1)})`,
                };
            }
        } catch (error) {
            // If factor analysis fails, don't exit on that basis
        }

        return {
            shouldExit: false,
            reason: 'Holding position',
        };
    }

    /**
     * Get current factors for exit analysis
     */
    protected async getCurrentFactors(): Promise<FactorResult> {
        const tokenDataRaw = await this.priceService.getTokenDataForFactors();

        const tokenData: TokenData = {
            chain: 'BASE',
            address: FATHOM_TOKEN_ADDRESS,
            symbol: 'FATHOM',
            prices: tokenDataRaw.prices,
            volumes: tokenDataRaw.volumes,
            timestamps: tokenDataRaw.timestamps,
        };

        return await this.quantService.calculateFactors(tokenData);
    }

    /**
     * Get minimum confidence threshold for this agent
     */
    protected getMinConfidence(): number {
        return this.agent === 'ARCHITECT'
            ? PAPER_TRADING_CONFIG.ARCHITECT_MIN_CONFIDENCE
            : PAPER_TRADING_CONFIG.HUNTER_MIN_CONFIDENCE;
    }

    /**
     * Get maximum hold time for this agent
     */
    protected getMaxHoldHours(): number {
        return this.agent === 'ARCHITECT'
            ? PAPER_TRADING_CONFIG.ARCHITECT_MAX_HOLD_HOURS
            : PAPER_TRADING_CONFIG.HUNTER_MAX_HOLD_HOURS;
    }

    /**
     * Determine position size based on confidence
     */
    protected determinePositionSize(confidence: number): PositionSize {
        if (confidence >= 0.75) return 'LARGE';
        if (confidence >= 0.65) return 'MEDIUM';
        return 'SMALL';
    }

    /**
     * Get position size multiplier for this agent
     */
    getSizeMultiplier(): number {
        return this.agent === 'ARCHITECT'
            ? PAPER_TRADING_CONFIG.ARCHITECT_SIZE_MULTIPLIER
            : PAPER_TRADING_CONFIG.HUNTER_SIZE_MULTIPLIER;
    }
}

/**
 * Architect Strategy - Conservative, higher confidence required
 */
export class ArchitectStrategy extends FathomTradingStrategy {
    constructor(quantService: QuantFactorService, priceService: FathomPriceService) {
        super(quantService, priceService, 'ARCHITECT');
    }

    protected evaluateEntry(factors: FactorResult, currentPrice: number): TradeSignal {
        const signal = super.evaluateEntry(factors, currentPrice);

        // Architect requires higher confidence
        if (signal.action === 'BUY' && signal.confidence < 0.70) {
            return {
                ...signal,
                action: 'HOLD',
                reason: `ARCHITECT requires ≥70% confidence (got ${(signal.confidence * 100).toFixed(1)}%); ` + signal.reason,
            };
        }

        // Architect takes larger positions when confident
        if (signal.action === 'BUY' && signal.size === 'SMALL') {
            return { ...signal, size: 'MEDIUM' };
        }
        if (signal.action === 'BUY' && signal.size === 'MEDIUM') {
            return { ...signal, size: 'LARGE' };
        }

        return signal;
    }
}

/**
 * Hunter Strategy - Aggressive, lower confidence threshold
 */
export class HunterStrategy extends FathomTradingStrategy {
    constructor(quantService: QuantFactorService, priceService: FathomPriceService) {
        super(quantService, priceService, 'HUNTER');
    }

    protected evaluateEntry(factors: FactorResult, currentPrice: number): TradeSignal {
        const signal = super.evaluateEntry(factors, currentPrice);

        // Hunter accepts lower confidence (55%+)
        if (signal.action === 'HOLD' && signal.confidence >= 0.55) {
            return {
                ...signal,
                action: 'BUY',
                size: 'SMALL',
                reason: `HUNTER aggressive entry at ${(signal.confidence * 100).toFixed(1)}% confidence; ` + signal.reason,
            };
        }

        // Hunter takes smaller positions (managed by multiplier in PaperTradingService)
        return signal;
    }

    /**
     * Hunter has tighter stop-loss
     */
    async analyzeExit(
        entryPrice: number,
        entryTimestamp: number,
        currentPrice: number
    ): Promise<{ shouldExit: boolean; reason: string }> {
        const baseExit = await super.analyzeExit(entryPrice, entryTimestamp, currentPrice);

        // Hunter exits quicker on losses (tighter stop)
        const pnlPercent = ((currentPrice - entryPrice) / entryPrice) * 100;
        if (pnlPercent <= -3) {
            // 3% stop for Hunter vs 5% for Architect
            return {
                shouldExit: true,
                reason: `HUNTER tight stop at ${pnlPercent.toFixed(2)}%`,
            };
        }

        return baseExit;
    }
}
