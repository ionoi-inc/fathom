import { ethers } from 'ethers';
import * as fs from 'fs';
import * as path from 'path';

/**
 * FaucetRefillService - Automated refill of FathomDailyReward faucet
 *
 * FLYWHEEL MODEL:
 * 1. Users mint NFTs → 50% of FATHOM goes to Fathom Wallet (treasury)
 * 2. This service monitors FathomDailyReward contract balance
 * 3. When balance drops below threshold, auto-refill from Fathom Wallet
 * 4. Users claim daily rewards → cycle continues
 *
 * Uses FATHOM_EVM_PRIVATE_KEY (same wallet that receives NFT fees)
 */

interface RefillConfig {
    // Minimum balance threshold - trigger refill when faucet drops below this
    minBalanceThreshold: string;  // in FATHOM tokens (e.g., "5000000" = 5M)

    // Amount to refill each time
    refillAmount: string;  // in FATHOM tokens (e.g., "10000000" = 10M)

    // How often to check faucet balance (in seconds)
    checkIntervalSeconds: number;

    // Minimum Fathom wallet balance to maintain (don't drain treasury below this)
    minTreasuryReserve: string;

    // Enable/disable automatic refills
    autoRefillEnabled: boolean;
}

interface RefillRecord {
    timestamp: number;
    faucetBalanceBefore: string;
    refillAmount: string;
    txHash: string;
    treasuryBalanceAfter: string;
}

const CONFIG_FILE = path.join(process.cwd(), 'data', 'faucet-refill-config.json');
const HISTORY_FILE = path.join(process.cwd(), 'data', 'faucet-refill-history.json');

const DEFAULT_CONFIG: RefillConfig = {
    minBalanceThreshold: '5000000',    // 5M FATHOM - trigger refill below this
    refillAmount: '10000000',          // 10M FATHOM per refill
    checkIntervalSeconds: 3600,        // Check every hour
    minTreasuryReserve: '50000000',    // Keep at least 50M in treasury
    autoRefillEnabled: true
};

export class FaucetRefillService {
    private provider: ethers.JsonRpcProvider;
    private fathomWallet: ethers.Wallet;
    private fathomToken: ethers.Contract;
    private dailyRewardFaucet: ethers.Contract;
    private config: RefillConfig;
    private refillHistory: RefillRecord[] = [];
    private checkInterval: NodeJS.Timeout | null = null;

    // Contract addresses
    private readonly FATHOM_TOKEN = '0x945320509683cfc75190684a8d258e8711353b07';
    private readonly DAILY_REWARD_FAUCET = '0xb91BeBe046200676449f87219965158679A8AF94';

    // ABIs
    private readonly ERC20_ABI = [
        'function balanceOf(address account) external view returns (uint256)',
        'function transfer(address to, uint256 amount) external returns (bool)',
        'function approve(address spender, uint256 amount) external returns (bool)'
    ];

    private readonly DAILY_REWARD_ABI = [
        'function getContractBalance() external view returns (uint256)',
        'function CLAIM_AMOUNT() external view returns (uint256)',
        'function totalClaims() external view returns (uint256)',
        'function totalDistributed() external view returns (uint256)'
    ];

    constructor(rpcUrl: string = 'https://mainnet.base.org') {
        // Initialize provider
        this.provider = new ethers.JsonRpcProvider(rpcUrl);

        // Initialize Fathom wallet (treasury - receives NFT fees)
        const privateKey = process.env.FATHOM_EVM_PRIVATE_KEY;
        if (!privateKey) {
            throw new Error('FATHOM_EVM_PRIVATE_KEY not found in environment');
        }
        this.fathomWallet = new ethers.Wallet(privateKey, this.provider);

        // Initialize contracts
        this.fathomToken = new ethers.Contract(
            this.FATHOM_TOKEN,
            this.ERC20_ABI,
            this.fathomWallet
        );

        this.dailyRewardFaucet = new ethers.Contract(
            this.DAILY_REWARD_FAUCET,
            this.DAILY_REWARD_ABI,
            this.fathomWallet
        );

        // Load config and history
        this.config = this.loadConfig();
        this.refillHistory = this.loadHistory();

        console.log('[FaucetRefillService] Initialized');
        console.log(`  Fathom Wallet (Treasury): ${this.fathomWallet.address}`);
        console.log(`  Daily Reward Faucet: ${this.DAILY_REWARD_FAUCET}`);
        console.log(`  Min Balance Threshold: ${this.formatTokens(this.config.minBalanceThreshold)} FATHOM`);
        console.log(`  Refill Amount: ${this.formatTokens(this.config.refillAmount)} FATHOM`);
        console.log(`  Auto Refill: ${this.config.autoRefillEnabled ? 'ENABLED' : 'DISABLED'}`);
    }

    // ============ Initialization ============

    /**
     * Initialize and start monitoring
     */
    public async initialize(): Promise<void> {
        const status = await this.getStatus();
        console.log(`[FaucetRefillService] Status:`);
        console.log(`  Faucet Balance: ${status.faucetBalanceFormatted} FATHOM`);
        console.log(`  Treasury Balance: ${status.treasuryBalanceFormatted} FATHOM`);
        console.log(`  Needs Refill: ${status.needsRefill ? 'YES' : 'No'}`);
        console.log(`  Can Refill: ${status.canRefill ? 'YES' : 'No (insufficient treasury balance)'}`);
    }

    /**
     * Start automatic monitoring and refills
     */
    public startAutoRefill(): void {
        if (this.checkInterval) {
            console.log('[FaucetRefillService] Auto-refill already running');
            return;
        }

        console.log(`[FaucetRefillService] Starting auto-refill monitoring (every ${this.config.checkIntervalSeconds}s)`);

        // Check immediately
        this.checkAndRefill();

        // Then check periodically
        this.checkInterval = setInterval(
            () => this.checkAndRefill(),
            this.config.checkIntervalSeconds * 1000
        );
    }

    /**
     * Stop automatic monitoring
     */
    public stopAutoRefill(): void {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
            console.log('[FaucetRefillService] Auto-refill stopped');
        }
    }

    // ============ Core Logic ============

    /**
     * Check faucet balance and refill if needed
     */
    public async checkAndRefill(): Promise<boolean> {
        try {
            const status = await this.getStatus();

            console.log(`[FaucetRefillService] Check: Faucet=${status.faucetBalanceFormatted}, Treasury=${status.treasuryBalanceFormatted}`);

            if (!status.needsRefill) {
                console.log('[FaucetRefillService] Faucet balance OK, no refill needed');
                return false;
            }

            if (!this.config.autoRefillEnabled) {
                console.log('[FaucetRefillService] ⚠️ Refill needed but auto-refill is DISABLED');
                return false;
            }

            if (!status.canRefill) {
                console.log('[FaucetRefillService] ⚠️ Cannot refill - treasury balance too low');
                console.log(`  Treasury: ${status.treasuryBalanceFormatted} FATHOM`);
                console.log(`  Reserve requirement: ${this.formatTokens(this.config.minTreasuryReserve)} FATHOM`);
                return false;
            }

            // Execute refill
            return await this.executeRefill();

        } catch (error: any) {
            console.error('[FaucetRefillService] Check failed:', error.message);
            return false;
        }
    }

    /**
     * Execute a refill transfer
     */
    public async executeRefill(): Promise<boolean> {
        try {
            const faucetBalanceBefore = await this.dailyRewardFaucet.getContractBalance();
            const refillAmountWei = ethers.parseEther(this.config.refillAmount);

            console.log(`[FaucetRefillService] Executing refill...`);
            console.log(`  Amount: ${this.formatTokens(this.config.refillAmount)} FATHOM`);
            console.log(`  From: ${this.fathomWallet.address}`);
            console.log(`  To: ${this.DAILY_REWARD_FAUCET}`);

            // Transfer FATHOM tokens to faucet
            const tx = await this.fathomToken.transfer(this.DAILY_REWARD_FAUCET, refillAmountWei);
            console.log(`  TX: ${tx.hash}`);

            // Wait for confirmation
            const receipt = await tx.wait();

            if (receipt.status === 1) {
                const treasuryBalanceAfter = await this.fathomToken.balanceOf(this.fathomWallet.address);

                // Record the refill
                const record: RefillRecord = {
                    timestamp: Date.now(),
                    faucetBalanceBefore: ethers.formatEther(faucetBalanceBefore),
                    refillAmount: this.config.refillAmount,
                    txHash: tx.hash,
                    treasuryBalanceAfter: ethers.formatEther(treasuryBalanceAfter)
                };

                this.refillHistory.push(record);
                this.saveHistory();

                console.log(`[FaucetRefillService] ✅ Refill successful!`);
                console.log(`  TX Hash: ${tx.hash}`);
                console.log(`  Treasury remaining: ${this.formatTokens(ethers.formatEther(treasuryBalanceAfter))} FATHOM`);

                return true;
            } else {
                console.error('[FaucetRefillService] ❌ Transaction failed');
                return false;
            }

        } catch (error: any) {
            console.error('[FaucetRefillService] Refill failed:', error.message);
            return false;
        }
    }

    /**
     * Manual refill with custom amount
     */
    public async manualRefill(amount: string): Promise<boolean> {
        try {
            const amountWei = ethers.parseEther(amount);
            const treasuryBalance = await this.fathomToken.balanceOf(this.fathomWallet.address);

            if (amountWei > treasuryBalance) {
                console.error(`[FaucetRefillService] Insufficient treasury balance`);
                console.error(`  Requested: ${amount} FATHOM`);
                console.error(`  Available: ${ethers.formatEther(treasuryBalance)} FATHOM`);
                return false;
            }

            const faucetBalanceBefore = await this.dailyRewardFaucet.getContractBalance();

            console.log(`[FaucetRefillService] Manual refill: ${amount} FATHOM`);

            const tx = await this.fathomToken.transfer(this.DAILY_REWARD_FAUCET, amountWei);
            const receipt = await tx.wait();

            if (receipt.status === 1) {
                const treasuryBalanceAfter = await this.fathomToken.balanceOf(this.fathomWallet.address);

                const record: RefillRecord = {
                    timestamp: Date.now(),
                    faucetBalanceBefore: ethers.formatEther(faucetBalanceBefore),
                    refillAmount: amount,
                    txHash: tx.hash,
                    treasuryBalanceAfter: ethers.formatEther(treasuryBalanceAfter)
                };

                this.refillHistory.push(record);
                this.saveHistory();

                console.log(`[FaucetRefillService] ✅ Manual refill successful: ${tx.hash}`);
                return true;
            }

            return false;

        } catch (error: any) {
            console.error('[FaucetRefillService] Manual refill failed:', error.message);
            return false;
        }
    }

    // ============ Status & Getters ============

    /**
     * Get current status
     */
    public async getStatus(): Promise<{
        faucetBalance: bigint;
        faucetBalanceFormatted: string;
        treasuryBalance: bigint;
        treasuryBalanceFormatted: string;
        needsRefill: boolean;
        canRefill: boolean;
        claimAmount: bigint;
        totalClaims: bigint;
        totalDistributed: bigint;
        estimatedClaimsRemaining: number;
    }> {
        const [faucetBalance, treasuryBalance, claimAmount, totalClaims, totalDistributed] = await Promise.all([
            this.dailyRewardFaucet.getContractBalance(),
            this.fathomToken.balanceOf(this.fathomWallet.address),
            this.dailyRewardFaucet.CLAIM_AMOUNT(),
            this.dailyRewardFaucet.totalClaims(),
            this.dailyRewardFaucet.totalDistributed()
        ]);

        const thresholdWei = ethers.parseEther(this.config.minBalanceThreshold);
        const reserveWei = ethers.parseEther(this.config.minTreasuryReserve);
        const refillAmountWei = ethers.parseEther(this.config.refillAmount);

        const needsRefill = faucetBalance < thresholdWei;
        const canRefill = treasuryBalance > (reserveWei + refillAmountWei);

        const estimatedClaimsRemaining = claimAmount > BigInt(0)
            ? Number(faucetBalance / claimAmount)
            : 0;

        return {
            faucetBalance,
            faucetBalanceFormatted: this.formatTokens(ethers.formatEther(faucetBalance)),
            treasuryBalance,
            treasuryBalanceFormatted: this.formatTokens(ethers.formatEther(treasuryBalance)),
            needsRefill,
            canRefill,
            claimAmount,
            totalClaims,
            totalDistributed,
            estimatedClaimsRemaining
        };
    }

    /**
     * Get refill history
     */
    public getHistory(): RefillRecord[] {
        return this.refillHistory;
    }

    /**
     * Get last N refills
     */
    public getRecentRefills(count: number = 10): RefillRecord[] {
        return this.refillHistory.slice(-count);
    }

    // ============ Configuration ============

    /**
     * Update configuration
     */
    public updateConfig(updates: Partial<RefillConfig>): void {
        this.config = { ...this.config, ...updates };
        this.saveConfig();
        console.log('[FaucetRefillService] Config updated:', this.config);
    }

    /**
     * Get current configuration
     */
    public getConfig(): RefillConfig {
        return { ...this.config };
    }

    /**
     * Enable/disable auto refill
     */
    public setAutoRefillEnabled(enabled: boolean): void {
        this.config.autoRefillEnabled = enabled;
        this.saveConfig();
        console.log(`[FaucetRefillService] Auto refill ${enabled ? 'ENABLED' : 'DISABLED'}`);
    }

    // ============ File Operations ============

    private loadConfig(): RefillConfig {
        try {
            if (fs.existsSync(CONFIG_FILE)) {
                const data = fs.readFileSync(CONFIG_FILE, 'utf-8');
                return { ...DEFAULT_CONFIG, ...JSON.parse(data) };
            }
        } catch (error) {
            console.warn('[FaucetRefillService] Could not load config, using defaults');
        }
        return { ...DEFAULT_CONFIG };
    }

    private saveConfig(): void {
        try {
            const dir = path.dirname(CONFIG_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(CONFIG_FILE, JSON.stringify(this.config, null, 2));
        } catch (error) {
            console.error('[FaucetRefillService] Could not save config:', error);
        }
    }

    private loadHistory(): RefillRecord[] {
        try {
            if (fs.existsSync(HISTORY_FILE)) {
                const data = fs.readFileSync(HISTORY_FILE, 'utf-8');
                return JSON.parse(data);
            }
        } catch (error) {
            console.warn('[FaucetRefillService] Could not load history');
        }
        return [];
    }

    private saveHistory(): void {
        try {
            const dir = path.dirname(HISTORY_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(HISTORY_FILE, JSON.stringify(this.refillHistory, null, 2));
        } catch (error) {
            console.error('[FaucetRefillService] Could not save history:', error);
        }
    }

    // ============ Utilities ============

    private formatTokens(amount: string): string {
        const num = parseFloat(amount);
        if (num >= 1_000_000) {
            return `${(num / 1_000_000).toFixed(2)}M`;
        } else if (num >= 1_000) {
            return `${(num / 1_000).toFixed(2)}K`;
        }
        return num.toFixed(2);
    }
}
