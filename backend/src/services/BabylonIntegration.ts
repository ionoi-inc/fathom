import axios, { AxiosInstance } from 'axios';
import { AgentSignalService } from './AgentSignalService';
import { AnalysisService } from './AnalysisService';
import { PatternAnalyzer } from './PatternAnalyzer';
import { PersonalityService } from './PersonalityService';
import { FactorResult, QuantFactorService } from './QuantFactorService';
import { BaseDataAdapter } from './adapters/BaseDataAdapter';
import { CopyTradeOpportunityEngine, TokenIntelligence } from './CopyTradeOpportunityEngine';
import { CuratorService } from './CuratorService';

export interface BabylonMarket {
    id: string;
    question: string;
    description: string;
    endTime: Date;
    resolutionCriteria: string;
    category: string;
    volume: number;
    currentPrice: number; // 0-1 probability
    yesShares: number;
    noShares: number;
    status: 'active' | 'resolved' | 'closed';
}

export interface BabylonPrediction {
    marketId: string;
    outcome: 'YES' | 'NO';
    confidence: number; // 0-100
    amount: number; // Amount to stake
    reasoning: string;
}

export interface BabylonPerformance {
    totalPredictions: number;
    correctPredictions: number;
    winRate: number;
    totalWinnings: number;
    totalLosses: number;
    netProfit: number;
    averageConfidence: number;
}

import * as fs from 'fs';
import * as path from 'path';

// ... (existing imports remain same, just patching this block)

export interface MarketTokenMapping {
    marketId: string;
    tokenAddress?: string;
    tokenSymbol?: string;
    extractedFrom: string;
    confidence: number; // 0-1
}

export class BabylonIntegration {
    private apiClient: AxiosInstance;
    private analysisService: AnalysisService;
    private personalityService: PersonalityService;
    private signalService: AgentSignalService;
    private patternAnalyzer: PatternAnalyzer;
    private curatorService?: CuratorService;
    private factorService: QuantFactorService | null = null;
    private baseDataAdapter: BaseDataAdapter | null = null;
    private copyTradeEngine: CopyTradeOpportunityEngine | null = null;
    private performance: BabylonPerformance;
    private predictions: any[] = []; // Store history
    private readonly BASE_URL = 'https://babylon.market/api';
    private readonly DATA_FILE = path.join(process.cwd(), 'data', 'babylon_predictions.json');
    private readonly TOKEN_MAPPING_FILE = path.join(process.cwd(), 'data', 'babylon_token_mappings.json');

    // Market to token mapping cache (persisted to disk)
    private marketTokenMap: Map<string, MarketTokenMapping> = new Map();

    constructor(
        apiKey: string,
        analysisService: AnalysisService,
        personalityService: PersonalityService,
        signalService: AgentSignalService,
        patternAnalyzer: PatternAnalyzer,
        baseRpcUrl?: string,
        solanaRpcUrl?: string,
        copyTradeEngine?: CopyTradeOpportunityEngine,
        curatorService?: CuratorService
    ) {
        this.apiClient = axios.create({
            baseURL: this.BASE_URL,
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            timeout: 30000,
        });

        this.analysisService = analysisService;
        this.personalityService = personalityService;
        this.signalService = signalService;
        this.patternAnalyzer = patternAnalyzer;
        this.curatorService = curatorService;

        // Initialize factor analysis service if RPC URLs provided
        if (baseRpcUrl || solanaRpcUrl) {
            this.factorService = new QuantFactorService(solanaRpcUrl, baseRpcUrl);
        }

        // Initialize Base data adapter for token data
        if (baseRpcUrl) {
            this.baseDataAdapter = new BaseDataAdapter(baseRpcUrl);
        }

        // Set copy trade engine (optional - will be set later if not provided)
        if (copyTradeEngine) {
            this.copyTradeEngine = copyTradeEngine;
        }

        // Initialize performance tracking
        this.performance = {
            totalPredictions: 0,
            correctPredictions: 0,
            winRate: 0,
            totalWinnings: 0,
            totalLosses: 0,
            netProfit: 0,
            averageConfidence: 0,
        };

        this.loadPredictions();
        this.loadTokenMappings();
    }

    /**
     * Set the CopyTradeOpportunityEngine (for dependency injection after initialization)
     */
    public setCopyTradeEngine(engine: CopyTradeOpportunityEngine): void {
        this.copyTradeEngine = engine;
    }

    /**
     * Load token mappings from disk
     */
    private loadTokenMappings(): void {
        try {
            if (fs.existsSync(this.TOKEN_MAPPING_FILE)) {
                const data = JSON.parse(fs.readFileSync(this.TOKEN_MAPPING_FILE, 'utf-8'));
                for (const [marketId, mapping] of Object.entries(data)) {
                    this.marketTokenMap.set(marketId, mapping as MarketTokenMapping);
                }
                console.log(`[BabylonIntegration] Loaded ${this.marketTokenMap.size} token mappings from disk`);
            }
        } catch (error: any) {
            console.error('[BabylonIntegration] Failed to load token mappings:', error.message);
        }
    }

    /**
     * Save token mappings to disk
     */
    private saveTokenMappings(): void {
        try {
            const dataDir = path.dirname(this.TOKEN_MAPPING_FILE);
            if (!fs.existsSync(dataDir)) {
                fs.mkdirSync(dataDir, { recursive: true });
            }
            const data = Object.fromEntries(this.marketTokenMap);
            fs.writeFileSync(this.TOKEN_MAPPING_FILE, JSON.stringify(data, null, 2));
        } catch (error: any) {
            console.error('[BabylonIntegration] Failed to save token mappings:', error.message);
        }
    }

    private loadPredictions() {
        try {
            if (fs.existsSync(this.DATA_FILE)) {
                const data = fs.readFileSync(this.DATA_FILE, 'utf8');
                this.predictions = JSON.parse(data);

                // Reconstruct performance metrics from history
                this.predictions.forEach(p => {
                    this.performance.totalPredictions++;
                    if (p.result === 'WIN') {
                        this.performance.totalWinnings += p.winnings || 0; // Assuming winnings stored
                        this.performance.correctPredictions++;
                    } else if (p.result === 'LOSS') {
                        this.performance.totalLosses += p.amount || 0;
                    }
                });
                if (this.performance.totalPredictions > 0) {
                    this.performance.winRate = (this.performance.correctPredictions / this.performance.totalPredictions) * 100;
                    this.performance.netProfit = this.performance.totalWinnings - this.performance.totalLosses;
                }

                console.log(`[BabylonIntegration] Loaded ${this.predictions.length} predictions from ${this.DATA_FILE}`);
            }
        } catch (error) {
            console.error('[BabylonIntegration] Failed to load predictions:', error);
        }
    }

    private savePredictions() {
        try {
            const dir = path.dirname(this.DATA_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(this.DATA_FILE, JSON.stringify(this.predictions, null, 2));
        } catch (error) {
            console.error('[BabylonIntegration] Failed to save predictions:', error);
        }
    }

    /**
     * Fetch available markets from Babylon.market
     */
    async getMarkets(limit: number = 50): Promise<BabylonMarket[]> {
        try {
            const response = await this.apiClient.get('/markets/predictions', {
                params: { limit, status: 'active' },
            });

            if (!response.data.success || !response.data.questions) {
                console.warn('[BabylonIntegration] Invalid API response format');
                return [];
            }

            // Transform API response to BabylonMarket format
            // API returns: { id, text, status, yesShares, noShares, resolutionDate, ... }
            return response.data.questions.map((market: any) => {
                const totalShares = (market.yesShares || 0) + (market.noShares || 0);
                // Estimate price based on shares ratio if not provided
                const currentPrice = market.currentPrice ||
                    (totalShares > 0 ? (market.yesShares / totalShares) : 0.5);

                return {
                    id: market.id,
                    question: market.text,
                    description: market.description || market.text,
                    endTime: new Date(market.resolutionDate),
                    resolutionCriteria: market.resolutionCriteria || 'See market description',
                    category: market.category || 'general',
                    volume: totalShares, // Using total shares as volume proxy
                    currentPrice: currentPrice,
                    yesShares: market.yesShares || 0,
                    noShares: market.noShares || 0,
                    status: market.status,
                };
            });
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            console.error('[BabylonIntegration] Error fetching markets:', errorMessage);
            return [];
        }
    }

    /**
     * Analyze a market and generate a prediction
     * Enhanced with QuantMuse factor analysis
     */
    async analyzeMarket(market: BabylonMarket): Promise<BabylonPrediction> {
        try {
            // Get pattern insights
            const insights = await this.patternAnalyzer.getInsights();

            // Extract token from market (if token-related) - with caching
            let factorResult: FactorResult | null = null;
            let tokenMapping: MarketTokenMapping | null = null;

            // Check cache first
            if (this.marketTokenMap.has(market.id)) {
                tokenMapping = this.marketTokenMap.get(market.id)!;
            } else {
                // Extract token using LLM if adapter available
                if (this.baseDataAdapter) {
                    // Try address extraction first
                    let tokenAddress = this.baseDataAdapter.extractTokenFromMarket(market.question);
                    let tokenSymbol: string | null = null;

                    // If no address, try LLM symbol extraction
                    if (!tokenAddress) {
                        tokenSymbol = await this.baseDataAdapter.extractTokenSymbolFromMarket(market.question);
                        // If symbol is an address, use it
                        if (tokenSymbol && tokenSymbol.match(/^0x[a-fA-F0-9]{40}$/i)) {
                            tokenAddress = tokenSymbol;
                            tokenSymbol = null; // Will be resolved later
                        }
                    }

                    if (tokenAddress || tokenSymbol) {
                        tokenMapping = {
                            marketId: market.id,
                            tokenAddress: tokenAddress || undefined,
                            tokenSymbol: tokenSymbol || undefined,
                            extractedFrom: market.question,
                            confidence: tokenAddress ? 0.9 : 0.7 // Higher confidence for addresses
                        };
                        this.marketTokenMap.set(market.id, tokenMapping);
                        this.saveTokenMappings(); // Persist to disk
                        console.log(`[BabylonIntegration] Extracted token for market ${market.id}: ${tokenAddress || tokenSymbol}`);
                    }
                }
            }

            // Use token for factor analysis
            if (tokenMapping && this.baseDataAdapter && this.factorService) {
                const tokenAddress = tokenMapping.tokenAddress;
                if (tokenAddress) {
                    try {
                        // Fetch token data and calculate factors
                        const tokenData = await this.baseDataAdapter.fetchTokenData(tokenAddress, 60);
                        factorResult = await this.factorService.calculateFactors(tokenData);

                        console.log(`[BabylonIntegration] Factor analysis for ${tokenAddress}: Score ${factorResult.score.toFixed(1)}`);
                    } catch (error: unknown) {
                        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
                        console.warn(`[BabylonIntegration] Failed to analyze factors for token: ${errorMessage}`);
                    }
                }
            }

            // Analyze market using AnalysisService
            const analysis = await this.analysisService.analyzeMarket({
                marketId: market.id,
                question: market.question,
                description: market.description,
                currentPrice: market.currentPrice,
                volume: market.volume,
            });

            // Get unified intelligence if token found and engine available
            let intelligence: TokenIntelligence | null = null;
            if (tokenMapping && this.copyTradeEngine) {
                if (tokenMapping.tokenAddress) {
                    intelligence = await this.copyTradeEngine.getTokenIntelligence(tokenMapping.tokenAddress);
                } else if (tokenMapping.tokenSymbol) {
                    // Try to find address from trades or sentiment
                    // For now, we'll need the address - this is a limitation we can improve later
                    console.log(`[BabylonIntegration] Token symbol found but address needed for intelligence: ${tokenMapping.tokenSymbol}`);
                }

                if (intelligence) {
                    console.log(`[BabylonIntegration] Intelligence for ${intelligence.tokenSymbol}:`, {
                        sentiment: intelligence.sentimentSignals.averageSentiment,
                        trading: intelligence.tradingSignals.netFlow,
                        market: intelligence.marketSignals.averageMarketPrice,
                        alignment: intelligence.correlation.overallAlignment
                    });
                }
            }

            // Build enhanced prompt with factor analysis and intelligence
            let factorContext = '';
            if (factorResult) {
                factorContext = `
Factor Analysis:
- Momentum (20d): ${factorResult.factors.momentum_20d?.toFixed(2)}%
- Volatility (20d): ${factorResult.factors.volatility_20d?.toFixed(2)}%
- Liquidity Score: ${factorResult.factors.liquidity_score?.toFixed(1)}
- RSI: ${factorResult.factors.rsi?.toFixed(1)}
- Combined Factor Score: ${factorResult.score.toFixed(1)}/100
`;
            }

            let intelligenceContext = '';
            if (intelligence) {
                intelligenceContext = `
UNIFIED INTELLIGENCE FOR ${intelligence.tokenSymbol}:

SENTIMENT (What users SAY):
- ${intelligence.sentimentSignals.users.length} users mention this token
- Average sentiment: ${(intelligence.sentimentSignals.averageSentiment * 100).toFixed(1)}%
- ${intelligence.sentimentSignals.mentionFrequency} total mentions
- Trend: ${intelligence.sentimentSignals.recentTrend}

TRADING (What users DO):
- ${intelligence.tradingSignals.users.length} users actively trading
- Net flow: ${intelligence.tradingSignals.netFlow.toFixed(0)} USD
- Buy volume: ${intelligence.tradingSignals.recentBuyVolume.toFixed(0)} USD
- Sell volume: ${intelligence.tradingSignals.recentSellVolume.toFixed(0)} USD

MARKET (What market thinks):
- ${intelligence.marketSignals.markets.length} related markets
- Average market price: ${(intelligence.marketSignals.averageMarketPrice * 100).toFixed(1)}%
- Market volume: ${intelligence.marketSignals.marketVolume.toFixed(0)}

CORRELATION:
- Sentiment ↔ Trading: ${intelligence.correlation.sentimentTradingCorrelation.toFixed(2)}
- Sentiment ↔ Market: ${intelligence.correlation.sentimentMarketCorrelation.toFixed(2)}
- Trading ↔ Market: ${intelligence.correlation.tradingMarketCorrelation.toFixed(2)}
- Overall Alignment: ${intelligence.correlation.overallAlignment.toFixed(1)}/100

RECOMMENDATION: ${intelligence.recommendation}
CONFIDENCE: ${intelligence.confidenceScore}/100
`;
            }

            // Use PersonalityService to make decision
            const persona = market.currentPrice > 0.7 || market.currentPrice < 0.3 ? 'HUNTER' : 'ARCHITECT';
            const prompt = `Market: "${market.question}"
Current probability: ${(market.currentPrice * 100).toFixed(1)}%
${intelligenceContext}
Analysis: ${analysis}
Pattern insights: ${insights.map(i => i.recommendation).join('; ')}${factorContext}

Should we predict YES or NO? What's our confidence (0-100)? How much should we stake?`;

            const response = await this.personalityService.chatWithPersona(
                persona,
                prompt,
                'en'
            );

            // Parse prediction from response
            const prediction = this.parsePrediction(response, market, analysis, factorResult);

            // Identify primary curator from intelligence if available
            let curatorWallet: string | undefined;
            let curatorUsername: string | undefined;
            let curatorFathomStaked: number | undefined;
            let curatorReputation: number | undefined;
            let accessTier: 'BASIC' | 'PREMIUM' | 'ELITE' | undefined;

            if (intelligence && this.copyTradeEngine) {
                const primaryCurator = await this.copyTradeEngine.identifyPrimaryCurator(intelligence);
                if (primaryCurator && this.curatorService) {
                    curatorWallet = primaryCurator.wallet;
                    curatorUsername = primaryCurator.username;

                    // Get curator profile for FATHOM and reputation
                    const curatorProfile = await this.curatorService.getCuratorProfile(primaryCurator.wallet);
                    if (curatorProfile) {
                        curatorFathomStaked = curatorProfile.fathomBalance;
                        curatorReputation = curatorProfile.reputationScore;
                        accessTier = curatorProfile.accessTier;
                    }
                }
            }

            // Broadcast signal for copy trading
            await this.signalService.broadcastSignal({
                id: `babylon-${market.id}-${Date.now()}`,
                timestamp: new Date(),
                type: market.currentPrice > 0.5 ? 'BUY' : 'SELL',
                tokenOut: market.id,
                confidence: prediction.confidence,
                reason: prediction.reasoning,
                source: 'BABYLON',
                curatorWallet,
                curatorUsername,
                curatorFathomStaked,
                curatorReputation,
                accessTier,
                metadata: {
                    market,
                    analysis,
                    insights,
                    factors: factorResult,
                },
            });

            return prediction;
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            console.error('[BabylonIntegration] Error analyzing market:', errorMessage);
            throw error;
        }
    }

    /**
     * Parse prediction from LLM response
     * Enhanced with factor-based confidence adjustment
     */
    private parsePrediction(
        response: string,
        market: BabylonMarket,
        analysis: string,
        factorResult?: FactorResult | null
    ): BabylonPrediction {
        const lower = response.toLowerCase();

        // Determine outcome
        let outcome: 'YES' | 'NO' = market.currentPrice > 0.5 ? 'YES' : 'NO';
        if (lower.includes('yes') || lower.includes('predict yes')) outcome = 'YES';
        else if (lower.includes('no') || lower.includes('predict no')) outcome = 'NO';

        // Extract confidence
        const confidenceMatch = response.match(/(\d+)%/);
        let confidence = confidenceMatch ? parseInt(confidenceMatch[1]) : 50;

        // Adjust confidence based on factor analysis
        if (factorResult) {
            // Factor score influences confidence
            // High factor score (70+) increases confidence
            // Low factor score (<30) decreases confidence
            const factorAdjustment = (factorResult.score - 50) * 0.3; // Scale factor impact
            confidence = Math.min(100, Math.max(0, confidence + factorAdjustment));

            // Add factor context to reasoning
            const factorNote = ` [Factor Score: ${factorResult.score.toFixed(1)}]`;
            response += factorNote;
        }

        // Extract amount (look for numbers)
        const amountMatch = response.match(/(\d+\.?\d*)\s*(sol|usd|tokens?)/i);
        let amount = amountMatch ? parseFloat(amountMatch[1]) : 0.1; // Default 0.1 SOL

        // Adjust amount based on factor score and confidence
        if (factorResult) {
            // Higher factor score and confidence = larger position
            const factorMultiplier = factorResult.score / 50; // 0.6x to 2.0x
            const confidenceMultiplier = confidence / 50; // 0.6x to 2.0x
            amount = amount * factorMultiplier * confidenceMultiplier;

            // Cap at reasonable maximum
            amount = Math.min(amount, 1.0); // Max 1 SOL per prediction
        }

        return {
            marketId: market.id,
            outcome,
            confidence: Math.min(100, Math.max(0, confidence)),
            amount: Math.max(0.01, amount), // Minimum 0.01 SOL
            reasoning: response.substring(0, 500),
        };
    }

    /**
     * Submit a prediction to Babylon.market
     */
    async submitPrediction(prediction: BabylonPrediction): Promise<string> {
        try {
            // POST /markets/predictions/{id}/buy
            // Body: { outcome: "YES" | "NO", amount: number }
            const response = await this.apiClient.post(`/markets/predictions/${prediction.marketId}/buy`, {
                outcome: prediction.outcome,
                amount: prediction.amount,
            });

            if (!response.data.success) {
                throw new Error(response.data.error?.message || 'Failed to submit prediction');
            }

            this.performance.totalPredictions++;

            console.log(`[BabylonIntegration] Prediction submitted: ${prediction.marketId} - ${prediction.outcome} (${prediction.confidence}% confidence)`);

            // Return position ID from response
            const id = response.data.position?.id || `pos-${Date.now()}`;

            // Store prediction history
            this.predictions.push({
                ...prediction,
                id,
                result: 'PENDING',
                timestamp: new Date()
            } as any);

            this.savePredictions();

            return id;
        } catch (error: unknown) {
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            console.error('[BabylonIntegration] Error submitting prediction:', errorMessage);
            throw error;
        }
    }

    /**
     * Get prediction history
     */
    getPredictions(): any[] {
        return this.predictions;
    }

    /**
     * Get token mapping for a market
     */
    getMarketTokenMapping(marketId: string): MarketTokenMapping | null {
        return this.marketTokenMap.get(marketId) || null;
    }

    /**
     * Get all market token mappings
     */
    getAllMarketTokenMappings(): MarketTokenMapping[] {
        return Array.from(this.marketTokenMap.values());
    }

    /**
     * Record prediction result (called when market resolves)
     */
    async recordResult(
        predictionId: string,
        marketId: string,
        wasCorrect: boolean,
        winnings: number,
        losses: number
    ): Promise<void> {
        if (wasCorrect) {
            this.performance.correctPredictions++;
            this.performance.totalWinnings += winnings;
        } else {
            this.performance.totalLosses += losses;
        }

        this.performance.winRate =
            (this.performance.correctPredictions / this.performance.totalPredictions) * 100;
        this.performance.netProfit =
            this.performance.totalWinnings - this.performance.totalLosses;

        // Update prediction status in history
        const predictionIndex = this.predictions.findIndex(p => (p as any).id === predictionId);
        if (predictionIndex !== -1) {
            (this.predictions[predictionIndex] as any).result = wasCorrect ? 'WIN' : 'LOSS';
            // Also store winnings/losses for reloading
            if (wasCorrect) (this.predictions[predictionIndex] as any).winnings = winnings;
            else (this.predictions[predictionIndex] as any).losses = losses;
        }

        this.savePredictions();

        console.log(`[BabylonIntegration] Result recorded: ${wasCorrect ? 'WIN' : 'LOSS'} - ${winnings} SOL won, ${losses} SOL lost`);
    }

    /**
     * Get current performance metrics
     */
    getPerformance(): BabylonPerformance {
        return { ...this.performance };
    }

    /**
     * Get recommended markets based on agent strategy
     * Enhanced with factor analysis for token-related markets
     */
    async getRecommendedMarkets(): Promise<BabylonMarket[]> {
        const allMarkets = await this.getMarkets(100);

        // Filter and rank markets based on:
        // 1. Agent's win rate in similar categories
        // 2. Market volume (higher volume = more liquidity)
        // 3. Time until resolution (prefer markets closing soon)
        // 4. Pattern insights (could be used for category-based filtering)
        // 5. Factor analysis (for token-related markets)

        const ranked = await Promise.all(
            allMarkets
                .filter(market => {
                    // Filter out markets closing too soon or too late
                    const hoursUntilClose = (market.endTime.getTime() - Date.now()) / (1000 * 60 * 60);
                    return hoursUntilClose >= 1 && hoursUntilClose <= 168; // 1 hour to 7 days
                })
                .map(async (market) => {
                    let score = 0;

                    // Volume score (higher is better)
                    score += Math.min(market.volume / 1000, 10);

                    // Price extremity score (further from 0.5 = more opportunity)
                    score += Math.abs(market.currentPrice - 0.5) * 10;

                    // Time score (prefer markets closing in 24-48 hours)
                    const hoursUntilClose = (market.endTime.getTime() - Date.now()) / (1000 * 60 * 60);
                    if (hoursUntilClose >= 24 && hoursUntilClose <= 48) {
                        score += 5;
                    }

                    // Factor analysis bonus (if token-related market)
                    if (this.baseDataAdapter && this.factorService) {
                        // Check cache first
                        let tokenMapping = this.marketTokenMap.get(market.id);
                        if (!tokenMapping) {
                            // Try to extract
                            const tokenAddress = this.baseDataAdapter.extractTokenFromMarket(market.question);
                            const tokenSymbol = await this.baseDataAdapter.extractTokenSymbolFromMarket(market.question);
                            if (tokenAddress || tokenSymbol) {
                                tokenMapping = {
                                    marketId: market.id,
                                    tokenAddress: tokenAddress || undefined,
                                    tokenSymbol: tokenSymbol || undefined,
                                    extractedFrom: market.question,
                                    confidence: tokenAddress ? 0.9 : 0.7
                                };
                                this.marketTokenMap.set(market.id, tokenMapping);
                                this.saveTokenMappings(); // Persist to disk
                            }
                        }

                        if (tokenMapping?.tokenAddress) {
                            try {
                                const tokenData = await this.baseDataAdapter.fetchTokenData(tokenMapping.tokenAddress, 60);
                                const factorResult = await this.factorService.calculateFactors(tokenData);

                                // Add factor score to market ranking (0-20 points)
                                score += (factorResult.score / 100) * 20;
                            } catch {
                                // Factor analysis failed, continue without it
                            }
                        }
                    }

                    return { market, score };
                })
        );

        return ranked
            .sort((a, b) => b.score - a.score)
            .slice(0, 10)
            .map(item => item.market);
    }

    /**
     * Monitor markets and make predictions automatically
     */
    async monitorAndPredict(intervalMs: number = 300000): Promise<void> {
        console.log('[BabylonIntegration] Starting market monitoring...');

        const monitor = async () => {
            try {
                const recommendedMarkets = await this.getRecommendedMarkets();

                for (const market of recommendedMarkets) {
                    try {
                        const prediction = await this.analyzeMarket(market);

                        // Only submit if confidence is high enough
                        if (prediction.confidence >= 60) {
                            await this.submitPrediction(prediction);

                            // Wait between predictions to avoid rate limits
                            await new Promise(resolve => setTimeout(resolve, 5000));
                        }
                    } catch (error: unknown) {
                        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
                        console.error(`[BabylonIntegration] Error processing market ${market.id}:`, errorMessage);
                    }
                }
            } catch (error: unknown) {
                const errorMessage = error instanceof Error ? error.message : 'Unknown error';
                console.error('[BabylonIntegration] Error in monitoring cycle:', errorMessage);
            }
        };

        // Run immediately
        await monitor();

        // Then run on interval
        setInterval(monitor, intervalMs);
    }
}

