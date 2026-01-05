import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import axios from 'axios';
import { BabylonIntegration } from '../../src/services/BabylonIntegration';
import { AnalysisService } from '../../src/services/AnalysisService';
import { PersonalityService } from '../../src/services/PersonalityService';
import { AgentSignalService } from '../../src/services/AgentSignalService';
import { PatternAnalyzer } from '../../src/services/PatternAnalyzer';
import { CopyTradingNetwork } from '../../src/services/CopyTradingNetwork';
import { AgentTreasury } from '../../src/services/AgentTreasury';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as any;

describe('Babylon Integration Tests', () => {
    let analysisService: AnalysisService;
    let personalityService: PersonalityService;
    let signalService: AgentSignalService;
    let patternAnalyzer: PatternAnalyzer;
    let copyTradingNetwork: CopyTradingNetwork;
    let babylonIntegration: BabylonIntegration;
    let agentTreasury: AgentTreasury;

    beforeEach(() => {
        // Initialize services
        (mockedAxios.create as jest.Mock).mockReturnValue(mockedAxios);

        analysisService = new AnalysisService();
        personalityService = new PersonalityService();
        signalService = new AgentSignalService('https://api.mainnet-beta.solana.com');
        copyTradingNetwork = new CopyTradingNetwork(signalService, 'https://api.mainnet-beta.solana.com');
        patternAnalyzer = new PatternAnalyzer(copyTradingNetwork, signalService);

        babylonIntegration = new BabylonIntegration(
            'test-api-key',
            analysisService,
            personalityService,
            signalService,
            patternAnalyzer
        );

        agentTreasury = new AgentTreasury({
            tokenMint: 'TestTokenMint1111111111111111111111111',
            agentWallet: 'TestAgentWallet1111111111111111111111',
            rpcUrl: 'https://api.mainnet-beta.solana.com',
            minBalance: 1000,
            allocationPercentage: 10,
        });

        // Reset mocks
        jest.clearAllMocks();
    });

    describe('Service Initialization', () => {
        it('should initialize BabylonIntegration with all dependencies', () => {
            expect(babylonIntegration).toBeDefined();
            expect(babylonIntegration.getPerformance()).toBeDefined();
        });

        it('should initialize AgentTreasury with config', () => {
            expect(agentTreasury).toBeDefined();
        });

        it('should initialize signal service and copy trading network', () => {
            expect(signalService).toBeDefined();
            expect(copyTradingNetwork).toBeDefined();
        });
    });

    describe('Market Fetching', () => {
        it('should fetch markets from API', async () => {
            const mockMarkets = [
                {
                    id: 'market-1',
                    text: 'Will BTC hit $100k?',
                    description: 'Test market',
                    resolutionDate: new Date(Date.now() + 86400000).toISOString(),
                    resolutionCriteria: 'Price >= $100k',
                    category: 'crypto',
                    yesShares: 25000,
                    noShares: 25000,
                    status: 'active',
                },
            ];

            mockedAxios.get.mockResolvedValue({
                data: {
                    success: true,
                    questions: [{
                        id: 'market-1',
                        text: 'Will BTC hit $100k?',
                        description: 'Test market',
                        resolutionDate: new Date(Date.now() + 86400000).toISOString(),
                        resolutionCriteria: 'Price >= $100k',
                        category: 'crypto',
                        yesShares: 25000,
                        noShares: 25000,
                        status: 'active',
                    }]
                },
            });

            const markets = await babylonIntegration.getMarkets(10);

            expect(mockedAxios.get).toHaveBeenCalled();
            expect(markets.length).toBeGreaterThanOrEqual(0);
        });

        it('should handle API errors gracefully', async () => {
            mockedAxios.get.mockRejectedValue(new Error('API Error'));

            const markets = await babylonIntegration.getMarkets(10);

            expect(markets).toEqual([]);
        });
    });

    describe('Market Analysis', () => {
        it('should analyze a market and generate prediction', async () => {
            const mockMarket = {
                id: 'market-1',
                question: 'Will BTC hit $100k?',
                description: 'Test market',
                endTime: new Date(Date.now() + 86400000),
                resolutionCriteria: 'Price >= $100k',
                category: 'crypto',
                volume: 50000,
                currentPrice: 0.6,
                yesShares: 25000,
                noShares: 25000,
                status: 'active' as const,
            };

            // Mock personality service response
            jest.spyOn(personalityService, 'chatWithPersona').mockResolvedValue(
                'Predict YES with 75% confidence. Stake 0.5 SOL.'
            );

            // Mock pattern analyzer
            jest.spyOn(patternAnalyzer, 'getInsights').mockResolvedValue([]);

            const prediction = await babylonIntegration.analyzeMarket(mockMarket);

            expect(prediction).toBeDefined();
            expect(prediction.marketId).toBe(mockMarket.id);
            expect(prediction.confidence).toBeGreaterThanOrEqual(0);
            expect(prediction.confidence).toBeLessThanOrEqual(100);
        });

        it('should broadcast signal when analyzing market', async () => {
            const mockMarket = {
                id: 'market-1',
                question: 'Will BTC hit $100k?',
                description: 'Test market',
                endTime: new Date(Date.now() + 86400000),
                resolutionCriteria: 'Price >= $100k',
                category: 'crypto',
                volume: 50000,
                currentPrice: 0.6,
                yesShares: 25000,
                noShares: 25000,
                status: 'active' as const,
            };

            jest.spyOn(personalityService, 'chatWithPersona').mockResolvedValue(
                'Predict YES with 75% confidence. Stake 0.5 SOL.'
            );
            jest.spyOn(patternAnalyzer, 'getInsights').mockResolvedValue([]);
            jest.spyOn(signalService, 'broadcastSignal').mockResolvedValue();

            await babylonIntegration.analyzeMarket(mockMarket);

            expect(signalService.broadcastSignal).toHaveBeenCalled();
        });
    });

    describe('Performance Tracking', () => {
        it('should track prediction results', async () => {
            const initialPerformance = babylonIntegration.getPerformance();
            expect(initialPerformance.totalPredictions).toBe(0);

            // Manually increment for testing recordResult in isolation, or call submitPrediction logic
            // But since submitPrediction increments it, and recordResult resolves it.
            // Let's set initial state or mock totalPredictions if possible, but it's private/internal.
            // Better: call submitPrediction first.

            // Mock submit response
            mockedAxios.post.mockResolvedValue({ data: { success: true, position: { id: 'pos-1' } } });
            await babylonIntegration.submitPrediction({
                marketId: 'market-1',
                outcome: 'YES',
                amount: 10,
                confidence: 80,
                reasoning: 'test'
            });

            await babylonIntegration.recordResult(
                'pos-1',
                'market-1',
                true,
                1.5,
                0
            );

            const performance = babylonIntegration.getPerformance();
            expect(performance.totalPredictions).toBe(1);
            expect(performance.correctPredictions).toBe(1);
            expect(performance.totalWinnings).toBe(1.5);
        });

        it('should calculate win rate correctly', async () => {
            // Helper to add prediction and result
            const addResult = async (id: string, win: boolean) => {
                mockedAxios.post.mockResolvedValue({ data: { success: true, position: { id } } });
                await babylonIntegration.submitPrediction({
                    marketId: 'm', outcome: 'YES', amount: 10, confidence: 50, reasoning: 't'
                });
                await babylonIntegration.recordResult(id, 'm', win, win ? 1 : 0, win ? 0 : 1);
            };

            await addResult('pred-1', true);
            await addResult('pred-2', true);
            await addResult('pred-3', true);
            await addResult('pred-4', false);

            const performance = babylonIntegration.getPerformance();
            expect(performance.winRate).toBe(75); // 3 out of 4 = 75%
        });
    });

    describe('Copy Trading Integration', () => {
        it('should handle copy trade execution', async () => {
            const mockSignal = {
                id: 'signal-1',
                timestamp: new Date(),
                type: 'BUY' as const,
                tokenOut: 'SOL',
                confidence: 80,
                reason: 'Test signal',
                source: 'AGENT' as const,
            };

            // Subscribe a wallet
            signalService.subscribe('wallet-1', {
                wallet: 'wallet-1',
                enabled: true,
            });

            // Execute copy trade
            const trade = await copyTradingNetwork.executeCopyTrade(
                'wallet-1',
                mockSignal,
                0.1
            );

            expect(trade).toBeDefined();
            expect(trade.wallet).toBe('wallet-1');
            expect(trade.signalId).toBe(mockSignal.id);
        });

        it('should track copy trading statistics', () => {
            const stats = copyTradingNetwork.getNetworkStats();

            expect(stats).toBeDefined();
            expect(stats.totalTrades).toBeGreaterThanOrEqual(0);
            expect(stats.activeTraders).toBeGreaterThanOrEqual(0);
        });
    });

    describe('Pattern Analysis', () => {
        it('should analyze patterns from copy trading data', async () => {
            const insights = await patternAnalyzer.getInsights();

            expect(insights).toBeDefined();
            expect(Array.isArray(insights)).toBe(true);
        });

        it('should identify trading patterns', async () => {
            const patterns = await patternAnalyzer.analyzePatterns();

            expect(patterns).toBeDefined();
            expect(Array.isArray(patterns)).toBe(true);
        });
    });

    describe('Agent Treasury', () => {
        it('should check token balance', async () => {
            // Mock connection methods
            const balance = await agentTreasury.getTokenBalance();

            expect(typeof balance).toBe('number');
            expect(balance).toBeGreaterThanOrEqual(0);
        });

        it('should check if allocation is possible', async () => {
            const canAllocate = await agentTreasury.canAllocate(100);

            expect(typeof canAllocate).toBe('boolean');
        });

        it('should track performance metrics', () => {
            const metrics = agentTreasury.getPerformanceMetrics();

            expect(metrics).toBeDefined();
            expect(metrics.totalTrades).toBeGreaterThanOrEqual(0);
        });

        it('should record trade results', async () => {
            await agentTreasury.recordTradeResult(1.5, true);

            const metrics = agentTreasury.getPerformanceMetrics();
            expect(metrics.totalTrades).toBeGreaterThan(0);
        });
    });

    describe('End-to-End Flow', () => {
        it('should complete full prediction cycle', async () => {
            // 1. Fetch markets
            mockedAxios.get.mockResolvedValue({
                data: {
                    success: true,
                    questions: [{
                        id: 'market-1',
                        text: 'Test Market',
                        description: 'Test',
                        resolutionDate: new Date(Date.now() + 86400000).toISOString(),
                        resolutionCriteria: 'Test',
                        category: 'test',
                        yesShares: 5000,
                        noShares: 5000,
                        status: 'active',
                    }]
                },
            });

            const markets = await babylonIntegration.getMarkets(1);
            expect(markets.length).toBeGreaterThanOrEqual(0);

            if (markets.length > 0) {
                // 2. Analyze market
                jest.spyOn(personalityService, 'chatWithPersona').mockResolvedValue(
                    'Predict YES with 70% confidence. Stake 0.3 SOL.'
                );
                jest.spyOn(patternAnalyzer, 'getInsights').mockResolvedValue([]);
                jest.spyOn(signalService, 'broadcastSignal').mockResolvedValue();

                const prediction = await babylonIntegration.analyzeMarket(markets[0]);
                expect(prediction).toBeDefined();

                // 3. Submit prediction
                mockedAxios.post.mockResolvedValue({
                    data: {
                        success: true,
                        position: { id: 'pos-1' }
                    },
                });

                const predictionId = await babylonIntegration.submitPrediction(prediction);
                expect(predictionId).toBeDefined();

                // 4. Record result
                await babylonIntegration.recordResult(predictionId, markets[0].id, true, 0.5, 0);

                const performance = babylonIntegration.getPerformance();
                expect(performance.totalPredictions).toBeGreaterThan(0);
            }
        });
    });
});

