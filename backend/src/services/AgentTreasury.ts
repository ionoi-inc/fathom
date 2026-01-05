import { Connection, PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { getAssociatedTokenAddress, getAccount } from '@solana/spl-token';
import { CopyTrader } from './CopyTrader';
import { PersonalityService } from './PersonalityService';
import { SolanaWalletManager } from './SolanaWalletManager';

export interface TreasuryConfig {
    tokenMint: string; // Babylon token mint address
    agentWallet: string; // Agent's wallet address
    rpcUrl: string;
    minBalance: number; // Minimum balance to maintain (in tokens)
    allocationPercentage: number; // Percentage of treasury to allocate per trade (0-100)
}

export interface PerformanceMetrics {
    totalWinnings: number; // Total SOL won
    totalLosses: number; // Total SOL lost
    winRate: number; // Win rate percentage
    totalTrades: number;
    averageProfit: number;
    lastUpdated: Date;
}

export interface StakerReward {
    wallet: string;
    stakedAmount: number;
    rewardAmount: number;
    tier: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
}

export class AgentTreasury {
    private connection: Connection;
    private config: TreasuryConfig;
    private copyTrader: CopyTrader;
    private personalityService: PersonalityService;
    private performanceMetrics: PerformanceMetrics;
    private readonly STAKING_TIERS = {
        BRONZE: 1000,
        SILVER: 10000,
        GOLD: 100000,
        PLATINUM: 1000000,
    };
    private readonly REVENUE_SHARE_PERCENTAGE = 0.30; // 30% to stakers

    constructor(config: TreasuryConfig) {
        this.config = config;
        this.connection = new Connection(config.rpcUrl);
        const walletManager = new SolanaWalletManager(config.rpcUrl);
        this.copyTrader = new CopyTrader(walletManager);
        this.personalityService = new PersonalityService();

        // Initialize performance metrics
        this.performanceMetrics = {
            totalWinnings: 0,
            totalLosses: 0,
            winRate: 0,
            totalTrades: 0,
            averageProfit: 0,
            lastUpdated: new Date(),
        };
    }

    /**
     * Get agent's token balance
     */
    async getTokenBalance(): Promise<number> {
        try {
            const agentPubkey = new PublicKey(this.config.agentWallet);
            const tokenMint = new PublicKey(this.config.tokenMint);

            const tokenAccount = await getAssociatedTokenAddress(
                tokenMint,
                agentPubkey
            );

            try {
                const account = await getAccount(this.connection, tokenAccount);
                // Assuming 9 decimals (standard for most tokens)
                return Number(account.amount) / 1e9;
            } catch (error) {
                // Token account doesn't exist yet
                return 0;
            }
        } catch (error: any) {
            console.error('[AgentTreasury] Error getting token balance:', error.message);
            return 0;
        }
    }

    /**
     * Get agent's SOL balance
     */
    async getSolBalance(): Promise<number> {
        try {
            const agentPubkey = new PublicKey(this.config.agentWallet);
            const balance = await this.connection.getBalance(agentPubkey);
            return balance / LAMPORTS_PER_SOL;
        } catch (error: any) {
            console.error('[AgentTreasury] Error getting SOL balance:', error.message);
            return 0;
        }
    }

    /**
     * Check if agent has sufficient funds for a trade
     */
    async canAllocate(amount: number): Promise<boolean> {
        const balance = await this.getTokenBalance();
        const minBalance = this.config.minBalance;

        // Check if we have enough after maintaining minimum balance
        return balance - amount >= minBalance;
    }

    /**
     * Allocate funds for Babylon.market participation
     * Returns the amount allocated
     */
    async allocateForTrade(requestedAmount: number): Promise<number> {
        const balance = await this.getTokenBalance();
        const minBalance = this.config.minBalance;

        // Calculate allocation based on percentage
        const maxAllocation = (balance - minBalance) * (this.config.allocationPercentage / 100);
        const allocation = Math.min(requestedAmount, maxAllocation);

        if (allocation <= 0) {
            console.warn('[AgentTreasury] Insufficient funds for allocation');
            return 0;
        }

        // In a real implementation, this would transfer tokens to a trading wallet
        // For now, we just track the allocation
        console.log(`[AgentTreasury] Allocated ${allocation} tokens for trade`);

        return allocation;
    }

    /**
     * Record a trade result (win or loss)
     */
    async recordTradeResult(profit: number, isWin: boolean): Promise<void> {
        this.performanceMetrics.totalTrades++;

        if (isWin) {
            this.performanceMetrics.totalWinnings += Math.abs(profit);
        } else {
            this.performanceMetrics.totalLosses += Math.abs(profit);
        }

        // Calculate win rate
        const wins = this.performanceMetrics.totalWinnings > 0 ?
            Math.floor(this.performanceMetrics.totalWinnings / 0.1) : 0; // Rough estimate
        this.performanceMetrics.winRate = (wins / this.performanceMetrics.totalTrades) * 100;

        // Calculate average profit
        const netProfit = this.performanceMetrics.totalWinnings - this.performanceMetrics.totalLosses;
        this.performanceMetrics.averageProfit = netProfit / this.performanceMetrics.totalTrades;
        this.performanceMetrics.lastUpdated = new Date();

        console.log(`[AgentTreasury] Trade recorded: ${isWin ? 'WIN' : 'LOSS'} - Profit: ${profit} SOL`);
    }

    /**
     * Get current performance metrics
     */
    getPerformanceMetrics(): PerformanceMetrics {
        return { ...this.performanceMetrics };
    }

    /**
     * Calculate staker rewards based on performance
     */
    async calculateStakerRewards(netProfit: number, stakers: Array<{ wallet: string; amount: number }>): Promise<StakerReward[]> {
        if (netProfit <= 0 || stakers.length === 0) {
            return [];
        }

        const totalStaked = stakers.reduce((sum, s) => sum + s.amount, 0);
        const rewardPool = netProfit * this.REVENUE_SHARE_PERCENTAGE;

        const rewards: StakerReward[] = stakers.map(staker => {
            const stakerShare = staker.amount / totalStaked;
            const rewardAmount = rewardPool * stakerShare;

            // Determine tier
            let tier: 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM' = 'BRONZE';
            if (staker.amount >= this.STAKING_TIERS.PLATINUM) tier = 'PLATINUM';
            else if (staker.amount >= this.STAKING_TIERS.GOLD) tier = 'GOLD';
            else if (staker.amount >= this.STAKING_TIERS.SILVER) tier = 'SILVER';

            return {
                wallet: staker.wallet,
                stakedAmount: staker.amount,
                rewardAmount,
                tier,
            };
        });

        return rewards;
    }

    /**
     * Distribute rewards to stakers
     * In production, this would execute on-chain transactions
     */
    async distributeRewards(rewards: StakerReward[]): Promise<void> {
        console.log(`[AgentTreasury] Distributing rewards to ${rewards.length} stakers`);

        // In a real implementation, this would:
        // 1. Create transfer transactions for each staker
        // 2. Batch transactions for efficiency
        // 3. Execute on-chain

        for (const reward of rewards) {
            console.log(`[AgentTreasury] Reward: ${reward.wallet} - ${reward.rewardAmount} tokens (${reward.tier})`);
        }
    }

    /**
     * Get recommended allocation based on performance
     */
    async getRecommendedAllocation(): Promise<number> {
        const balance = await this.getTokenBalance();
        const winRate = this.performanceMetrics.winRate;

        // Adjust allocation based on performance
        // Higher win rate = more aggressive allocation
        let multiplier = 1.0;
        if (winRate > 70) multiplier = 1.5; // 50% more if win rate > 70%
        else if (winRate > 60) multiplier = 1.2; // 20% more if win rate > 60%
        else if (winRate < 40) multiplier = 0.5; // 50% less if win rate < 40%

        const baseAllocation = balance * (this.config.allocationPercentage / 100);
        return baseAllocation * multiplier;
    }

    /**
     * Get treasury status summary
     */
    async getTreasuryStatus(): Promise<{
        tokenBalance: number;
        solBalance: number;
        performance: PerformanceMetrics;
        recommendedAllocation: number;
    }> {
        const [tokenBalance, solBalance, recommendedAllocation] = await Promise.all([
            this.getTokenBalance(),
            this.getSolBalance(),
            this.getRecommendedAllocation(),
        ]);

        return {
            tokenBalance,
            solBalance,
            performance: this.getPerformanceMetrics(),
            recommendedAllocation,
        };
    }
}

