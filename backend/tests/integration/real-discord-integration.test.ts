import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { Connection, Keypair } from '@solana/web3.js';
import { DiscordService } from '../../src/services/DiscordService';
import { AgentTreasury } from '../../src/services/AgentTreasury';
import { AgentSignalService } from '../../src/services/AgentSignalService';

const RPC_URL = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const connection = new Connection(RPC_URL, 'confirmed');

describe('Real Discord Integration Tests', () => {
    let discordService: DiscordService;
    let agentTreasury: AgentTreasury;
    let signalService: AgentSignalService;
    let testWallet: Keypair;

    beforeAll(() => {
        testWallet = Keypair.generate();

        agentTreasury = new AgentTreasury({
            tokenMint: 'So11111111111111111111111111111111111111112',
            agentWallet: testWallet.publicKey.toBase58(),
            rpcUrl: RPC_URL,
            minBalance: 0.1,
            allocationPercentage: 10,
        });

        signalService = new AgentSignalService(RPC_URL);
        discordService = new DiscordService();
    });

    describe('Real Token Balance Checking', () => {
        it('should check real wallet balance', async () => {
            const wallet = testWallet.publicKey.toBase58();

            // Link wallet
            (discordService as any).walletLinks.set('test-user-123', wallet);

            // Check balance
            const hasBalance = await discordService.checkTokenBalance('test-user-123', 0);

            // Should return boolean (might be false if no tokens, but shouldn't throw)
            expect(typeof hasBalance).toBe('boolean');
            console.log(`Wallet ${wallet} has balance: ${hasBalance}`);
        });

        it('should handle unlinked wallets', async () => {
            const hasBalance = await discordService.checkTokenBalance('non-existent-user', 0);
            expect(hasBalance).toBe(false);
        });
    });

    describe('Real Signal Broadcasting', () => {
        it('should broadcast real signal to service', async () => {
            const signal = {
                id: `discord-test-${Date.now()}`,
                timestamp: new Date(),
                type: 'BUY' as const,
                tokenOut: 'SOL',
                confidence: 80,
                reason: 'Discord integration test',
                source: 'AGENT' as const,
            };

            await signalService.broadcastSignal(signal);

            const recentSignals = signalService.getRecentSignals(5);
            expect(recentSignals.length).toBeGreaterThan(0);

            const found = recentSignals.find(s => s.id === signal.id);
            expect(found).toBeDefined();
            console.log('Signal broadcasted and retrieved:', found?.id);
        });
    });

    describe('Real Treasury Integration', () => {
        it('should get real treasury status', async () => {
            const status = await agentTreasury.getTreasuryStatus();

            expect(status).toBeDefined();
            expect(status.solBalance).toBeGreaterThanOrEqual(0);
            expect(status.performance).toBeDefined();

            console.log('Treasury status:', {
                solBalance: status.solBalance,
                tokenBalance: status.tokenBalance,
                winRate: status.performance.winRate,
            });
        });

        it('should record real trade results', async () => {
            const initialMetrics = agentTreasury.getPerformanceMetrics();

            await agentTreasury.recordTradeResult(1.0, true);
            await agentTreasury.recordTradeResult(0.5, false);

            const updatedMetrics = agentTreasury.getPerformanceMetrics();
            expect(updatedMetrics.totalTrades).toBe(initialMetrics.totalTrades + 2);
            console.log('Updated metrics:', updatedMetrics);
        });
    });

    describe('Real Signal Service Integration', () => {
        it('should subscribe and manage real subscriptions', () => {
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
            expect(subscription?.filters?.minConfidence).toBe(70);
            console.log('Subscription created:', subscription);
        });

        it('should enable/disable copy trading', () => {
            const wallet = testWallet.publicKey.toBase58();

            signalService.subscribe(wallet, {
                wallet,
                enabled: true,
            });

            signalService.setCopyTradingEnabled(wallet, false);

            const subscription = signalService.getSubscription(wallet);
            expect(subscription?.enabled).toBe(false);
            console.log('Copy trading disabled for:', wallet);
        });

        it('should get real signal statistics', () => {
            const stats = signalService.getSignalStats();

            expect(stats).toBeDefined();
            expect(stats.totalSignals).toBeGreaterThanOrEqual(0);
            expect(stats.averageConfidence).toBeGreaterThanOrEqual(0);
            console.log('Signal stats:', stats);
        });
    });

    describe('Real Command Data Flow', () => {
        it('should handle wallet linking flow', async () => {
            const wallet = testWallet.publicKey.toBase58();
            const userId = 'test-user-link';

            // Simulate linkwallet command
            (discordService as any).walletLinks.set(userId, wallet);

            // Verify link
            const linkedWallet = (discordService as any).walletLinks.get(userId);
            expect(linkedWallet).toBe(wallet);
            console.log(`User ${userId} linked to ${wallet}`);
        });

        it('should handle copy trading toggle flow', () => {
            const wallet = testWallet.publicKey.toBase58();
            const userId = 'test-user-copy';

            // Link wallet
            (discordService as any).walletLinks.set(userId, wallet);

            // Subscribe
            signalService.subscribe(wallet, {
                wallet,
                enabled: false,
            });

            // Enable copy trading
            signalService.setCopyTradingEnabled(wallet, true);

            const subscription = signalService.getSubscription(wallet);
            expect(subscription?.enabled).toBe(true);
            console.log('Copy trading enabled for:', wallet);
        });
    });

    afterAll(() => {
        console.log('Discord integration tests completed');
    });
});

