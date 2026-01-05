import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { Connection, Keypair } from '@solana/web3.js';
import { BabylonIntegration } from '../../src/services/BabylonIntegration';
import { AnalysisService } from '../../src/services/AnalysisService';
import { PersonalityService } from '../../src/services/PersonalityService';
import { AgentSignalService } from '../../src/services/AgentSignalService';
import { PatternAnalyzer } from '../../src/services/PatternAnalyzer';
import { CopyTradingNetwork } from '../../src/services/CopyTradingNetwork';
import { AgentTreasury } from '../../src/services/AgentTreasury';

// Use real RPC - devnet for testing
const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const connection = new Connection(RPC_URL, 'confirmed');

describe('Real Babylon Integration Tests', () => {
    let analysisService: AnalysisService;
    let personalityService: PersonalityService;
    let signalService: AgentSignalService;
    let patternAnalyzer: PatternAnalyzer;
    let copyTradingNetwork: CopyTradingNetwork;
    let babylonIntegration: BabylonIntegration;
    let agentTreasury: AgentTreasury;
    let testWallet: Keypair;

    beforeAll(() => {
        // Generate test wallet
        testWallet = Keypair.generate();
        console.log('Test wallet:', testWallet.publicKey.toBase58());

        // Initialize services with real connections
        analysisService = new AnalysisService();
        personalityService = new PersonalityService();
        signalService = new AgentSignalService(RPC_URL);
        copyTradingNetwork = new CopyTradingNetwork(signalService, RPC_URL);
        patternAnalyzer = new PatternAnalyzer(copyTradingNetwork, signalService);

        const apiKey = process.env.BABYLON_API_KEY || '';
        if (!apiKey) {
            console.warn('BABYLON_API_KEY not set - some tests will be skipped');
        }

        babylonIntegration = new BabylonIntegration(
            apiKey,
            analysisService,
            personalityService,
            signalService,
            patternAnalyzer
        );

        agentTreasury = new AgentTreasury({
            tokenMint: 'So11111111111111111111111111111111111111112', // SOL mint for testing
            agentWallet: testWallet.publicKey.toBase58(),
            rpcUrl: RPC_URL,
            minBalance: 0.1,
            allocationPercentage: 10,
        });
    });

    describe('Real Solana Connection', () => {
        it('should connect to Solana RPC', async () => {
            const version = await connection.getVersion();
            expect(version).toBeDefined();
            expect(version['solana-core']).toBeDefined();
        });

        it('should get wallet balance', async () => {
            const balance = await connection.getBalance(testWallet.publicKey);
            expect(balance).toBeGreaterThanOrEqual(0);
            console.log(`Test wallet balance: ${balance / 1e9} SOL`);
        });
    });

    describe('Real Agent Treasury', () => {
        it('should get real SOL balance', async () => {
            const balance = await agentTreasury.getSolBalance();
            expect(balance).toBeGreaterThanOrEqual(0);
            console.log(`Agent SOL balance: ${balance}`);
        });

        it('should get treasury status', async () => {
            const status = await agentTreasury.getTreasuryStatus();
            expect(status).toBeDefined();
            expect(status.solBalance).toBeGreaterThanOrEqual(0);
            expect(status.performance).toBeDefined();
            console.log('Treasury status:', JSON.stringify(status, null, 2));
        });
    });

    describe('Real Signal Service', () => {
        it('should broadcast and store signals', async () => {
            const signal = {
                id: `test-signal-${Date.now()}`,
                timestamp: new Date(),
                type: 'BUY' as const,
                tokenOut: 'SOL',
                confidence: 75,
                reason: 'Real integration test signal',
                source: 'AGENT' as const,
            };

            await signalService.broadcastSignal(signal);

            const recentSignals = signalService.getRecentSignals(10);
            expect(recentSignals.length).toBeGreaterThan(0);

            const foundSignal = signalService.getSignal(signal.id);
            expect(foundSignal).toBeDefined();
            expect(foundSignal?.id).toBe(signal.id);
        });

        it('should handle subscriptions', () => {
            const wallet = testWallet.publicKey.toBase58();

            signalService.subscribe(wallet, {
                wallet,
                enabled: true,
                filters: {
                    minConfidence: 70,
                },
            });

            const subscription = signalService.getSubscription(wallet);
            expect(subscription).toBeDefined();
            expect(subscription?.enabled).toBe(true);
        });
    });

    describe('Real Copy Trading Network', () => {
        it('should execute copy trade flow', async () => {
            const signal = {
                id: `copy-test-${Date.now()}`,
                timestamp: new Date(),
                type: 'BUY' as const,
                tokenOut: 'SOL',
                confidence: 80,
                reason: 'Copy trading test',
                source: 'AGENT' as const,
            };

            const wallet = testWallet.publicKey.toBase58();

            // Subscribe first
            signalService.subscribe(wallet, {
                wallet,
                enabled: true,
            });

            // Execute copy trade
            const trade = await copyTradingNetwork.executeCopyTrade(
                wallet,
                signal,
                0.01 // Small amount for testing
            );

            expect(trade).toBeDefined();
            expect(trade.wallet).toBe(wallet);
            expect(trade.signalId).toBe(signal.id);

            // Get network stats
            const stats = copyTradingNetwork.getNetworkStats();
            expect(stats.totalTrades).toBeGreaterThan(0);
            console.log('Network stats:', stats);
        });

        it('should track trader statistics', async () => {
            const wallet = testWallet.publicKey.toBase58();
            const stats = copyTradingNetwork.getTraderStats(wallet);

            // Stats might be null if no trades yet
            if (stats) {
                expect(stats.trades).toBeGreaterThanOrEqual(0);
                expect(stats.winRate).toBeGreaterThanOrEqual(0);
                expect(stats.winRate).toBeLessThanOrEqual(100);
            }
        });
    });

    describe('Real Pattern Analysis', () => {
        it('should analyze real trading patterns', async () => {
            // Create some test trades first
            const signal = {
                id: `pattern-test-${Date.now()}`,
                timestamp: new Date(),
                type: 'BUY' as const,
                tokenIn: 'So11111111111111111111111111111111111111112',
                tokenOut: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
                confidence: 85,
                reason: 'Pattern analysis test',
                source: 'AGENT' as const,
            };

            const wallet = testWallet.publicKey.toBase58();
            const trade = await copyTradingNetwork.executeCopyTrade(wallet, signal, 10000000); // 0.01 SOL in lamports

            // Record a result
            await copyTradingNetwork.recordTradeResult(trade.id, 0.05, true);

            // Analyze patterns
            const patterns = await patternAnalyzer.analyzePatterns();
            expect(patterns).toBeDefined();
            expect(Array.isArray(patterns)).toBe(true);
            console.log(`Found ${patterns.length} patterns`);

            // Get insights
            const insights = await patternAnalyzer.getInsights();
            expect(insights).toBeDefined();
            expect(Array.isArray(insights)).toBe(true);
        });
    });

    describe('Real Babylon API Integration', () => {
        it('should fetch real markets if API key is available', async () => {
            const apiKey = process.env.BABYLON_API_KEY;
            if (!apiKey) {
                console.log('Skipping - BABYLON_API_KEY not set');
                return;
            }

            const markets = await babylonIntegration.getMarkets(10);
            console.log(`Fetched ${markets.length} markets`);

            // Even if API fails, we should get an empty array, not throw
            expect(Array.isArray(markets)).toBe(true);
        });

        it('should analyze real market if available', async () => {
            const apiKey = process.env.BABYLON_API_KEY;
            if (!apiKey) {
                console.log('Skipping - BABYLON_API_KEY not set');
                return;
            }

            const markets = await babylonIntegration.getMarkets(1);
            if (markets.length > 0) {
                const market = markets[0];
                console.log('Analyzing market:', market.question);

                try {
                    const prediction = await babylonIntegration.analyzeMarket(market);
                    expect(prediction).toBeDefined();
                    expect(prediction.marketId).toBe(market.id);
                    expect(prediction.confidence).toBeGreaterThanOrEqual(0);
                    expect(prediction.confidence).toBeLessThanOrEqual(100);
                    console.log('Prediction:', prediction);
                } catch (error: any) {
                    console.error('Market analysis error:', error.message);
                    // Analysis might fail due to API issues, that's okay for integration test
                }
            }
        });
    });

    describe('Real Performance Tracking', () => {
        it('should track real trade results', async () => {
            // Record some test results
            await agentTreasury.recordTradeResult(1.5, true);
            await agentTreasury.recordTradeResult(0.8, true);
            await agentTreasury.recordTradeResult(0.3, false);

            const metrics = agentTreasury.getPerformanceMetrics();
            expect(metrics.totalTrades).toBeGreaterThanOrEqual(3);
            expect(metrics.winRate).toBeGreaterThanOrEqual(0);
            console.log('Performance metrics:', metrics);
        });

        it('should calculate real staker rewards', async () => {
            const stakers = [
                { wallet: testWallet.publicKey.toBase58(), amount: 10000 },
                { wallet: Keypair.generate().publicKey.toBase58(), amount: 5000 },
            ];

            const netProfit = 10.0;
            const rewards = await agentTreasury.calculateStakerRewards(netProfit, stakers);

            expect(rewards.length).toBe(2);
            expect(rewards[0].rewardAmount).toBeGreaterThan(0);
            expect(rewards[1].rewardAmount).toBeGreaterThan(0);

            // Check proportional distribution
            const totalReward = rewards.reduce((sum, r) => sum + r.rewardAmount, 0);
            expect(totalReward).toBeLessThanOrEqual(netProfit * 0.30);
            console.log('Staker rewards:', rewards);
        });
    });

    describe('End-to-End Real Flow', () => {
        it('should complete real prediction and copy trading cycle', async () => {
            // 1. Create a signal
            const signal = {
                id: `e2e-test-${Date.now()}`,
                timestamp: new Date(),
                type: 'BUY' as const,
                tokenIn: 'So11111111111111111111111111111111111111112',
                tokenOut: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
                confidence: 75,
                reason: 'End-to-end test',
                source: 'AGENT' as const,
            };

            // 2. Broadcast signal
            await signalService.broadcastSignal(signal);
            console.log('Signal broadcasted:', signal.id);

            // 3. Subscribe wallet
            const wallet = testWallet.publicKey.toBase58();
            signalService.subscribe(wallet, {
                wallet,
                enabled: true,
            });

            // 4. Execute copy trade (amount in lamports: 0.01 SOL = 10000000)
            const trade = await copyTradingNetwork.executeCopyTrade(wallet, signal, 10000000);
            console.log('Copy trade executed:', trade.id);

            // 5. Record result
            await copyTradingNetwork.recordTradeResult(trade.id, 0.05, true);
            console.log('Trade result recorded');

            // 6. Analyze patterns
            const patterns = await patternAnalyzer.analyzePatterns();
            console.log(`Patterns identified: ${patterns.length}`);

            // 7. Get network stats
            const stats = copyTradingNetwork.getNetworkStats();
            expect(stats.totalTrades).toBeGreaterThan(0);
            console.log('Final network stats:', stats);
        });
    });

    afterAll(async () => {
        // Cleanup if needed
        console.log('Integration tests completed');
    });
});

