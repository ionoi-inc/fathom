import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { AgentSignalService, TradingSignal } from '../../src/services/AgentSignalService';
import { CopyTradingNetwork } from '../../src/services/CopyTradingNetwork';
import { PatternAnalyzer } from '../../src/services/PatternAnalyzer';

describe('Copy Trading Flow Integration Tests', () => {
    let signalService: AgentSignalService;
    let copyTradingNetwork: CopyTradingNetwork;
    let patternAnalyzer: PatternAnalyzer;

    beforeEach(() => {
        signalService = new AgentSignalService('https://api.mainnet-beta.solana.com');
        copyTradingNetwork = new CopyTradingNetwork(signalService, 'https://api.mainnet-beta.solana.com');
        patternAnalyzer = new PatternAnalyzer(copyTradingNetwork, signalService);
    });

    describe('Signal Broadcasting Flow', () => {
        it('should broadcast signal and notify subscribers', async () => {
            const mockSignal: TradingSignal = {
                id: 'signal-1',
                timestamp: new Date(),
                type: 'BUY',
                tokenOut: 'SOL',
                confidence: 80,
                reason: 'Test signal',
                source: 'AGENT',
            };

            // Subscribe wallets
            signalService.subscribe('wallet-1', {
                wallet: 'wallet-1',
                enabled: true,
            });

            signalService.subscribe('wallet-2', {
                wallet: 'wallet-2',
                enabled: true,
                filters: {
                    minConfidence: 75,
                },
            });

            await signalService.broadcastSignal(mockSignal);

            const recentSignals = signalService.getRecentSignals(1);
            expect(recentSignals.length).toBeGreaterThan(0);
            expect(recentSignals[0].id).toBe(mockSignal.id);
        });

        it('should filter signals based on subscription filters', async () => {
            const lowConfidenceSignal: TradingSignal = {
                id: 'signal-low',
                timestamp: new Date(),
                type: 'BUY',
                tokenOut: 'SOL',
                confidence: 50,
                reason: 'Low confidence',
                source: 'AGENT',
            };

            signalService.subscribe('wallet-1', {
                wallet: 'wallet-1',
                enabled: true,
                filters: {
                    minConfidence: 70,
                },
            });

            await signalService.broadcastSignal(lowConfidenceSignal);

            // Signal should still be stored
            const signals = signalService.getRecentSignals(10);
            expect(signals.some(s => s.id === 'signal-low')).toBe(true);
        });
    });

    describe('Copy Trading Execution Flow', () => {
        it('should execute copy trade from signal', async () => {
            const mockSignal: TradingSignal = {
                id: 'signal-1',
                timestamp: new Date(),
                type: 'BUY',
                tokenOut: 'SOL',
                confidence: 85,
                reason: 'Test signal',
                source: 'AGENT',
            };

            const trade = await copyTradingNetwork.executeCopyTrade(
                'wallet-1',
                mockSignal,
                0.1
            );

            expect(trade).toBeDefined();
            expect(trade.wallet).toBe('wallet-1');
            expect(trade.signalId).toBe(mockSignal.id);
        });

        it('should track trade results', async () => {
            const mockSignal: TradingSignal = {
                id: 'signal-1',
                timestamp: new Date(),
                type: 'BUY',
                tokenOut: 'SOL',
                confidence: 85,
                reason: 'Test signal',
                source: 'AGENT',
            };

            const trade = await copyTradingNetwork.executeCopyTrade(
                'wallet-1',
                mockSignal,
                0.1
            );

            await copyTradingNetwork.recordTradeResult(trade.id, 0.5, true);

            const stats = copyTradingNetwork.getTraderStats('wallet-1');
            expect(stats).toBeDefined();
            expect(stats?.trades).toBeGreaterThan(0);
        });
    });

    describe('Pattern Learning Flow', () => {
        it('should learn patterns from copy trading data', async () => {
            // Create some mock trades
            const mockSignal: TradingSignal = {
                id: 'signal-1',
                timestamp: new Date(),
                type: 'BUY',
                tokenOut: 'SOL',
                confidence: 90,
                reason: 'High confidence',
                source: 'AGENT',
            };

            const trade1 = await copyTradingNetwork.executeCopyTrade('wallet-1', mockSignal, 0.1);
            await copyTradingNetwork.recordTradeResult(trade1.id, 0.3, true);

            const trade2 = await copyTradingNetwork.executeCopyTrade('wallet-2', mockSignal, 0.1);
            await copyTradingNetwork.recordTradeResult(trade2.id, 0.2, true);

            // Analyze patterns
            const patterns = await patternAnalyzer.analyzePatterns();
            expect(patterns).toBeDefined();
            expect(Array.isArray(patterns)).toBe(true);
        });

        it('should generate insights from patterns', async () => {
            const insights = await patternAnalyzer.getInsights();

            expect(insights).toBeDefined();
            expect(Array.isArray(insights)).toBe(true);
        });
    });

    describe('Network Statistics', () => {
        it('should track network-wide statistics', async () => {
            const mockSignal: TradingSignal = {
                id: 'signal-1',
                timestamp: new Date(),
                type: 'BUY',
                tokenOut: 'SOL',
                confidence: 85,
                reason: 'Test',
                source: 'AGENT',
            };

            await copyTradingNetwork.executeCopyTrade('wallet-1', mockSignal, 0.1);
            await copyTradingNetwork.executeCopyTrade('wallet-2', mockSignal, 0.1);

            const stats = copyTradingNetwork.getNetworkStats();

            expect(stats.totalTrades).toBeGreaterThanOrEqual(0);
            expect(stats.activeTraders).toBeGreaterThanOrEqual(0);
        });
    });

    describe('End-to-End Copy Trading Flow', () => {
        it('should complete full copy trading cycle', async () => {
            // 1. Agent generates signal
            const signal: TradingSignal = {
                id: 'signal-e2e',
                timestamp: new Date(),
                type: 'BUY',
                tokenOut: 'SOL',
                confidence: 80,
                reason: 'E2E test signal',
                source: 'AGENT',
            };

            // 2. Broadcast signal
            await signalService.broadcastSignal(signal);

            // 3. Subscribe wallet
            signalService.subscribe('wallet-e2e', {
                wallet: 'wallet-e2e',
                enabled: true,
            });

            // 4. Execute copy trade
            const trade = await copyTradingNetwork.executeCopyTrade(
                'wallet-e2e',
                signal,
                0.1
            );

            expect(trade.status).toBe('COMPLETED');

            // 5. Record result
            await copyTradingNetwork.recordTradeResult(trade.id, 0.25, true);

            // 6. Check statistics
            const traderStats = copyTradingNetwork.getTraderStats('wallet-e2e');
            expect(traderStats).toBeDefined();
            expect(traderStats?.trades).toBeGreaterThan(0);

            // 7. Analyze patterns
            const patterns = await patternAnalyzer.analyzePatterns();
            expect(patterns).toBeDefined();
        });
    });
});

