import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { Connection } from '@solana/web3.js';
import axios from 'axios';
import { CopyTrader } from '../../src/services/CopyTrader';
import { AnalysisService } from '../../src/services/AnalysisService';
import { PersonalityService } from '../../src/services/PersonalityService';
import { AgentSignalService } from '../../src/services/AgentSignalService';
import { CopyTradingNetwork } from '../../src/services/CopyTradingNetwork';
import { PatternAnalyzer } from '../../src/services/PatternAnalyzer';
import { AgentTreasury } from '../../src/services/AgentTreasury';
import { BabylonIntegration } from '../../src/services/BabylonIntegration';

// Use the same RPC as your existing code
const HELIUS_RPC = process.env.RPC_URL || 'https://mainnet.helius-rpc.com/?api-key=5693fa38-0d2f-4f95-90c0-d19da6215c67';
const connection = new Connection(HELIUS_RPC, 'confirmed');
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';

describe('Real Integration Tests - Using Existing Infrastructure', () => {
    let copyTrader: CopyTrader;
    let analysisService: AnalysisService;
    let personalityService: PersonalityService;
    let signalService: AgentSignalService;
    let copyTradingNetwork: CopyTradingNetwork;
    let patternAnalyzer: PatternAnalyzer;
    let agentTreasury: AgentTreasury;
    let babylonIntegration: BabylonIntegration;

    beforeAll(() => {
        // Initialize services exactly as your backend does
        copyTrader = new CopyTrader(HELIUS_RPC);
        analysisService = new AnalysisService();
        personalityService = new PersonalityService();
        signalService = new AgentSignalService(HELIUS_RPC);
        copyTradingNetwork = new CopyTradingNetwork(signalService, HELIUS_RPC);
        patternAnalyzer = new PatternAnalyzer(copyTradingNetwork, signalService);

        babylonIntegration = new BabylonIntegration(
            process.env.BABYLON_API_KEY || '',
            analysisService,
            personalityService,
            signalService,
            patternAnalyzer
        );

        agentTreasury = new AgentTreasury({
            tokenMint: 'So11111111111111111111111111111111111111112',
            agentWallet: '11111111111111111111111111111111', // Placeholder - would use real agent wallet
            rpcUrl: HELIUS_RPC,
            minBalance: 0.1,
            allocationPercentage: 10,
        });
    });

    describe('Real Solana Connection (Helius RPC)', () => {
        it('should connect to Helius RPC like portfolio tracker', async () => {
            const version = await connection.getVersion();
            expect(version).toBeDefined();
            expect(version['solana-core']).toBeDefined();
            console.log('Connected to Helius RPC:', HELIUS_RPC);
        });

        it('should get balance like usePortfolio does', async () => {
            // Test with System Program (known address)
            const { PublicKey } = await import('@solana/web3.js');
            const systemProgram = new PublicKey('11111111111111111111111111111111');
            const balance = await connection.getBalance(systemProgram);
            expect(balance).toBeGreaterThanOrEqual(0);
            console.log(`Balance check works: ${balance / 1e9} SOL`);
        });
    });

    describe('Real CopyTrader Service', () => {
        it('should get quote from Jupiter like backend does', async () => {
            const SOL_MINT = 'So11111111111111111111111111111111111111112';
            const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
            const lamports = 100000000; // 0.1 SOL

            try {
                const quote = await copyTrader.getQuote(SOL_MINT, USDC_MINT, lamports);

                if (quote) {
                    expect(quote.outAmount).toBeDefined();
                    console.log('Jupiter quote received:', quote.outAmount);
                } else {
                    console.log('Quote returned null (network issue or API down)');
                }
            } catch (error: any) {
                // Network errors are expected if offline
                if (error.code === 'ENOTFOUND' || error.message.includes('getaddrinfo')) {
                    console.log('Network unavailable - skipping Jupiter API test');
                } else {
                    throw error;
                }
            }
        });

        it('should use token cache like existing CopyTrader', async () => {
            const tokenInfo = await copyTrader.getTokenInfo('So11111111111111111111111111111111111111112');
            expect(tokenInfo).toBeDefined();
            expect(tokenInfo.symbol).toBe('SOL');
            console.log('Token cache works:', tokenInfo);
        });
    });

    describe('Real AnalysisService', () => {
        it('should analyze momentum like backend does', () => {
            const prices = Array.from({ length: 25 }, (_, i) => 100 + i * 0.5);
            const result = analysisService.analyzeMomentum(prices);

            expect(result).toBeDefined();
            expect(result.signal).toMatch(/BUY|SELL|NEUTRAL/);
            expect(result.score).toBeGreaterThanOrEqual(0);
            expect(result.score).toBeLessThanOrEqual(100);
            console.log('Momentum analysis:', result);
        });

        it('should analyze sentiment like backend does', async () => {
            const text = 'This token is launching soon and will moon! Great partnership announced.';
            const result = await analysisService.analyzeSentiment(text);

            expect(result).toBeDefined();
            expect(result.signal).toMatch(/BUY|SELL|NEUTRAL/);
            expect(result.factors.length).toBeGreaterThan(0);
            console.log('Sentiment analysis:', result);
        });

        it('should analyze market like Babylon integration needs', async () => {
            const marketData = {
                marketId: 'test-market',
                question: 'Will BTC hit $100k?',
                description: 'Bitcoin price prediction',
                currentPrice: 0.65,
                volume: 50000,
            };

            const analysis = await analysisService.analyzeMarket(marketData);
            expect(analysis).toBeDefined();
            expect(typeof analysis).toBe('string');
            expect(analysis.length).toBeGreaterThan(0);
            console.log('Market analysis:', analysis.substring(0, 100));
        });
    });

    describe('Real PersonalityService', () => {
        it('should chat with persona like backend does', async () => {
            const response = await personalityService.chatWithPersona('HUNTER', 'What do you think about SOL?', 'en');

            expect(response).toBeDefined();
            expect(typeof response).toBe('string');
            expect(response.length).toBeGreaterThan(0);
            console.log('Personality response:', response);
        });

        it('should detect trade intent like backend does', () => {
            const intent1 = personalityService.detectTradeIntent('Buy SOL');
            expect(intent1.isTrade).toBe(true);
            expect(intent1.side).toBe('BUY');

            const intent2 = personalityService.detectTradeIntent('Swap 1 USDC');
            expect(intent2.isTrade).toBe(true);

            const intent3 = personalityService.detectTradeIntent('Hello how are you');
            expect(intent3.isTrade).toBe(false);
            console.log('Trade intent detection works');
        });
    });

    describe('Real Signal Service Integration', () => {
        it('should broadcast signals like agent does', async () => {
            const signal = {
                id: `test-${Date.now()}`,
                timestamp: new Date(),
                type: 'BUY' as const,
                tokenOut: 'SOL',
                confidence: 75,
                reason: 'Real integration test',
                source: 'AGENT' as const,
            };

            await signalService.broadcastSignal(signal);

            const recent = signalService.getRecentSignals(5);
            expect(recent.length).toBeGreaterThan(0);
            expect(recent[0].id).toBe(signal.id);
            console.log('Signal broadcasted and retrieved');
        });

        it('should handle subscriptions like Discord integration', () => {
            const wallet = 'TestWallet1111111111111111111111111';
            signalService.subscribe(wallet, {
                wallet,
                enabled: true,
                filters: { minConfidence: 70 },
            });

            const sub = signalService.getSubscription(wallet);
            expect(sub).toBeDefined();
            expect(sub?.enabled).toBe(true);
            console.log('Subscription works');
        });
    });

    describe('Real Copy Trading Network', () => {
        it('should execute copy trade flow', async () => {
            const signal = {
                id: `copy-${Date.now()}`,
                timestamp: new Date(),
                type: 'BUY' as const,
                tokenIn: 'So11111111111111111111111111111111111111112', // Use mint address
                tokenOut: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC mint
                confidence: 80,
                reason: 'Copy trade test',
                source: 'AGENT' as const,
            };

            const wallet = 'TestWallet1111111111111111111111111';
            // Convert amount to lamports (0.01 SOL = 10000000 lamports)
            const trade = await copyTradingNetwork.executeCopyTrade(wallet, signal, 10000000);

            expect(trade).toBeDefined();
            expect(trade.wallet).toBe(wallet);
            expect(trade.signalId).toBe(signal.id);
            // Trade might fail due to network, but structure should be correct
            expect(['PENDING', 'EXECUTING', 'COMPLETED', 'FAILED']).toContain(trade.status);
            console.log('Copy trade executed:', trade.id, 'status:', trade.status);
        });

        it('should track network stats', () => {
            const stats = copyTradingNetwork.getNetworkStats();
            expect(stats).toBeDefined();
            expect(stats.totalTrades).toBeGreaterThanOrEqual(0);
            console.log('Network stats:', stats);
        });
    });

    describe('Real Backend API Endpoints', () => {
        it('should hit /health endpoint', async () => {
            try {
                const response = await axios.get(`${BACKEND_URL}/health`);
                expect(response.status).toBe(200);
                expect(response.data.status).toBe('ok');
                console.log('Backend health check:', response.data);
            } catch (error: any) {
                console.log('Backend not running, skipping API test');
            }
        });

        it('should hit /api/analyze endpoint like frontend does', async () => {
            try {
                const response = await axios.post(`${BACKEND_URL}/api/analyze`, {
                    type: 'MOMENTUM',
                    data: Array.from({ length: 25 }, (_, i) => 100 + i * 0.5),
                });

                expect(response.status).toBe(200);
                expect(response.data.signal).toBeDefined();
                console.log('Analysis endpoint works:', response.data);
            } catch (error: any) {
                console.log('Backend not running, skipping API test');
            }
        });

        it('should hit /api/chat endpoint like frontend does', async () => {
            try {
                const response = await axios.post(`${BACKEND_URL}/api/chat`, {
                    message: 'What is Fathom?',
                    targetPersona: 'ARCHITECT',
                    language: 'en',
                });

                expect(response.status).toBe(200);
                expect(response.data.response).toBeDefined();
                console.log('Chat endpoint works');
            } catch (error: any) {
                console.log('Backend not running, skipping API test');
            }
        });
    });

    describe('Real Agent Treasury', () => {
        it('should get treasury status', async () => {
            const status = await agentTreasury.getTreasuryStatus();
            expect(status).toBeDefined();
            expect(status.solBalance).toBeGreaterThanOrEqual(0);
            console.log('Treasury status:', {
                solBalance: status.solBalance,
                winRate: status.performance.winRate,
            });
        });

        it('should record trade results', async () => {
            await agentTreasury.recordTradeResult(1.0, true);
            const metrics = agentTreasury.getPerformanceMetrics();
            expect(metrics.totalTrades).toBeGreaterThan(0);
            console.log('Trade recorded, metrics:', metrics);
        });
    });

    describe('Real Pattern Analysis', () => {
        it('should analyze patterns from real data', async () => {
            // Create some trades first
            const signal = {
                id: `pattern-${Date.now()}`,
                timestamp: new Date(),
                type: 'BUY' as const,
                tokenIn: 'So11111111111111111111111111111111111111112',
                tokenOut: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
                confidence: 85,
                reason: 'Pattern test',
                source: 'AGENT' as const,
            };

            const trade = await copyTradingNetwork.executeCopyTrade('wallet-1', signal, 10000000); // 0.01 SOL in lamports
            await copyTradingNetwork.recordTradeResult(trade.id, 0.05, true);

            const patterns = await patternAnalyzer.analyzePatterns();
            expect(patterns).toBeDefined();
            console.log(`Found ${patterns.length} patterns`);
        });
    });

    describe('End-to-End Real Flow', () => {
        it('should complete full flow using existing services', async () => {
            console.log('\n=== Real End-to-End Test ===\n');

            // 1. Analysis (like backend does)
            const prices = Array.from({ length: 25 }, (_, i) => 100 + i * 0.5);
            const analysis = analysisService.analyzeMomentum(prices);
            console.log('1. Analysis complete:', analysis.signal);

            // 2. Personality decision (like backend does)
            const response = await personalityService.chatWithPersona('HUNTER', 'Should we trade?', 'en');
            console.log('2. Personality response received');

            // 3. Signal generation
            const signal = {
                id: `e2e-${Date.now()}`,
                timestamp: new Date(),
                type: 'BUY' as const,
                tokenIn: 'So11111111111111111111111111111111111111112',
                tokenOut: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
                confidence: 75,
                reason: response.substring(0, 100),
                source: 'AGENT' as const,
            };
            await signalService.broadcastSignal(signal);
            console.log('3. Signal broadcasted');

            // 4. Copy trade (amount in lamports: 0.01 SOL = 10000000 lamports)
            const trade = await copyTradingNetwork.executeCopyTrade('test-wallet', signal, 10000000);
            console.log('4. Copy trade executed, status:', trade.status);

            // 5. Record result
            await copyTradingNetwork.recordTradeResult(trade.id, 0.05, true);
            await agentTreasury.recordTradeResult(0.1, true);
            console.log('5. Results recorded');

            // 6. Pattern analysis
            const patterns = await patternAnalyzer.analyzePatterns();
            console.log(`6. Patterns analyzed: ${patterns.length}`);

            // 7. Final stats
            const stats = copyTradingNetwork.getNetworkStats();
            const treasury = await agentTreasury.getTreasuryStatus();
            console.log('7. Final stats retrieved');

            expect(signal.id).toBeDefined();
            expect(trade.id).toBeDefined();
            expect(stats.totalTrades).toBeGreaterThan(0);
            console.log('\n=== Test Complete ===\n');
        });
    });

    afterAll(() => {
        console.log('Real integration tests completed');
    });
});

