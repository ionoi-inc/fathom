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
exports.FeeTracker = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const DATA_DIR = path.join(process.cwd(), 'data');
const FEE_HISTORY_FILE = path.join(DATA_DIR, 'feeHistory.json');
const MILESTONES = [100, 500, 1000, 5000, 10000];
class FeeTracker {
    feeData;
    checkInterval = null;
    CHECK_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
    constructor() {
        this.feeData = this.loadFeeData();
        this.startPeriodicCheck();
    }
    /**
     * Load fee data from disk or initialize new structure
     */
    loadFeeData() {
        if (!fs.existsSync(FEE_HISTORY_FILE)) {
            return {
                totalFees: 0,
                copyTradingFees: 0,
                agentTradingFees: 0,
                nftSalesFees: 0,
                history: [],
                milestones: {
                    current: 0,
                    next: MILESTONES[0],
                    progress: 0
                },
                lastUpdated: Date.now()
            };
        }
        try {
            const data = JSON.parse(fs.readFileSync(FEE_HISTORY_FILE, 'utf-8'));
            // Ensure all fields exist and recalculate totalFees to fix any discrepancies
            const copyTradingFees = data.copyTradingFees || 0;
            const agentTradingFees = data.agentTradingFees || 0;
            const nftSalesFees = data.nftSalesFees || 0;
            const calculatedTotal = copyTradingFees + agentTradingFees + nftSalesFees;
            // If stored totalFees doesn't match calculated, use calculated value
            const totalFees = (data.totalFees && Math.abs(data.totalFees - calculatedTotal) < 0.01)
                ? data.totalFees
                : calculatedTotal;
            return {
                totalFees,
                copyTradingFees,
                agentTradingFees,
                nftSalesFees,
                history: data.history || [],
                milestones: data.milestones || {
                    current: 0,
                    next: MILESTONES[0],
                    progress: 0
                },
                lastUpdated: data.lastUpdated || Date.now()
            };
        }
        catch (error) {
            console.error('[FeeTracker] Error loading fee data:', error.message);
            return {
                totalFees: 0,
                copyTradingFees: 0,
                agentTradingFees: 0,
                nftSalesFees: 0,
                history: [],
                milestones: {
                    current: 0,
                    next: MILESTONES[0],
                    progress: 0
                },
                lastUpdated: Date.now()
            };
        }
    }
    /**
     * Save fee data to disk
     */
    saveFeeData() {
        try {
            if (!fs.existsSync(DATA_DIR)) {
                fs.mkdirSync(DATA_DIR, { recursive: true });
            }
            fs.writeFileSync(FEE_HISTORY_FILE, JSON.stringify(this.feeData, null, 2));
        }
        catch (error) {
            console.error('[FeeTracker] Error saving fee data:', error.message);
        }
    }
    /**
     * Update milestone progress based on current total fees
     */
    updateMilestones() {
        const total = this.feeData.totalFees;
        // Find current milestone (highest milestone we've reached)
        let current = 0;
        let next = MILESTONES[0];
        for (let i = MILESTONES.length - 1; i >= 0; i--) {
            if (total >= MILESTONES[i]) {
                current = MILESTONES[i];
                if (i < MILESTONES.length - 1) {
                    next = MILESTONES[i + 1];
                }
                else {
                    next = MILESTONES[i] * 2; // Beyond last milestone, double it
                }
                break;
            }
        }
        // Calculate progress percentage
        const progress = current === 0
            ? (total / next) * 100
            : ((total - current) / (next - current)) * 100;
        this.feeData.milestones = {
            current,
            next,
            progress: Math.min(100, Math.max(0, progress))
        };
    }
    /**
     * Add fees from copy trading
     */
    addCopyTradingFees(amount) {
        this.feeData.copyTradingFees += amount;
        this.feeData.totalFees = this.feeData.copyTradingFees + this.feeData.agentTradingFees + this.feeData.nftSalesFees;
        this.updateMilestones();
        this.addHistoryEntry();
        this.saveFeeData();
    }
    /**
     * Add fees from agent trading
     */
    addAgentTradingFees(amount) {
        this.feeData.agentTradingFees += amount;
        this.feeData.totalFees = this.feeData.copyTradingFees + this.feeData.agentTradingFees + this.feeData.nftSalesFees;
        this.updateMilestones();
        this.addHistoryEntry();
        this.saveFeeData();
    }
    /**
     * Add fees from NFT sales (50% of 2M FATHOM mint price goes to treasury)
     */
    addNFTSalesFees(amount) {
        this.feeData.nftSalesFees += amount;
        this.feeData.totalFees = this.feeData.copyTradingFees + this.feeData.agentTradingFees + this.feeData.nftSalesFees;
        this.updateMilestones();
        this.addHistoryEntry();
        this.saveFeeData();
    }
    /**
     * Add a history entry (keeps last 1000 entries)
     */
    addHistoryEntry() {
        const entry = {
            timestamp: Date.now(),
            total: this.feeData.totalFees,
            copyTrading: this.feeData.copyTradingFees,
            agent: this.feeData.agentTradingFees,
            nftSales: this.feeData.nftSalesFees
        };
        this.feeData.history.push(entry);
        // Keep only last 1000 entries
        if (this.feeData.history.length > 1000) {
            this.feeData.history = this.feeData.history.slice(-1000);
        }
        this.feeData.lastUpdated = Date.now();
    }
    /**
     * Get current fee data
     */
    getFeeData() {
        return { ...this.feeData };
    }
    /**
     * Get fee data for API (includes purchasing power calculation)
     */
    getFeeDataForAPI() {
        return {
            ...this.feeData,
            purchasingPower: this.feeData.totalFees // In USD, can be used for buybacks
        };
    }
    /**
     * Periodically check and update fees
     * This will be called by the service to check for new fees from various sources
     */
    async checkAndUpdateFees() {
        // TODO: Implement actual fee checking logic
        // For now, this is a placeholder that can be called by other services
        // when they detect fee accumulation
        // Example: Check copy trading service for profits
        // Example: Check agent trading for profits
        console.log('[FeeTracker] Checking fees...');
        // This will be implemented when we have actual fee sources to check
    }
    /**
     * Start periodic fee checking
     */
    startPeriodicCheck() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
        }
        this.checkInterval = setInterval(() => {
            this.checkAndUpdateFees();
        }, this.CHECK_INTERVAL_MS);
        console.log('[FeeTracker] Started periodic fee checking (every 5 minutes)');
    }
    /**
     * Stop periodic fee checking
     */
    stop() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
    }
}
exports.FeeTracker = FeeTracker;
