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
exports.FaucetRefillService = void 0;
const ethers_1 = require("ethers");
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const CONFIG_FILE = path.join(process.cwd(), 'data', 'faucet-refill-config.json');
const HISTORY_FILE = path.join(process.cwd(), 'data', 'faucet-refill-history.json');
const DEFAULT_CONFIG = {
    minBalanceThreshold: '5000000', // 5M FATHOM - trigger refill below this
    refillAmount: '10000000', // 10M FATHOM per refill
    checkIntervalSeconds: 3600, // Check every hour
    minTreasuryReserve: '50000000', // Keep at least 50M in treasury
    autoRefillEnabled: true
};
class FaucetRefillService {
    provider;
    fathomWallet;
    fathomToken;
    dailyRewardFaucet;
    config;
    refillHistory = [];
    checkInterval = null;
    // Contract addresses
    FATHOM_TOKEN = '0x945320509683cfc75190684a8d258e8711353b07';
    DAILY_REWARD_FAUCET = '0xb91BeBe046200676449f87219965158679A8AF94';
    // ABIs
    ERC20_ABI = [
        'function balanceOf(address account) external view returns (uint256)',
        'function transfer(address to, uint256 amount) external returns (bool)',
        'function approve(address spender, uint256 amount) external returns (bool)'
    ];
    DAILY_REWARD_ABI = [
        'function getContractBalance() external view returns (uint256)',
        'function CLAIM_AMOUNT() external view returns (uint256)',
        'function totalClaims() external view returns (uint256)',
        'function totalDistributed() external view returns (uint256)'
    ];
    constructor(rpcUrl = 'https://mainnet.base.org') {
        // Initialize provider
        this.provider = new ethers_1.ethers.JsonRpcProvider(rpcUrl);
        // Initialize Fathom wallet (treasury - receives NFT fees)
        const privateKey = process.env.FATHOM_EVM_PRIVATE_KEY;
        if (!privateKey) {
            throw new Error('FATHOM_EVM_PRIVATE_KEY not found in environment');
        }
        this.fathomWallet = new ethers_1.ethers.Wallet(privateKey, this.provider);
        // Initialize contracts
        this.fathomToken = new ethers_1.ethers.Contract(this.FATHOM_TOKEN, this.ERC20_ABI, this.fathomWallet);
        this.dailyRewardFaucet = new ethers_1.ethers.Contract(this.DAILY_REWARD_FAUCET, this.DAILY_REWARD_ABI, this.fathomWallet);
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
    async initialize() {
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
    startAutoRefill() {
        if (this.checkInterval) {
            console.log('[FaucetRefillService] Auto-refill already running');
            return;
        }
        console.log(`[FaucetRefillService] Starting auto-refill monitoring (every ${this.config.checkIntervalSeconds}s)`);
        // Check immediately
        this.checkAndRefill();
        // Then check periodically
        this.checkInterval = setInterval(() => this.checkAndRefill(), this.config.checkIntervalSeconds * 1000);
    }
    /**
     * Stop automatic monitoring
     */
    stopAutoRefill() {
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
    async checkAndRefill() {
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
        }
        catch (error) {
            console.error('[FaucetRefillService] Check failed:', error.message);
            return false;
        }
    }
    /**
     * Execute a refill transfer
     */
    async executeRefill() {
        try {
            const faucetBalanceBefore = await this.dailyRewardFaucet.getContractBalance();
            const refillAmountWei = ethers_1.ethers.parseEther(this.config.refillAmount);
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
                const record = {
                    timestamp: Date.now(),
                    faucetBalanceBefore: ethers_1.ethers.formatEther(faucetBalanceBefore),
                    refillAmount: this.config.refillAmount,
                    txHash: tx.hash,
                    treasuryBalanceAfter: ethers_1.ethers.formatEther(treasuryBalanceAfter)
                };
                this.refillHistory.push(record);
                this.saveHistory();
                console.log(`[FaucetRefillService] ✅ Refill successful!`);
                console.log(`  TX Hash: ${tx.hash}`);
                console.log(`  Treasury remaining: ${this.formatTokens(ethers_1.ethers.formatEther(treasuryBalanceAfter))} FATHOM`);
                return true;
            }
            else {
                console.error('[FaucetRefillService] ❌ Transaction failed');
                return false;
            }
        }
        catch (error) {
            console.error('[FaucetRefillService] Refill failed:', error.message);
            return false;
        }
    }
    /**
     * Manual refill with custom amount
     */
    async manualRefill(amount) {
        try {
            const amountWei = ethers_1.ethers.parseEther(amount);
            const treasuryBalance = await this.fathomToken.balanceOf(this.fathomWallet.address);
            if (amountWei > treasuryBalance) {
                console.error(`[FaucetRefillService] Insufficient treasury balance`);
                console.error(`  Requested: ${amount} FATHOM`);
                console.error(`  Available: ${ethers_1.ethers.formatEther(treasuryBalance)} FATHOM`);
                return false;
            }
            const faucetBalanceBefore = await this.dailyRewardFaucet.getContractBalance();
            console.log(`[FaucetRefillService] Manual refill: ${amount} FATHOM`);
            const tx = await this.fathomToken.transfer(this.DAILY_REWARD_FAUCET, amountWei);
            const receipt = await tx.wait();
            if (receipt.status === 1) {
                const treasuryBalanceAfter = await this.fathomToken.balanceOf(this.fathomWallet.address);
                const record = {
                    timestamp: Date.now(),
                    faucetBalanceBefore: ethers_1.ethers.formatEther(faucetBalanceBefore),
                    refillAmount: amount,
                    txHash: tx.hash,
                    treasuryBalanceAfter: ethers_1.ethers.formatEther(treasuryBalanceAfter)
                };
                this.refillHistory.push(record);
                this.saveHistory();
                console.log(`[FaucetRefillService] ✅ Manual refill successful: ${tx.hash}`);
                return true;
            }
            return false;
        }
        catch (error) {
            console.error('[FaucetRefillService] Manual refill failed:', error.message);
            return false;
        }
    }
    // ============ Status & Getters ============
    /**
     * Get current status
     */
    async getStatus() {
        const [faucetBalance, treasuryBalance, claimAmount, totalClaims, totalDistributed] = await Promise.all([
            this.dailyRewardFaucet.getContractBalance(),
            this.fathomToken.balanceOf(this.fathomWallet.address),
            this.dailyRewardFaucet.CLAIM_AMOUNT(),
            this.dailyRewardFaucet.totalClaims(),
            this.dailyRewardFaucet.totalDistributed()
        ]);
        const thresholdWei = ethers_1.ethers.parseEther(this.config.minBalanceThreshold);
        const reserveWei = ethers_1.ethers.parseEther(this.config.minTreasuryReserve);
        const refillAmountWei = ethers_1.ethers.parseEther(this.config.refillAmount);
        const needsRefill = faucetBalance < thresholdWei;
        const canRefill = treasuryBalance > (reserveWei + refillAmountWei);
        const estimatedClaimsRemaining = claimAmount > 0n
            ? Number(faucetBalance / claimAmount)
            : 0;
        return {
            faucetBalance,
            faucetBalanceFormatted: this.formatTokens(ethers_1.ethers.formatEther(faucetBalance)),
            treasuryBalance,
            treasuryBalanceFormatted: this.formatTokens(ethers_1.ethers.formatEther(treasuryBalance)),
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
    getHistory() {
        return this.refillHistory;
    }
    /**
     * Get last N refills
     */
    getRecentRefills(count = 10) {
        return this.refillHistory.slice(-count);
    }
    // ============ Configuration ============
    /**
     * Update configuration
     */
    updateConfig(updates) {
        this.config = { ...this.config, ...updates };
        this.saveConfig();
        console.log('[FaucetRefillService] Config updated:', this.config);
    }
    /**
     * Get current configuration
     */
    getConfig() {
        return { ...this.config };
    }
    /**
     * Enable/disable auto refill
     */
    setAutoRefillEnabled(enabled) {
        this.config.autoRefillEnabled = enabled;
        this.saveConfig();
        console.log(`[FaucetRefillService] Auto refill ${enabled ? 'ENABLED' : 'DISABLED'}`);
    }
    // ============ File Operations ============
    loadConfig() {
        try {
            if (fs.existsSync(CONFIG_FILE)) {
                const data = fs.readFileSync(CONFIG_FILE, 'utf-8');
                return { ...DEFAULT_CONFIG, ...JSON.parse(data) };
            }
        }
        catch (error) {
            console.warn('[FaucetRefillService] Could not load config, using defaults');
        }
        return { ...DEFAULT_CONFIG };
    }
    saveConfig() {
        try {
            const dir = path.dirname(CONFIG_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(CONFIG_FILE, JSON.stringify(this.config, null, 2));
        }
        catch (error) {
            console.error('[FaucetRefillService] Could not save config:', error);
        }
    }
    loadHistory() {
        try {
            if (fs.existsSync(HISTORY_FILE)) {
                const data = fs.readFileSync(HISTORY_FILE, 'utf-8');
                return JSON.parse(data);
            }
        }
        catch (error) {
            console.warn('[FaucetRefillService] Could not load history');
        }
        return [];
    }
    saveHistory() {
        try {
            const dir = path.dirname(HISTORY_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(HISTORY_FILE, JSON.stringify(this.refillHistory, null, 2));
        }
        catch (error) {
            console.error('[FaucetRefillService] Could not save history:', error);
        }
    }
    // ============ Utilities ============
    formatTokens(amount) {
        const num = parseFloat(amount);
        if (num >= 1_000_000) {
            return `${(num / 1_000_000).toFixed(2)}M`;
        }
        else if (num >= 1_000) {
            return `${(num / 1_000).toFixed(2)}K`;
        }
        return num.toFixed(2);
    }
}
exports.FaucetRefillService = FaucetRefillService;
