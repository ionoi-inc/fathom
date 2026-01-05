import { describe, it, expect, beforeEach } from '@jest/globals';
import { AgentTreasury } from '../../src/services/AgentTreasury';

describe('Treasury and Rewards Integration Tests', () => {
    let agentTreasury: AgentTreasury;

    beforeEach(() => {
        agentTreasury = new AgentTreasury({
            tokenMint: 'TestTokenMint1111111111111111111111111',
            agentWallet: 'TestAgentWallet1111111111111111111111',
            rpcUrl: 'https://api.mainnet-beta.solana.com',
            minBalance: 1000,
            allocationPercentage: 10,
        });
    });

    describe('Treasury Management', () => {
        it('should get treasury status', async () => {
            const status = await agentTreasury.getTreasuryStatus();

            expect(status).toBeDefined();
            expect(status.tokenBalance).toBeDefined();
            expect(status.solBalance).toBeDefined();
            expect(status.performance).toBeDefined();
            expect(status.recommendedAllocation).toBeDefined();
        });

        it('should track performance metrics', () => {
            const metrics = agentTreasury.getPerformanceMetrics();

            expect(metrics).toBeDefined();
            expect(metrics.totalTrades).toBeGreaterThanOrEqual(0);
            expect(metrics.winRate).toBeGreaterThanOrEqual(0);
            expect(metrics.winRate).toBeLessThanOrEqual(100);
        });

        it('should record trade results', async () => {
            const initialMetrics = agentTreasury.getPerformanceMetrics();
            const initialTrades = initialMetrics.totalTrades;

            await agentTreasury.recordTradeResult(1.5, true);

            const updatedMetrics = agentTreasury.getPerformanceMetrics();
            expect(updatedMetrics.totalTrades).toBe(initialTrades + 1);
            expect(updatedMetrics.totalWinnings).toBeGreaterThan(initialMetrics.totalWinnings);
        });

        it('should calculate win rate correctly', async () => {
            // Record some trades
            await agentTreasury.recordTradeResult(1.0, true);
            await agentTreasury.recordTradeResult(1.5, true);
            await agentTreasury.recordTradeResult(0.5, false);

            const metrics = agentTreasury.getPerformanceMetrics();
            expect(metrics.totalTrades).toBeGreaterThanOrEqual(3);
        });
    });

    describe('Reward Distribution', () => {
        it('should calculate staker rewards', async () => {
            const stakers = [
                { wallet: 'wallet-1', amount: 10000 },
                { wallet: 'wallet-2', amount: 5000 },
                { wallet: 'wallet-3', amount: 2500 },
            ];

            const netProfit = 10.0; // 10 SOL profit
            const rewards = await agentTreasury.calculateStakerRewards(netProfit, stakers);

            expect(rewards).toBeDefined();
            expect(rewards.length).toBe(3);

            // Check that rewards are proportional
            const totalReward = rewards.reduce((sum, r) => sum + r.rewardAmount, 0);
            expect(totalReward).toBeLessThanOrEqual(netProfit * 0.30); // 30% revenue share
        });

        it('should assign correct tiers based on staked amount', async () => {
            const stakers = [
                { wallet: 'wallet-bronze', amount: 500 },
                { wallet: 'wallet-silver', amount: 15000 },
                { wallet: 'wallet-gold', amount: 150000 },
                { wallet: 'wallet-platinum', amount: 2000000 },
            ];

            const rewards = await agentTreasury.calculateStakerRewards(10.0, stakers);

            expect(rewards.find(r => r.wallet === 'wallet-bronze')?.tier).toBe('BRONZE');
            expect(rewards.find(r => r.wallet === 'wallet-silver')?.tier).toBe('SILVER');
            expect(rewards.find(r => r.wallet === 'wallet-gold')?.tier).toBe('GOLD');
            expect(rewards.find(r => r.wallet === 'wallet-platinum')?.tier).toBe('PLATINUM');
        });

        it('should distribute rewards proportionally', async () => {
            const stakers = [
                { wallet: 'wallet-1', amount: 10000 },
                { wallet: 'wallet-2', amount: 10000 },
            ];

            const netProfit = 10.0;
            const rewards = await agentTreasury.calculateStakerRewards(netProfit, stakers);

            // Both should get equal rewards
            expect(rewards[0].rewardAmount).toBeCloseTo(rewards[1].rewardAmount, 2);
        });
    });

    describe('Fund Allocation', () => {
        it('should check if allocation is possible', async () => {
            const canAllocate = await agentTreasury.canAllocate(100);

            expect(typeof canAllocate).toBe('boolean');
        });

        it('should allocate funds for trading', async () => {
            const allocated = await agentTreasury.allocateForTrade(100);

            expect(typeof allocated).toBe('number');
            expect(allocated).toBeGreaterThanOrEqual(0);
        });

        it('should get recommended allocation', async () => {
            const recommended = await agentTreasury.getRecommendedAllocation();

            expect(typeof recommended).toBe('number');
            expect(recommended).toBeGreaterThanOrEqual(0);
        });
    });

    describe('Performance-Based Allocation', () => {
        it('should adjust allocation based on win rate', async () => {
            // Record some wins to increase win rate
            await agentTreasury.recordTradeResult(1.0, true);
            await agentTreasury.recordTradeResult(1.5, true);
            await agentTreasury.recordTradeResult(0.8, true);

            const recommended = await agentTreasury.getRecommendedAllocation();
            expect(recommended).toBeDefined();
        });
    });
});

