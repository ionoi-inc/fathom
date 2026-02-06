import * as fs from 'fs';
import * as path from 'path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * FEE TRACKER SERVICE
 *
 * This service tracks all fees accumulated by the Fathom platform:
 * 1. NFT Sales Fees: From NFT mints (50% of mint price goes to treasury)
 *    - Data source: Supabase `nft_mints` table
 *    - Calculated from: `nft_mints.usd_value` column
 *    - Populated by: backend/src/services/NFTEventListener.ts
 *
 * 2. Copy Trading Fees: From LP fees claimed from Uniswap V3 positions
 *    - Data source: Supabase `fee_burns` table
 *    - Calculated from: `fee_burns.usd_value` column
 *    - Populated by: backend/src/services/FeeClaimBurner.ts
 *    - These are fees collected by FeeClaimBurner from LP positions
 *
 * 3. Agent Trading Fees: From fees claimed via FeeClaimService
 *    - Data source: Supabase `fee_burns` table (when agents auto-claim)
 *    - Note: Currently fee_burns tracks LP fees, agent fees may need separate tracking
 *    - Populated by: backend/src/services/evm/FeeClaimService.ts
 *
 * IMPORTANT: This service now queries Supabase for accurate totals instead of
 * maintaining a JSON file. The JSON file methods are kept for backwards compatibility
 * but getFeeDataForAPI() queries Supabase directly.
 *
 * Supabase Tables Used:
 * - nft_mints: See backend/supabase/migrations/008_add_nft_mints_table.sql
 * - fee_burns: See backend/supabase/migrations/007_add_fee_burns_table.sql
 */

export interface FeeData {
    totalFees: number;
    copyTradingFees: number;
    agentTradingFees: number;
    nftSalesFees: number;
    history: FeeHistoryEntry[];
    milestones: MilestoneData;
    lastUpdated: number;
}

export interface FeeHistoryEntry {
    timestamp: number;
    total: number;
    copyTrading: number;
    agent: number;
    nftSales: number;
}

export interface MilestoneData {
    current: number;
    next: number;
    progress: number; // 0-100 percentage
}

const DATA_DIR = path.join(process.cwd(), 'data');
const FEE_HISTORY_FILE = path.join(DATA_DIR, 'feeHistory.json');

// Milestone thresholds in USD
const MILESTONES = [100, 500, 1000, 5000, 10000];

export class FeeTracker {
    private feeData: FeeData;
    private checkInterval: NodeJS.Timeout | null = null;
    private readonly CHECK_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

    // Supabase client for querying fee data
    // Tables used:
    // - nft_mints: NFT mint events with usd_value
    // - fee_burns: Fee claim/burn events with usd_value
    private supabase: SupabaseClient | null = null;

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
    private initializeSupabase(): void {
        try {
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

            if (supabaseUrl && supabaseKey) {
                this.supabase = createClient(supabaseUrl, supabaseKey);
            } else {
                console.warn('[FeeTracker] ⚠️  Supabase not configured - will use JSON file fallback');
            }
        } catch (error: any) {
            console.error('[FeeTracker] ❌ Failed to initialize Supabase:', error.message);
            console.warn('[FeeTracker]   Will use JSON file fallback');
        }
    }

    /**
     * Load fee data from JSON file (LEGACY/FALLBACK ONLY)
     * This is kept for backwards compatibility but is NOT the primary data source.
     * The primary data source is Supabase (nft_mints and fee_burns tables).
     */
    private loadFeeData(): FeeData {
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
        } catch (error: any) {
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
    private saveFeeData(): void {
        try {
            if (!fs.existsSync(DATA_DIR)) {
                fs.mkdirSync(DATA_DIR, { recursive: true });
            }
            fs.writeFileSync(FEE_HISTORY_FILE, JSON.stringify(this.feeData, null, 2));
        } catch (error: any) {
            console.error('[FeeTracker] Error saving fee data:', error.message);
        }
    }

    /**
     * Update milestone progress based on current total fees
     */
    private updateMilestones(): void {
        const total = this.feeData.totalFees;

        // Find current milestone (highest milestone we've reached)
        let current = 0;
        let next = MILESTONES[0];

        for (let i = MILESTONES.length - 1; i >= 0; i--) {
            if (total >= MILESTONES[i]) {
                current = MILESTONES[i];
                if (i < MILESTONES.length - 1) {
                    next = MILESTONES[i + 1];
                } else {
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
    public addCopyTradingFees(amount: number): void {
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
    public addAgentTradingFees(amount: number): void {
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
    public addNFTSalesFees(amount: number): void {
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
    private addHistoryEntry(): void {
        const entry: FeeHistoryEntry = {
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
    public getFeeData(): FeeData {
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
    public async getFeeDataForAPI(): Promise<FeeData & { purchasingPower: number }> {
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
                } else if (nftData) {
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
                } else if (burnData) {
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
            } catch (error: any) {
                console.error('[FeeTracker] ❌ Error querying Supabase:', error.message);
                console.warn('[FeeTracker]   Falling back to JSON file data');
                // Fallback to JSON file data
            }
        } else {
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
    private async buildHistoryFromSupabase(): Promise<FeeHistoryEntry[]> {
        if (!this.supabase) return [];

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
            const historyMap = new Map<number, FeeHistoryEntry>();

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
        } catch (error: any) {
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
    private calculateMilestones(totalFees: number): MilestoneData {
        // Find current milestone (highest milestone we've reached)
        let current = 0;
        let next = MILESTONES[0];

        for (let i = MILESTONES.length - 1; i >= 0; i--) {
            if (totalFees >= MILESTONES[i]) {
                current = MILESTONES[i];
                if (i < MILESTONES.length - 1) {
                    next = MILESTONES[i + 1];
                } else {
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
    public async checkAndUpdateFees(): Promise<void> {
        console.log('[FeeTracker] Checking fees...');
        // Since we query Supabase on-demand, this is mainly for logging/monitoring
        // Could be extended to check for new entries and send notifications
    }

    /**
     * Start periodic fee checking
     */
    private startPeriodicCheck(): void {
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
    public stop(): void {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
        }
    }
}
