"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.StakingFeeDistributor = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const ethers_1 = require("ethers");
const FathomPriceService_1 = require("./FathomPriceService");
const CONFIG_FILE = path.join(process.cwd(), 'data', 'staking-fee-config.json');
const HISTORY_FILE = path.join(process.cwd(), 'data', 'distribution-history.json');
const PENDING_FILE = path.join(process.cwd(), 'data', 'pending-claims.json');
const DEFAULT_CONFIG = {
    lpFeePercent: 50, // 50% of LP fees to stakers
    agentTradingPercent: 30, // 30% of agent profits to stakers
    predictionMarketPercent: 100, // 100% of prediction market fees to stakers
    minDistributionAmount: '1', // 1 WETH minimum
    checkIntervalSeconds: 3600 // Check every hour
};
class StakingFeeDistributor {
    provider;
    fathomWallet;
    stakingContract;
    wethToken;
    priceService;
    telegramBot;
    telegramChatId;
    config;
    distributionHistory = [];
    pendingClaims = [];
    checkInterval = null;
    lastKnownBalance = 0n;
    // Contract addresses
    STAKING_ADDRESS;
    WETH_ADDRESS = '0x4200000000000000000000000000000000000006'; // WETH on Base
    // ABIs
    STAKING_ABI = [
        'function distributeFeesWETH(uint256 amount) external',
        'function fathomToken() external view returns (address)',
        'function wethToken() external view returns (address)',
        'function totalWeightedStake() external view returns (uint256)'
    ];
    ERC20_ABI = [
        'function balanceOf(address account) external view returns (uint256)',
        'function approve(address spender, uint256 amount) external returns (bool)',
        'function transfer(address to, uint256 amount) external returns (bool)'
    ];
    constructor(stakingAddress, rpcUrl = 'https://mainnet.base.org', telegramBot, telegramChatId) {
        this.STAKING_ADDRESS = stakingAddress;
        this.telegramBot = telegramBot;
        this.telegramChatId = telegramChatId;
        // Initialize provider
        this.provider = new ethers_1.ethers.JsonRpcProvider(rpcUrl);
        // Initialize Fathom wallet (ONLY wallet with private key)
        const privateKey = process.env.FATHOM_EVM_PRIVATE_KEY;
        if (!privateKey) {
            throw new Error('FATHOM_EVM_PRIVATE_KEY not found in environment');
        }
        this.fathomWallet = new ethers_1.ethers.Wallet(privateKey, this.provider);
        // Initialize contracts
        this.stakingContract = new ethers_1.ethers.Contract(this.STAKING_ADDRESS, this.STAKING_ABI, this.fathomWallet);
        this.wethToken = new ethers_1.ethers.Contract(this.WETH_ADDRESS, this.ERC20_ABI, this.fathomWallet);
        // Initialize price service for MCAP calculation
        this.priceService = new FathomPriceService_1.FathomPriceService(rpcUrl);
        // Load config and history
        this.config = this.loadConfig();
        this.distributionHistory = this.loadHistory();
        this.pendingClaims = this.loadPendingClaims();
        console.log('[StakingFeeDistributor] Initialized (Secure Mode - WETH)');
        console.log(`  Fathom Wallet: ${this.fathomWallet.address}`);
        console.log(`  Staking contract: ${this.STAKING_ADDRESS}`);
        console.log(`  LP fee %: ${this.config.lpFeePercent}%`);
        console.log(`  Agent trading %: ${this.config.agentTradingPercent}%`);
        console.log(`  Prediction market %: ${this.config.predictionMarketPercent}%`);
        console.log(`  Security: Claims go to Fathom wallet as WETH, only Fathom wallet can distribute`);
    }
    /**
     * Initialize - load current WETH balance
     */
    async initialize() {
        this.lastKnownBalance = await this.wethToken.balanceOf(this.fathomWallet.address);
        console.log(`[StakingFeeDistributor] Initial WETH balance: ${ethers_1.ethers.formatEther(this.lastKnownBalance)} WETH`);
    }
    /**
     * Load configuration from file or use defaults
     */
    loadConfig() {
        if (!fs.existsSync(CONFIG_FILE)) {
            this.saveConfig(DEFAULT_CONFIG);
            return DEFAULT_CONFIG;
        }
        try {
            const data = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
            return { ...DEFAULT_CONFIG, ...data };
        }
        catch (error) {
            console.error('[StakingFeeDistributor] Error loading config:', error.message);
            return DEFAULT_CONFIG;
        }
    }
    /**
     * Save configuration to file
     */
    saveConfig(config) {
        try {
            const dir = path.dirname(CONFIG_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
        }
        catch (error) {
            console.error('[StakingFeeDistributor] Error saving config:', error.message);
        }
    }
    /**
     * Load distribution history from file
     */
    loadHistory() {
        if (!fs.existsSync(HISTORY_FILE)) {
            return [];
        }
        try {
            const data = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
            return data.distributions || [];
        }
        catch (error) {
            console.error('[StakingFeeDistributor] Error loading history:', error.message);
            return [];
        }
    }
    /**
     * Save distribution record to Supabase
     */
    async saveToSupabase(record) {
        try {
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
            if (!supabaseUrl || !supabaseKey) {
                return; // Supabase not configured, skip silently
            }
            const { createClient } = await Promise.resolve().then(() => __importStar(require('@supabase/supabase-js')));
            const supabase = createClient(supabaseUrl, supabaseKey);
            const { error } = await supabase.from('staking_distributions').insert({
                timestamp: new Date(record.timestamp).toISOString(),
                source: record.source,
                total_amount: record.totalAmount,
                distributed_to_stakers: record.distributedToStakers,
                kept_in_treasury: record.keptInTreasury,
                tx_hash: record.txHash
            });
            if (error) {
                console.warn('[StakingFeeDistributor] Failed to save to Supabase:', error.message);
            }
            else {
                console.log('[StakingFeeDistributor] ✅ Saved distribution record to Supabase');
            }
        }
        catch (error) {
            console.warn('[StakingFeeDistributor] Error saving to Supabase:', error.message);
        }
    }
    /**
     * Save distribution history to file
     */
    saveHistory() {
        try {
            const dir = path.dirname(HISTORY_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(HISTORY_FILE, JSON.stringify({ distributions: this.distributionHistory.slice(-1000) }, null, 2));
        }
        catch (error) {
            console.error('[StakingFeeDistributor] Error saving history:', error.message);
        }
    }
    /**
     * Load pending claims from file
     */
    loadPendingClaims() {
        if (!fs.existsSync(PENDING_FILE)) {
            return [];
        }
        try {
            const data = JSON.parse(fs.readFileSync(PENDING_FILE, 'utf-8'));
            return data.pending || [];
        }
        catch (error) {
            console.error('[StakingFeeDistributor] Error loading pending claims:', error.message);
            return [];
        }
    }
    /**
     * Save pending claims to file
     */
    savePendingClaims() {
        try {
            const dir = path.dirname(PENDING_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(PENDING_FILE, JSON.stringify({ pending: this.pendingClaims }, null, 2));
        }
        catch (error) {
            console.error('[StakingFeeDistributor] Error saving pending claims:', error.message);
        }
    }
    /**
     * Update fee distribution percentages
     * @param source - Fee source to update
     * @param percent - New percentage (0-100)
     */
    updateFeePercent(source, percent) {
        if (percent < 0 || percent > 100) {
            throw new Error('Percent must be between 0 and 100');
        }
        if (source === 'lp') {
            this.config.lpFeePercent = percent;
        }
        else if (source === 'agent') {
            this.config.agentTradingPercent = percent;
        }
        else if (source === 'prediction') {
            this.config.predictionMarketPercent = percent;
        }
        this.saveConfig(this.config);
        console.log(`[StakingFeeDistributor] Updated ${source} fee percent to ${percent}%`);
    }
    /**
     * Record a pending claim (called when fees arrive at Fathom wallet)
     * This doesn't move funds, just tracks that they arrived
     */
    recordPendingClaim(source, amount) {
        this.pendingClaims.push({
            source,
            amount,
            timestamp: Date.now()
        });
        this.savePendingClaims();
        console.log(`[StakingFeeDistributor] Recorded pending ${source} claim: ${ethers_1.ethers.formatEther(amount)} WETH`);
    }
    /**
     * Check for WETH balance increase in Fathom wallet
     * Returns the amount of increase detected
     */
    async checkBalanceIncrease() {
        const currentBalance = await this.wethToken.balanceOf(this.fathomWallet.address);
        const increase = currentBalance - this.lastKnownBalance;
        if (increase > 0n) {
            console.log(`[StakingFeeDistributor] Detected balance increase: ${ethers_1.ethers.formatEther(increase)} WETH`);
            this.lastKnownBalance = currentBalance;
            return increase.toString();
        }
        return '0';
    }
    /**
     * Calculate dynamic share percentage based on current market cap
     * Logic:
     * - < $25k: 0% payout (Protocol retains all for growth)
     * - $25k - $50k: 1/6 (16.67%) shared
     * - $50k - $100k: 1/5 (20%) shared
     * - $100k+: 1/3 (33.33%) shared
     */
    async getDynamicSharePercentage() {
        try {
            const mcap = await this.priceService.getMarketCap();
            console.log(`[StakingFeeDistributor] Current MCAP: $${mcap.toLocaleString()}`);
            if (mcap < 25000)
                return 0;
            if (mcap < 50000)
                return 16.67; // 1/6
            if (mcap < 100000)
                return 20; // 1/5
            return 33.33; // 1/3
        }
        catch (error) {
            console.error('[StakingFeeDistributor] Error fetching MCAP for dynamic share:', error.message);
            return 0; // Default to 0 on error for safety
        }
    }
    /**
     * Distribute WETH fees to staking contract
     * This uses FATHOM_EVM_PRIVATE_KEY to send from Fathom wallet
     * @param amount - Total WETH amount in Fathom wallet to distribute (in wei)
     * @param source - Source of fees
     */
    async distributeFees(amount, source) {
        const amountBigInt = BigInt(amount);
        // Calculate how much to distribute based on source
        // MCAP-based dynamic share restricts the PERCENTAGE of the revenue that is shared.
        // If the source is 'manual', we still use 100% as requested.
        let mcapBaseShare = 100;
        if (source !== 'manual') {
            mcapBaseShare = await this.getDynamicSharePercentage();
        }
        let percentToStakers;
        if (source === 'lp') {
            percentToStakers = this.config.lpFeePercent;
        }
        else if (source === 'agent') {
            percentToStakers = this.config.agentTradingPercent;
        }
        else if (source === 'prediction') {
            percentToStakers = this.config.predictionMarketPercent;
        }
        else {
            // Manual distribution - use 100%
            percentToStakers = 100;
        }
        // The actual amount to stakers is (Revenue * Config% * MCAP_Share%)
        // Example: If agent trading is 30% and MCAP share is 1/3, total is 10% of gross agent profit.
        const totalShareMultiplier = (BigInt(Math.floor(percentToStakers * 100)) * BigInt(Math.floor(mcapBaseShare * 100))) / 10000n;
        const toStakers = (amountBigInt * totalShareMultiplier) / 10000n;
        const toTreasury = amountBigInt - toStakers;
        console.log(`[StakingFeeDistributor] MCAP Share Tier: ${mcapBaseShare}%`);
        console.log(`[StakingFeeDistributor] Distributing ${source} fees from Fathom wallet:`);
        console.log(`  Total amount: ${ethers_1.ethers.formatEther(amount)} WETH`);
        console.log(`  To stakers (${percentToStakers}%): ${ethers_1.ethers.formatEther(toStakers)} WETH`);
        console.log(`  Kept in treasury: ${ethers_1.ethers.formatEther(toTreasury)} WETH`);
        // Check if amount meets minimum
        const minAmount = ethers_1.ethers.parseEther(this.config.minDistributionAmount);
        if (toStakers < minAmount) {
            console.log(`[StakingFeeDistributor] Amount below minimum (${this.config.minDistributionAmount} WETH), skipping`);
            return '0x';
        }
        try {
            // Check Fathom wallet WETH balance
            const balance = await this.wethToken.balanceOf(this.fathomWallet.address);
            if (balance < toStakers) {
                throw new Error(`Insufficient WETH balance in Fathom wallet. Have: ${ethers_1.ethers.formatEther(balance)}, Need: ${ethers_1.ethers.formatEther(toStakers)}`);
            }
            // Approve staking contract for WETH if needed
            const allowance = await this.wethToken.allowance(this.fathomWallet.address, this.STAKING_ADDRESS);
            if (allowance < toStakers) {
                console.log('[StakingFeeDistributor] Approving WETH for staking contract...');
                const approveTx = await this.wethToken.approve(this.STAKING_ADDRESS, ethers_1.ethers.MaxUint256);
                await approveTx.wait();
                console.log('[StakingFeeDistributor] WETH approval confirmed');
            }
            // Call distributeFeesWETH on staking contract
            console.log('[StakingFeeDistributor] Calling distributeFeesWETH() from Fathom wallet...');
            const tx = await this.stakingContract.distributeFeesWETH(toStakers);
            const receipt = await tx.wait();
            console.log('[StakingFeeDistributor] Distribution successful!');
            console.log(`  Tx hash: ${receipt.hash}`);
            // Update last known WETH balance
            this.lastKnownBalance = await this.wethToken.balanceOf(this.fathomWallet.address);
            // Record distribution
            const record = {
                timestamp: Date.now(),
                source,
                totalAmount: amount,
                distributedToStakers: toStakers.toString(),
                keptInTreasury: toTreasury.toString(),
                txHash: receipt.hash
            };
            this.distributionHistory.push(record);
            this.saveHistory();
            await this.saveToSupabase(record);
            // Clear matching pending claims
            this.pendingClaims = this.pendingClaims.filter(claim => claim.source !== source || claim.amount !== amount);
            this.savePendingClaims();
            // Announce distribution on Telegram
            await this.announceDistribution(record, mcapBaseShare);
            return receipt.hash;
        }
        catch (error) {
            console.error('[StakingFeeDistributor] Error distributing fees:', error.message);
            throw error;
        }
    }
    /**
     * Distribute agent trading profits (in WETH)
     * Call this after agent makes profitable trades and profits are in Fathom wallet as WETH
     * @param profit - Profit amount in WETH (wei)
     */
    async distributeAgentProfits(profit) {
        try {
            return await this.distributeFees(profit, 'agent');
        }
        catch (error) {
            console.error('[StakingFeeDistributor] Error distributing agent profits:', error.message);
            return null;
        }
    }
    /**
     * Distribute prediction market fees (in WETH)
     * Call this after prediction markets collect fees in Fathom wallet as WETH
     * @param fees - Fee amount in WETH (wei)
     */
    async distributePredictionMarketFees(fees) {
        try {
            return await this.distributeFees(fees, 'prediction');
        }
        catch (error) {
            console.error('[StakingFeeDistributor] Error distributing prediction fees:', error.message);
            return null;
        }
    }
    /**
     * Distribute LP fees (in WETH)
     * Call this after LP fees have been claimed to Fathom wallet as WETH
     * @param fees - Fee amount in WETH (wei)
     */
    async distributeLPFees(fees) {
        try {
            return await this.distributeFees(fees, 'lp');
        }
        catch (error) {
            console.error('[StakingFeeDistributor] Error distributing LP fees:', error.message);
            return null;
        }
    }
    /**
     * Manual distribution of all pending claims
     * Processes all pending claims and distributes them
     */
    async distributeAllPending() {
        const results = {
            success: 0,
            failed: 0,
            txHashes: []
        };
        if (this.pendingClaims.length === 0) {
            console.log('[StakingFeeDistributor] No pending claims to distribute');
            return results;
        }
        console.log(`[StakingFeeDistributor] Processing ${this.pendingClaims.length} pending claims...`);
        for (const claim of [...this.pendingClaims]) {
            try {
                const txHash = await this.distributeFees(claim.amount, claim.source);
                if (txHash && txHash !== '0x') {
                    results.success++;
                    results.txHashes.push(txHash);
                }
            }
            catch (error) {
                console.error(`[StakingFeeDistributor] Failed to distribute ${claim.source} claim:`, error.message);
                results.failed++;
            }
        }
        console.log(`[StakingFeeDistributor] Distribution complete: ${results.success} success, ${results.failed} failed`);
        return results;
    }
    /**
     * Get distribution statistics
     */
    getStats() {
        const now = Date.now();
        const last24h = this.distributionHistory.filter(r => now - r.timestamp < 24 * 60 * 60 * 1000);
        const totalDistributed = this.distributionHistory.reduce((sum, r) => sum + BigInt(r.distributedToStakers), 0n);
        const last24hDistributed = last24h.reduce((sum, r) => sum + BigInt(r.distributedToStakers), 0n);
        return {
            config: this.config,
            fathomWallet: this.fathomWallet.address,
            stakingContract: this.STAKING_ADDRESS,
            totalDistributions: this.distributionHistory.length,
            totalDistributed: ethers_1.ethers.formatEther(totalDistributed),
            last24hDistributions: last24h.length,
            last24hDistributed: ethers_1.ethers.formatEther(last24hDistributed),
            pendingClaims: this.pendingClaims.length,
            pendingClaimsList: this.pendingClaims,
            recentDistributions: this.distributionHistory.slice(-10)
        };
    }
    /**
     * Start automatic checking for balance increases and distribution
     */
    start() {
        if (this.checkInterval) {
            console.log('[StakingFeeDistributor] Already running');
            return;
        }
        const intervalMs = this.config.checkIntervalSeconds * 1000;
        this.checkInterval = setInterval(async () => {
            console.log('[StakingFeeDistributor] Running periodic check...');
            // Check for balance increase
            const increase = await this.checkBalanceIncrease();
            if (increase !== '0') {
                console.log(`[StakingFeeDistributor] New funds detected: ${ethers_1.ethers.formatEther(increase)} WETH`);
                console.log('[StakingFeeDistributor] Funds ready for manual distribution');
            }
            // You can auto-distribute here if desired, or keep it manual
            // await this.distributeAllPending();
        }, intervalMs);
        console.log(`[StakingFeeDistributor] Started automatic checking (every ${this.config.checkIntervalSeconds}s)`);
        console.log(`[StakingFeeDistributor] Manual distribution required - call distributeAllPending() or use API`);
    }
    /**
     * Stop automatic checking
     */
    stop() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
            console.log('[StakingFeeDistributor] Stopped automatic checking');
        }
    }
    /**
     * Announce distribution event on Telegram
     */
    async announceDistribution(record, mcapSharePercent) {
        if (!this.telegramBot) {
            return;
        }
        try {
            // Fetch ETH price for USD conversion
            let ethPrice = null;
            try {
                const priceResponse = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd');
                const priceData = await priceResponse.json();
                ethPrice = priceData?.ethereum?.usd || null;
            }
            catch (e) {
                console.error('[StakingFeeDistributor] Failed to fetch ETH price:', e);
            }
            const distributedWETH = ethers_1.ethers.formatEther(record.distributedToStakers);
            const treasuryWETH = ethers_1.ethers.formatEther(record.keptInTreasury);
            const totalWETH = ethers_1.ethers.formatEther(record.totalAmount);
            const distributedUSD = ethPrice ? `$${(parseFloat(distributedWETH) * ethPrice).toFixed(2)}` : 'N/A';
            const sourceLabels = {
                'lp': 'LP Fees',
                'agent': 'Agent Trading',
                'prediction': 'Prediction Market',
                'manual': 'Manual Distribution'
            };
            const message = `💰 **STAKING REWARDS DISTRIBUTED** 💰

Source: ${sourceLabels[record.source] || record.source}
MCAP Share: ${mcapSharePercent.toFixed(1)}%

📊 Distribution:
• To Stakers: ${parseFloat(distributedWETH).toFixed(6)} WETH (${distributedUSD})
• To Treasury: ${parseFloat(treasuryWETH).toFixed(6)} WETH
• Total: ${parseFloat(totalWETH).toFixed(6)} WETH

TX: https://basescan.org/tx/${record.txHash}

#Fathom #Staking #Rewards`;
            let chatId = this.telegramChatId;
            // Dynamic Lookup if no static ID
            if (!chatId && this.telegramBot) {
                const service = this.telegramBot.getService();
                if (service?.lastActiveChatId) {
                    chatId = service.lastActiveChatId;
                    console.log(`[StakingFeeDistributor] Using dynamic Telegram Chat ID: ${chatId}`);
                }
            }
            if (chatId) {
                await this.telegramBot.sendMessage(chatId, message);
                console.log('[StakingFeeDistributor] ✅ Announced distribution on Telegram');
            }
            else {
                console.log('[StakingFeeDistributor] Skipped Telegram: No Chat ID found');
            }
        }
        catch (error) {
            console.error('[StakingFeeDistributor] Failed to announce on Telegram:', error.message);
        }
    }
}
exports.StakingFeeDistributor = StakingFeeDistributor;
