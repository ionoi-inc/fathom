"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AgentTreasury = void 0;
const web3_js_1 = require("@solana/web3.js");
const spl_token_1 = require("@solana/spl-token");
const CopyTrader_1 = require("./CopyTrader");
const PersonalityService_1 = require("./PersonalityService");
const SolanaWalletManager_1 = require("./SolanaWalletManager");
class AgentTreasury {
    connection;
    config;
    copyTrader;
    personalityService;
    performanceMetrics;
    STAKING_TIERS = {
        BRONZE: 1000,
        SILVER: 10000,
        GOLD: 100000,
        PLATINUM: 1000000,
    };
    REVENUE_SHARE_PERCENTAGE = 0.30; // 30% to stakers
    constructor(config) {
        this.config = config;
        this.connection = new web3_js_1.Connection(config.rpcUrl);
        const walletManager = new SolanaWalletManager_1.SolanaWalletManager(config.rpcUrl);
        this.copyTrader = new CopyTrader_1.CopyTrader(walletManager);
        this.personalityService = new PersonalityService_1.PersonalityService();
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
    async getTokenBalance() {
        try {
            const agentPubkey = new web3_js_1.PublicKey(this.config.agentWallet);
            const tokenMint = new web3_js_1.PublicKey(this.config.tokenMint);
            const tokenAccount = await (0, spl_token_1.getAssociatedTokenAddress)(tokenMint, agentPubkey);
            try {
                const account = await (0, spl_token_1.getAccount)(this.connection, tokenAccount);
                // Assuming 9 decimals (standard for most tokens)
                return Number(account.amount) / 1e9;
            }
            catch (error) {
                // Token account doesn't exist yet
                return 0;
            }
        }
        catch (error) {
            console.error('[AgentTreasury] Error getting token balance:', error.message);
            return 0;
        }
    }
    /**
     * Get agent's SOL balance
     */
    async getSolBalance() {
        try {
            const agentPubkey = new web3_js_1.PublicKey(this.config.agentWallet);
            const balance = await this.connection.getBalance(agentPubkey);
            return balance / web3_js_1.LAMPORTS_PER_SOL;
        }
        catch (error) {
            console.error('[AgentTreasury] Error getting SOL balance:', error.message);
            return 0;
        }
    }
    /**
     * Check if agent has sufficient funds for a trade
     */
    async canAllocate(amount) {
        const balance = await this.getTokenBalance();
        const minBalance = this.config.minBalance;
        // Check if we have enough after maintaining minimum balance
        return balance - amount >= minBalance;
    }
    /**
     * Allocate funds for Babylon.market participation
     * Returns the amount allocated
     */
    async allocateForTrade(requestedAmount) {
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
    async recordTradeResult(profit, isWin) {
        this.performanceMetrics.totalTrades++;
        if (isWin) {
            this.performanceMetrics.totalWinnings += Math.abs(profit);
        }
        else {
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
    getPerformanceMetrics() {
        return { ...this.performanceMetrics };
    }
    /**
     * Calculate staker rewards based on performance
     */
    async calculateStakerRewards(netProfit, stakers) {
        if (netProfit <= 0 || stakers.length === 0) {
            return [];
        }
        const totalStaked = stakers.reduce((sum, s) => sum + s.amount, 0);
        const rewardPool = netProfit * this.REVENUE_SHARE_PERCENTAGE;
        const rewards = stakers.map(staker => {
            const stakerShare = staker.amount / totalStaked;
            const rewardAmount = rewardPool * stakerShare;
            // Determine tier
            let tier = 'BRONZE';
            if (staker.amount >= this.STAKING_TIERS.PLATINUM)
                tier = 'PLATINUM';
            else if (staker.amount >= this.STAKING_TIERS.GOLD)
                tier = 'GOLD';
            else if (staker.amount >= this.STAKING_TIERS.SILVER)
                tier = 'SILVER';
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
    async distributeRewards(rewards) {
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
    async getRecommendedAllocation() {
        const balance = await this.getTokenBalance();
        const winRate = this.performanceMetrics.winRate;
        // Adjust allocation based on performance
        // Higher win rate = more aggressive allocation
        let multiplier = 1.0;
        if (winRate > 70)
            multiplier = 1.5; // 50% more if win rate > 70%
        else if (winRate > 60)
            multiplier = 1.2; // 20% more if win rate > 60%
        else if (winRate < 40)
            multiplier = 0.5; // 50% less if win rate < 40%
        const baseAllocation = balance * (this.config.allocationPercentage / 100);
        return baseAllocation * multiplier;
    }
    /**
     * Get treasury status summary
     */
    async getTreasuryStatus() {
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
exports.AgentTreasury = AgentTreasury;
