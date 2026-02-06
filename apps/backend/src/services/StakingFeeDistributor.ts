import * as fs from 'fs';
import * as path from 'path';
import { ethers } from 'ethers';
import { FathomPriceService } from './FathomPriceService';
import { BASE_RPC_URL } from './constants';
import { TelegramBot } from './TelegramBot';

/**
 * StakingFeeDistributor - Secure fee distribution to staking contract
 *
 * SECURITY MODEL:
 * 1. LP Fee Claims - Anyone can trigger claim, rewards sent to FATHOM_WALLET as WETH
 * 2. Distribution - Only FATHOM_WALLET can distribute to staking contract
 * 3. No private key exposure for claiming
 *
 * TWO-WALLET ARCHITECTURE:
 * - Rewards Claimer: Public/anyone can trigger, sends to treasury wallet
 * - Fathom Wallet: Your secure wallet that distributes to staking contract
 *
 * This service:
 * 1. Tracks WETH balance changes in Fathom wallet (from claims/profits)
 * 2. Calculates configurable percentage to distribute to stakers
 * 3. Uses FATHOM_EVM_PRIVATE_KEY to call distributeFeesWETH() on staking contract
 *
 * Architecture:
 * - Backend math (not contract logic) for distribution calculation
 * - Configurable percentages for each fee source
 * - Manual or automatic distribution from Fathom wallet
 * - Fees are distributed in WETH (stakers stake FATHOM but receive WETH rewards)
 */

interface FeeConfig {
    // Percentage of LP fees to distribute to stakers (0-100)
    lpFeePercent: number;

    // Percentage of agent trading profits to distribute (0-100)
    agentTradingPercent: number;

    // Percentage of prediction market fees to distribute (0-100)
    predictionMarketPercent: number;

    // Minimum amount to trigger distribution (in WETH)
    minDistributionAmount: string;

    // How often to check and distribute (in seconds)
    checkIntervalSeconds: number;
}

interface DistributionRecord {
    timestamp: number;
    source: 'lp' | 'agent' | 'prediction' | 'manual';
    totalAmount: string;
    distributedToStakers: string;
    keptInTreasury: string;
    txHash: string;
}

interface PendingClaim {
    source: 'lp' | 'agent' | 'prediction';
    amount: string;
    timestamp: number;
}

const CONFIG_FILE = path.join(process.cwd(), 'data', 'staking-fee-config.json');
const HISTORY_FILE = path.join(process.cwd(), 'data', 'distribution-history.json');
const PENDING_FILE = path.join(process.cwd(), 'data', 'pending-claims.json');

const DEFAULT_CONFIG: FeeConfig = {
    lpFeePercent: 50,                    // 50% of LP fees to stakers
    agentTradingPercent: 30,              // 30% of agent profits to stakers
    predictionMarketPercent: 100,         // 100% of prediction market fees to stakers
    minDistributionAmount: '1',           // 1 WETH minimum
    checkIntervalSeconds: 3600            // Check every hour
};

export class StakingFeeDistributor {
    private provider: ethers.JsonRpcProvider;
    private fathomWallet: ethers.Wallet;
    private stakingContract: ethers.Contract;
    private wethToken: ethers.Contract;
    private priceService: FathomPriceService;
    private telegramBot?: TelegramBot;
    private telegramChatId?: number;
    private config: FeeConfig;
    private distributionHistory: DistributionRecord[] = [];
    private pendingClaims: PendingClaim[] = [];
    private checkInterval: NodeJS.Timeout | null = null;
    private lastKnownBalance: bigint = BigInt(0);

    // Contract addresses
    private readonly STAKING_ADDRESS: string;
    private readonly WETH_ADDRESS = '0x4200000000000000000000000000000000000006'; // WETH on Base

    // ABIs
    private readonly STAKING_ABI = [
        'function distributeFeesWETH(uint256 amount) external',
        'function fathomToken() external view returns (address)',
        'function wethToken() external view returns (address)',
        'function totalWeightedStake() external view returns (uint256)'
    ];

    private readonly ERC20_ABI = [
        'function balanceOf(address account) external view returns (uint256)',
        'function approve(address spender, uint256 amount) external returns (bool)',
        'function transfer(address to, uint256 amount) external returns (bool)'
    ];

    constructor(stakingAddress: string, rpcUrl: string = 'https://mainnet.base.org', telegramBot?: TelegramBot, telegramChatId?: number) {
        this.STAKING_ADDRESS = stakingAddress;
        this.telegramBot = telegramBot;
        this.telegramChatId = telegramChatId;

        // Initialize provider
        this.provider = new ethers.JsonRpcProvider(rpcUrl);

        // Initialize Fathom wallet (ONLY wallet with private key)
        const privateKey = process.env.FATHOM_EVM_PRIVATE_KEY;
        if (!privateKey) {
            throw new Error('FATHOM_EVM_PRIVATE_KEY not found in environment');
        }
        this.fathomWallet = new ethers.Wallet(privateKey, this.provider);

        // Initialize contracts
        this.stakingContract = new ethers.Contract(
            this.STAKING_ADDRESS,
            this.STAKING_ABI,
            this.fathomWallet
        );

        this.wethToken = new ethers.Contract(
            this.WETH_ADDRESS,
            this.ERC20_ABI,
            this.fathomWallet
        );

        // Initialize price service for MCAP calculation
        this.priceService = new FathomPriceService(rpcUrl);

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
    public async initialize(): Promise<void> {
        this.lastKnownBalance = await this.wethToken.balanceOf(this.fathomWallet.address);
        console.log(`[StakingFeeDistributor] Initial WETH balance: ${ethers.formatEther(this.lastKnownBalance)} WETH`);
    }

    /**
     * Load configuration from file or use defaults
     */
    private loadConfig(): FeeConfig {
        if (!fs.existsSync(CONFIG_FILE)) {
            this.saveConfig(DEFAULT_CONFIG);
            return DEFAULT_CONFIG;
        }

        try {
            const data = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8'));
            return { ...DEFAULT_CONFIG, ...data };
        } catch (error: any) {
            console.error('[StakingFeeDistributor] Error loading config:', error.message);
            return DEFAULT_CONFIG;
        }
    }

    /**
     * Save configuration to file
     */
    private saveConfig(config: FeeConfig): void {
        try {
            const dir = path.dirname(CONFIG_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
        } catch (error: any) {
            console.error('[StakingFeeDistributor] Error saving config:', error.message);
        }
    }

    /**
     * Load distribution history from file
     */
    private loadHistory(): DistributionRecord[] {
        if (!fs.existsSync(HISTORY_FILE)) {
            return [];
        }

        try {
            const data = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf-8'));
            return data.distributions || [];
        } catch (error: any) {
            console.error('[StakingFeeDistributor] Error loading history:', error.message);
            return [];
        }
    }

    /**
     * Save distribution record to Supabase
     */
    private async saveToSupabase(record: DistributionRecord): Promise<void> {
        try {
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

            if (!supabaseUrl || !supabaseKey) {
                return; // Supabase not configured, skip silently
            }

            const { createClient } = await import('@supabase/supabase-js');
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
            } else {
                console.log('[StakingFeeDistributor] ✅ Saved distribution record to Supabase');
            }
        } catch (error: any) {
            console.warn('[StakingFeeDistributor] Error saving to Supabase:', error.message);
        }
    }

    /**
     * Save distribution history to file
     */
    private saveHistory(): void {
        try {
            const dir = path.dirname(HISTORY_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(
                HISTORY_FILE,
                JSON.stringify({ distributions: this.distributionHistory.slice(-1000) }, null, 2)
            );
        } catch (error: any) {
            console.error('[StakingFeeDistributor] Error saving history:', error.message);
        }
    }

    /**
     * Load pending claims from file
     */
    private loadPendingClaims(): PendingClaim[] {
        if (!fs.existsSync(PENDING_FILE)) {
            return [];
        }

        try {
            const data = JSON.parse(fs.readFileSync(PENDING_FILE, 'utf-8'));
            return data.pending || [];
        } catch (error: any) {
            console.error('[StakingFeeDistributor] Error loading pending claims:', error.message);
            return [];
        }
    }

    /**
     * Save pending claims to file
     */
    private savePendingClaims(): void {
        try {
            const dir = path.dirname(PENDING_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(
                PENDING_FILE,
                JSON.stringify({ pending: this.pendingClaims }, null, 2)
            );
        } catch (error: any) {
            console.error('[StakingFeeDistributor] Error saving pending claims:', error.message);
        }
    }

    /**
     * Update fee distribution percentages
     * @param source - Fee source to update
     * @param percent - New percentage (0-100)
     */
    public updateFeePercent(
        source: 'lp' | 'agent' | 'prediction',
        percent: number
    ): void {
        if (percent < 0 || percent > 100) {
            throw new Error('Percent must be between 0 and 100');
        }

        if (source === 'lp') {
            this.config.lpFeePercent = percent;
        } else if (source === 'agent') {
            this.config.agentTradingPercent = percent;
        } else if (source === 'prediction') {
            this.config.predictionMarketPercent = percent;
        }

        this.saveConfig(this.config);
        console.log(`[StakingFeeDistributor] Updated ${source} fee percent to ${percent}%`);
    }

    /**
     * Record a pending claim (called when fees arrive at Fathom wallet)
     * This doesn't move funds, just tracks that they arrived
     */
    public recordPendingClaim(source: 'lp' | 'agent' | 'prediction', amount: string): void {
        this.pendingClaims.push({
            source,
            amount,
            timestamp: Date.now()
        });
        this.savePendingClaims();
        console.log(`[StakingFeeDistributor] Recorded pending ${source} claim: ${ethers.formatEther(amount)} WETH`);
    }

    /**
     * Check for WETH balance increase in Fathom wallet
     * Returns the amount of increase detected
     */
    public async checkBalanceIncrease(): Promise<string> {
        const currentBalance = await this.wethToken.balanceOf(this.fathomWallet.address);
        const increase = currentBalance - this.lastKnownBalance;

        if (increase > BigInt(0)) {
            console.log(`[StakingFeeDistributor] Detected balance increase: ${ethers.formatEther(increase)} WETH`);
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
    public async getDynamicSharePercentage(): Promise<number> {
        try {
            const mcap = await this.priceService.getMarketCap();
            console.log(`[StakingFeeDistributor] Current MCAP: $${mcap.toLocaleString()}`);

            if (mcap < 25000) return 0;
            if (mcap < 50000) return 16.67; // 1/6
            if (mcap < 100000) return 20;    // 1/5
            return 33.33;                    // 1/3
        } catch (error: any) {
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
    public async distributeFees(
        amount: string,
        source: 'lp' | 'agent' | 'prediction' | 'manual'
    ): Promise<string> {
        const amountBigInt = BigInt(amount);

        // Calculate how much to distribute based on source
        // MCAP-based dynamic share restricts the PERCENTAGE of the revenue that is shared.
        // If the source is 'manual', we still use 100% as requested.
        let mcapBaseShare: number = 100;

        if (source !== 'manual') {
            mcapBaseShare = await this.getDynamicSharePercentage();
        }

        let percentToStakers: number;
        if (source === 'lp') {
            percentToStakers = this.config.lpFeePercent;
        } else if (source === 'agent') {
            percentToStakers = this.config.agentTradingPercent;
        } else if (source === 'prediction') {
            percentToStakers = this.config.predictionMarketPercent;
        } else {
            // Manual distribution - use 100%
            percentToStakers = 100;
        }

        // The actual amount to stakers is (Revenue * Config% * MCAP_Share%)
        // Example: If agent trading is 30% and MCAP share is 1/3, total is 10% of gross agent profit.
        const totalShareMultiplier = (BigInt(Math.floor(percentToStakers * 100)) * BigInt(Math.floor(mcapBaseShare * 100))) / BigInt(10000);
        const toStakers = (amountBigInt * totalShareMultiplier) / BigInt(10000);
        const toTreasury = amountBigInt - toStakers;

        console.log(`[StakingFeeDistributor] MCAP Share Tier: ${mcapBaseShare}%`);

        console.log(`[StakingFeeDistributor] Distributing ${source} fees from Fathom wallet:`);
        console.log(`  Total amount: ${ethers.formatEther(amount)} WETH`);
        console.log(`  To stakers (${percentToStakers}%): ${ethers.formatEther(toStakers)} WETH`);
        console.log(`  Kept in treasury: ${ethers.formatEther(toTreasury)} WETH`);

        // Check if amount meets minimum
        const minAmount = ethers.parseEther(this.config.minDistributionAmount);
        if (toStakers < minAmount) {
            console.log(`[StakingFeeDistributor] Amount below minimum (${this.config.minDistributionAmount} WETH), skipping`);
            return '0x';
        }

        try {
            // Check Fathom wallet WETH balance
            const balance = await this.wethToken.balanceOf(this.fathomWallet.address);
            if (balance < toStakers) {
                throw new Error(`Insufficient WETH balance in Fathom wallet. Have: ${ethers.formatEther(balance)}, Need: ${ethers.formatEther(toStakers)}`);
            }

            // Approve staking contract for WETH if needed
            const allowance = await this.wethToken.allowance(
                this.fathomWallet.address,
                this.STAKING_ADDRESS
            );

            if (allowance < toStakers) {
                console.log('[StakingFeeDistributor] Approving WETH for staking contract...');
                const approveTx = await this.wethToken.approve(
                    this.STAKING_ADDRESS,
                    ethers.MaxUint256
                );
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
            const record: DistributionRecord = {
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
            this.pendingClaims = this.pendingClaims.filter(
                claim => claim.source !== source || claim.amount !== amount
            );
            this.savePendingClaims();

            // Announce distribution on Telegram
            await this.announceDistribution(record, mcapBaseShare);

            return receipt.hash;
        } catch (error: any) {
            console.error('[StakingFeeDistributor] Error distributing fees:', error.message);
            throw error;
        }
    }

    /**
     * Distribute agent trading profits (in WETH)
     * Call this after agent makes profitable trades and profits are in Fathom wallet as WETH
     * @param profit - Profit amount in WETH (wei)
     */
    public async distributeAgentProfits(profit: string): Promise<string | null> {
        try {
            return await this.distributeFees(profit, 'agent');
        } catch (error: any) {
            console.error('[StakingFeeDistributor] Error distributing agent profits:', error.message);
            return null;
        }
    }

    /**
     * Distribute prediction market fees (in WETH)
     * Call this after prediction markets collect fees in Fathom wallet as WETH
     * @param fees - Fee amount in WETH (wei)
     */
    public async distributePredictionMarketFees(fees: string): Promise<string | null> {
        try {
            return await this.distributeFees(fees, 'prediction');
        } catch (error: any) {
            console.error('[StakingFeeDistributor] Error distributing prediction fees:', error.message);
            return null;
        }
    }

    /**
     * Distribute LP fees (in WETH)
     * Call this after LP fees have been claimed to Fathom wallet as WETH
     * @param fees - Fee amount in WETH (wei)
     */
    public async distributeLPFees(fees: string): Promise<string | null> {
        try {
            return await this.distributeFees(fees, 'lp');
        } catch (error: any) {
            console.error('[StakingFeeDistributor] Error distributing LP fees:', error.message);
            return null;
        }
    }

    /**
     * Manual distribution of all pending claims
     * Processes all pending claims and distributes them
     */
    public async distributeAllPending(): Promise<{ success: number; failed: number; txHashes: string[] }> {
        const results = {
            success: 0,
            failed: 0,
            txHashes: [] as string[]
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
            } catch (error: any) {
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
    public getStats() {
        const now = Date.now();
        const last24h = this.distributionHistory.filter(
            r => now - r.timestamp < 24 * 60 * 60 * 1000
        );

        const totalDistributed = this.distributionHistory.reduce(
            (sum, r) => sum + BigInt(r.distributedToStakers),
            BigInt(0)
        );

        const last24hDistributed = last24h.reduce(
            (sum, r) => sum + BigInt(r.distributedToStakers),
            BigInt(0)
        );

        return {
            config: this.config,
            fathomWallet: this.fathomWallet.address,
            stakingContract: this.STAKING_ADDRESS,
            totalDistributions: this.distributionHistory.length,
            totalDistributed: ethers.formatEther(totalDistributed),
            last24hDistributions: last24h.length,
            last24hDistributed: ethers.formatEther(last24hDistributed),
            pendingClaims: this.pendingClaims.length,
            pendingClaimsList: this.pendingClaims,
            recentDistributions: this.distributionHistory.slice(-10)
        };
    }

    /**
     * Start automatic checking for balance increases and distribution
     */
    public start(): void {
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
                console.log(`[StakingFeeDistributor] New funds detected: ${ethers.formatEther(increase)} WETH`);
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
    public stop(): void {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
            console.log('[StakingFeeDistributor] Stopped automatic checking');
        }
    }

    /**
     * Announce distribution event on Telegram
     */
    private async announceDistribution(record: DistributionRecord, mcapSharePercent: number): Promise<void> {
        if (!this.telegramBot) {
            return;
        }

        try {
            // Fetch ETH price for USD conversion
            let ethPrice: number | null = null;
            try {
                const priceResponse = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd');
                const priceData = await priceResponse.json();
                ethPrice = priceData?.ethereum?.usd || null;
            } catch (e) {
                console.error('[StakingFeeDistributor] Failed to fetch ETH price:', e);
            }

            const distributedWETH = ethers.formatEther(record.distributedToStakers);
            const treasuryWETH = ethers.formatEther(record.keptInTreasury);
            const totalWETH = ethers.formatEther(record.totalAmount);
            const distributedUSD = ethPrice ? `$${(parseFloat(distributedWETH) * ethPrice).toFixed(2)}` : 'N/A';

            const sourceLabels: Record<string, string> = {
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
                const service = this.telegramBot.getService() as any;
                if (service?.lastActiveChatId) {
                    chatId = service.lastActiveChatId;
                    console.log(`[StakingFeeDistributor] Using dynamic Telegram Chat ID: ${chatId}`);
                }
            }

            if (chatId) {
                await this.telegramBot.sendMessage(chatId, message);
                console.log('[StakingFeeDistributor] ✅ Announced distribution on Telegram');
            } else {
                console.log('[StakingFeeDistributor] Skipped Telegram: No Chat ID found');
            }
        } catch (error: any) {
            console.error('[StakingFeeDistributor] Failed to announce on Telegram:', error.message);
        }
    }
}
