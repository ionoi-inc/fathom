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
const supabase_js_1 = require("@supabase/supabase-js");
const DATA_DIR = path.join(process.cwd(), 'data');
const FEE_HISTORY_FILE = path.join(DATA_DIR, 'feeHistory.json');
// Milestone thresholds in USD
const MILESTONES = [100, 500, 1000, 5000, 10000];
class FeeTracker {
    feeData;
    checkInterval = null;
    CHECK_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
    // Supabase client for querying fee data
    // Tables used:
    // - nft_mints: NFT mint events with usd_value
    // - fee_burns: Fee claim/burn events with usd_value
    supabase = null;
    constructor() {
        // Initialize Supabase client for querying fee data
        // This is the PRIMARY data source for fee calculations
        this.initializeSupabase();
        // Load JSON file data (legacy/fallback only)
        this.feeData = this.loadFeeData();
        this.startPeriodicCheck();
    }
    /**
     * Initialize Supabase client for querying fee data
     * Supabase tables:
     * - nft_mints: Contains NFT mint events with usd_value (NFT sales fees)
     * - fee_burns: Contains fee claim/burn events with usd_value (LP/copy trading fees)
     *
     * Environment variables required:
     * - NEXT_PUBLIC_SUPABASE_URL
     * - SUPABASE_SECRET_KEY (or SUPABASE_PUBLISHABLE_KEY as fallback)
     */
    initializeSupabase() {
        try {
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
            if (supabaseUrl && supabaseKey) {
                this.supabase = (0, supabase_js_1.createClient)(supabaseUrl, supabaseKey);
            }
            else {
                console.warn('[FeeTracker] ⚠️  Supabase not configured - will use JSON file fallback');
            }
        }
        catch (error) {
            console.error('[FeeTracker] ❌ Failed to initialize Supabase:', error.message);
            console.warn('[FeeTracker]   Will use JSON file fallback');
        }
    }
    /**
     * Load fee data from JSON file (LEGACY/FALLBACK ONLY)
     * This is kept for backwards compatibility but is NOT the primary data source.
     * The primary data source is Supabase (nft_mints and fee_burns tables).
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
     * Save fee data to JSON file (LEGACY - kept for backwards compatibility)
     * Note: This is NOT the primary storage. Supabase is the source of truth.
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
     * Add fees from copy trading (LEGACY METHOD - kept for backwards compatibility)
     * Note: Primary data source is Supabase fee_burns table
     * This method is called by FeeClaimBurner when LP fees are tracked
     * See: backend/src/services/FeeClaimBurner.ts
     */
    addCopyTradingFees(amount) {
        this.feeData.copyTradingFees += amount;
        this.feeData.totalFees = this.feeData.copyTradingFees + this.feeData.agentTradingFees + this.feeData.nftSalesFees;
        this.updateMilestones();
        this.addHistoryEntry();
        this.saveFeeData();
    }
    /**
     * Add fees from agent trading (LEGACY METHOD - kept for backwards compatibility)
     * Note: This should be called when agents claim fees via FeeClaimService
     * Primary data source should be Supabase
     * See: backend/src/services/evm/FeeClaimService.ts
     */
    addAgentTradingFees(amount) {
        this.feeData.agentTradingFees += amount;
        this.feeData.totalFees = this.feeData.copyTradingFees + this.feeData.agentTradingFees + this.feeData.nftSalesFees;
        this.updateMilestones();
        this.addHistoryEntry();
        this.saveFeeData();
    }
    /**
     * Add fees from NFT sales (LEGACY METHOD - kept for backwards compatibility)
     * Note: Primary data source is Supabase nft_mints table
     * This method is called by NFTEventListener when mints are detected
     * See: backend/src/services/NFTEventListener.ts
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
     * LEGACY METHOD - history is now built from Supabase data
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
     * Get current fee data (LEGACY - returns JSON file data)
     * For accurate data, use getFeeDataForAPI() which queries Supabase
     */
    getFeeData() {
        return { ...this.feeData };
    }
    /**
     * Get fee data for API - PRIMARY METHOD
     *
     * This method queries Supabase for accurate fee totals:
     * 1. NFT Sales Fees: Sum of usd_value from nft_mints table
     * 2. Copy Trading Fees: Sum of usd_value from fee_burns table (LP fees)
     * 3. Agent Trading Fees: Currently same as copy trading (may need separate tracking)
     *
     * Data Sources:
     * - nft_mints.usd_value: USD value of FATHOM sent to treasury from NFT mints
     *   - Populated by: backend/src/services/NFTEventListener.ts
     *   - Calculation: fathom_amount * fathom_price_usd
     *   - Table schema: backend/supabase/migrations/008_add_nft_mints_table.sql
     *
     * - fee_burns.usd_value: USD value of fees claimed and burned from LP positions
     *   - Populated by: backend/src/services/FeeClaimBurner.ts
     *   - Represents LP fees from Uniswap V3 positions
     *   - Table schema: backend/supabase/migrations/007_add_fee_burns_table.sql
     *
     * Falls back to JSON file data if Supabase is not available
     *
     * API Endpoint: GET /api/fees (backend/src/index.ts line ~1360)
     */
    async getFeeDataForAPI() {
        // If Supabase is available, query it for accurate totals
        if (this.supabase) {
            try {
                console.log('[FeeTracker] Querying Supabase for fee data...');
                // ============================================================
                // 1. QUERY NFT SALES FEES from nft_mints table
                // ============================================================
                // Source: backend/src/services/NFTEventListener.ts
                // When NFTs are minted, NFTEventListener saves to nft_mints table
                // with usd_value calculated from: fathom_amount * fathom_price_usd
                const { data: nftData, error: nftError } = await this.supabase
                    .from('nft_mints')
                    .select('usd_value')
                    .not('usd_value', 'is', null);
                let nftSalesFees = 0;
                if (nftError) {
                    console.error('[FeeTracker] Error querying nft_mints:', nftError.message);
                }
                else if (nftData) {
                    nftSalesFees = nftData.reduce((sum, record) => {
                        return sum + (Number(record.usd_value) || 0);
                    }, 0);
                    console.log(`[FeeTracker] NFT Sales Fees: $${nftSalesFees.toFixed(2)} (from ${nftData.length} mints)`);
                }
                // ============================================================
                // 2. QUERY COPY TRADING FEES from fee_burns table
                // ============================================================
                // Source: backend/src/services/FeeClaimBurner.ts
                // When LP fees are claimed and burned, FeeClaimBurner saves to fee_burns table
                // with usd_value representing the USD value of the fees claimed
                const { data: burnData, error: burnError } = await this.supabase
                    .from('fee_burns')
                    .select('usd_value, weth_claimed, fathom_burned, timestamp');
                let copyTradingFees = 0;
                if (burnError) {
                    console.error('[FeeTracker] Error querying fee_burns:', burnError.message);
                }
                else if (burnData) {
                    // Sum all usd_value from fee burns
                    // These represent LP fees that were claimed and burned
                    copyTradingFees = burnData.reduce((sum, record) => {
                        const usdValue = record.usd_value ? Number(record.usd_value) : 0;
                        return sum + usdValue;
                    }, 0);
                    console.log(`[FeeTracker] Copy Trading Fees (LP): $${copyTradingFees.toFixed(2)} (from ${burnData.length} burns)`);
                }
                // ============================================================
                // 3. AGENT TRADING FEES
                // ============================================================
                // TODO: Currently agent fees are not separately tracked
                // When agents claim fees via FeeClaimService, they should be tracked separately
                // For now, agent fees = 0 (or could be part of copy trading if agents claim LP fees)
                // See: backend/src/services/evm/FeeClaimService.ts
                let agentTradingFees = 0;
                // ============================================================
                // 4. CALCULATE TOTALS
                // ============================================================
                const totalFees = nftSalesFees + agentTradingFees + copyTradingFees;
                // ============================================================
                // 5. BUILD HISTORY from Supabase data
                // ============================================================
                const history = await this.buildHistoryFromSupabase();
                // ============================================================
                // 6. CALCULATE MILESTONES
                // ============================================================
                const milestones = this.calculateMilestones(totalFees);
                console.log(`[FeeTracker] ✅ Total Fees: $${totalFees.toFixed(2)}`);
                console.log(`[FeeTracker]   - NFT Sales: $${nftSalesFees.toFixed(2)}`);
                console.log(`[FeeTracker]   - Copy Trading (LP): $${copyTradingFees.toFixed(2)}`);
                console.log(`[FeeTracker]   - Agent Trading: $${agentTradingFees.toFixed(2)}`);
                return {
                    totalFees,
                    copyTradingFees,
                    agentTradingFees,
                    nftSalesFees,
                    history,
                    milestones,
                    lastUpdated: Date.now(),
                    purchasingPower: totalFees // In USD, can be used for buybacks
                };
            }
            catch (error) {
                console.error('[FeeTracker] ❌ Error querying Supabase:', error.message);
                console.warn('[FeeTracker]   Falling back to JSON file data');
                // Fallback to JSON file data
            }
        }
        else {
            console.warn('[FeeTracker] ⚠️  Supabase not available, using JSON file data');
        }
        // Fallback to JSON file data if Supabase not available or query failed
        return {
            ...this.feeData,
            purchasingPower: this.feeData.totalFees
        };
    }
    /**
     * Build fee history from Supabase data
     *
     * Aggregates fee data by day from:
     * - nft_mints: NFT sales fees (usd_value column)
     * - fee_burns: LP/copy trading fees (usd_value column)
     *
     * Returns array of daily fee entries sorted by timestamp
     *
     * Data Sources:
     * - nft_mints table: backend/supabase/migrations/008_add_nft_mints_table.sql
     * - fee_burns table: backend/supabase/migrations/007_add_fee_burns_table.sql
     */
    async buildHistoryFromSupabase() {
        if (!this.supabase)
            return [];
        try {
            // Get NFT mints ordered by timestamp
            // Source: nft_mints table, usd_value column
            const { data: nftMints } = await this.supabase
                .from('nft_mints')
                .select('timestamp, usd_value')
                .not('usd_value', 'is', null)
                .order('timestamp', { ascending: true });
            // Get fee burns ordered by timestamp
            // Source: fee_burns table, usd_value column
            const { data: feeBurns } = await this.supabase
                .from('fee_burns')
                .select('timestamp, usd_value')
                .order('timestamp', { ascending: true });
            // Combine and aggregate by day
            // Key: day timestamp (start of day), Value: aggregated fees for that day
            const historyMap = new Map();
            // Process NFT mints - aggregate by day
            if (nftMints) {
                nftMints.forEach(mint => {
                    // Get day timestamp (start of day in milliseconds)
                    const day = Math.floor(new Date(mint.timestamp).getTime() / (1000 * 60 * 60 * 24));
                    const entry = historyMap.get(day) || {
                        timestamp: day * 1000 * 60 * 60 * 24,
                        total: 0,
                        copyTrading: 0,
                        agent: 0,
                        nftSales: 0
                    };
                    const usdValue = Number(mint.usd_value) || 0;
                    entry.nftSales += usdValue;
                    entry.total += usdValue;
                    historyMap.set(day, entry);
                });
            }
            // Process fee burns - aggregate by day
            // These represent LP fees (copy trading) that were claimed and burned
            if (feeBurns) {
                feeBurns.forEach(burn => {
                    const day = Math.floor(new Date(burn.timestamp).getTime() / (1000 * 60 * 60 * 24));
                    const entry = historyMap.get(day) || {
                        timestamp: day * 1000 * 60 * 60 * 24,
                        total: 0,
                        copyTrading: 0,
                        agent: 0,
                        nftSales: 0
                    };
                    const usdValue = Number(burn.usd_value) || 0;
                    entry.copyTrading += usdValue;
                    entry.total += usdValue;
                    historyMap.set(day, entry);
                });
            }
            // Convert map to array and sort by timestamp
            return Array.from(historyMap.values()).sort((a, b) => a.timestamp - b.timestamp);
        }
        catch (error) {
            console.error('[FeeTracker] Error building history from Supabase:', error.message);
            return [];
        }
    }
    /**
     * Calculate milestones from total fees
     *
     * Milestones: [100, 500, 1000, 5000, 10000] USD
     * Returns current milestone reached, next milestone, and progress percentage
     */
    calculateMilestones(totalFees) {
        // Find current milestone (highest milestone we've reached)
        let current = 0;
        let next = MILESTONES[0];
        for (let i = MILESTONES.length - 1; i >= 0; i--) {
            if (totalFees >= MILESTONES[i]) {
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
            ? (totalFees / next) * 100
            : ((totalFees - current) / (next - current)) * 100;
        return {
            current,
            next,
            progress: Math.min(100, Math.max(0, progress))
        };
    }
    /**
     * Periodically check and update fees
     * This will be called by the service to check for new fees from various sources
     *
     * NOTE: Since we now query Supabase directly, this is less critical,
     * but can be used to trigger cache refreshes or notifications
     */
    async checkAndUpdateFees() {
        console.log('[FeeTracker] Checking fees...');
        // Since we query Supabase on-demand, this is mainly for logging/monitoring
        // Could be extended to check for new entries and send notifications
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
        // FeeTracker started (5 min interval)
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
