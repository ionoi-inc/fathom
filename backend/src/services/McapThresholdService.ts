import { FathomPriceService } from './FathomPriceService';

/**
 * McapThresholdService - MCAP threshold checking and caching
 *
 * Checks MCAP every 15 minutes and provides threshold status
 * Same thresholds as staking contract:
 * - < $25k: 0% (inactive)
 * - $25k - $50k: 7.5% tier active
 * - $50k - $100k: 15% tier active
 * - $100k+: 33% tier active
 */

export interface McapThresholdStatus {
    currentMcap: number;
    tier: 'inactive' | 'tier1' | 'tier2' | 'tier3';
    sharePercentage: number;
    burnEnabled: boolean;
    stakingEnabled: boolean;
    lastChecked: number;
    nextThreshold?: {
        target: number;
        remaining: number;
    };
}

export class McapThresholdService {
    private priceService: FathomPriceService;
    private checkInterval: NodeJS.Timeout | null = null;
    private cachedStatus: McapThresholdStatus | null = null;
    private readonly CHECK_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes
    private readonly CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes cache

    // Thresholds (same as staking contract)
    private readonly TIER1_THRESHOLD = 25000;  // $25k
    private readonly TIER2_THRESHOLD = 50000;  // $50k
    private readonly TIER3_THRESHOLD = 100000; // $100k

    constructor(rpcUrl: string = 'https://mainnet.base.org') {
        this.priceService = new FathomPriceService(rpcUrl);
        console.log('[McapThresholdService] Initialized');
    }

    /**
     * Start automatic MCAP checking every 15 minutes
     */
    public start(): void {
        if (this.checkInterval) {
            console.log('[McapThresholdService] Already running');
            return;
        }

        // Initial check
        this.checkMcapThresholds().catch(error => {
            console.error('[McapThresholdService] Initial MCAP check failed:', error.message);
        });

        // Schedule periodic checks
        this.checkInterval = setInterval(() => {
            this.checkMcapThresholds().catch(error => {
                console.error('[McapThresholdService] Periodic MCAP check failed:', error.message);
            });
        }, this.CHECK_INTERVAL_MS);

        console.log(`[McapThresholdService] Started automatic checking (every ${this.CHECK_INTERVAL_MS / 1000 / 60} minutes)`);
    }

    /**
     * Stop automatic checking
     */
    public stop(): void {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
            console.log('[McapThresholdService] Stopped');
        }
    }

    /**
     * Check MCAP thresholds and update cache
     */
    public async checkMcapThresholds(): Promise<McapThresholdStatus> {
        try {
            const mcap = await this.priceService.getMarketCap();
            const status = this.calculateThresholdStatus(mcap);

            this.cachedStatus = status;
            console.log(`[McapThresholdService] MCAP: $${mcap.toLocaleString()}, Tier: ${status.tier}, Share: ${status.sharePercentage}%`);

            return status;
        } catch (error: any) {
            console.error('[McapThresholdService] Error checking MCAP:', error.message);

            // Return cached status if available, otherwise return safe default (inactive)
            if (this.cachedStatus) {
                console.warn('[McapThresholdService] Using cached status due to error');
                return this.cachedStatus;
            }

            // Safe default: inactive
            return {
                currentMcap: 0,
                tier: 'inactive',
                sharePercentage: 0,
                burnEnabled: false,
                stakingEnabled: false,
                lastChecked: Date.now()
            };
        }
    }

    /**
     * Get current threshold status (cached or fresh)
     */
    public async getCurrentStatus(): Promise<McapThresholdStatus> {
        // Return cached if available and not stale
        if (this.cachedStatus && (Date.now() - this.cachedStatus.lastChecked) < this.CACHE_TTL_MS) {
            return this.cachedStatus;
        }

        // Otherwise check fresh
        return await this.checkMcapThresholds();
    }

    /**
     * Get fresh threshold status (bypasses cache)
     * Use this for critical operations like fee distribution where we need current MCAP
     */
    public async getFreshStatus(): Promise<McapThresholdStatus> {
        return await this.checkMcapThresholds();
    }

    /**
     * Get current MCAP value
     */
    public async getCurrentMcap(): Promise<number> {
        const status = await this.getCurrentStatus();
        return status.currentMcap;
    }

    /**
     * Calculate threshold status from MCAP value
     */
    private calculateThresholdStatus(mcap: number): McapThresholdStatus {
        let tier: 'inactive' | 'tier1' | 'tier2' | 'tier3';
        let sharePercentage: number;
        let nextThreshold: { target: number; remaining: number } | undefined;

        if (mcap < this.TIER1_THRESHOLD) {
            tier = 'inactive';
            sharePercentage = 0;
            nextThreshold = {
                target: this.TIER1_THRESHOLD,
                remaining: this.TIER1_THRESHOLD - mcap
            };
        } else if (mcap < this.TIER2_THRESHOLD) {
            tier = 'tier1';
            sharePercentage = 7.5;
            nextThreshold = {
                target: this.TIER2_THRESHOLD,
                remaining: this.TIER2_THRESHOLD - mcap
            };
        } else if (mcap < this.TIER3_THRESHOLD) {
            tier = 'tier2';
            sharePercentage = 15;
            nextThreshold = {
                target: this.TIER3_THRESHOLD,
                remaining: this.TIER3_THRESHOLD - mcap
            };
        } else {
            tier = 'tier3';
            sharePercentage = 33;
            // No next threshold (max tier)
        }

        // Burn and staking are enabled if MCAP >= $25k
        const burnEnabled = mcap >= this.TIER1_THRESHOLD;
        const stakingEnabled = mcap >= this.TIER1_THRESHOLD;

        return {
            currentMcap: mcap,
            tier,
            sharePercentage,
            burnEnabled,
            stakingEnabled,
            lastChecked: Date.now(),
            nextThreshold
        };
    }

    /**
     * Get threshold status synchronously (returns cached value or null)
     */
    public getCachedStatus(): McapThresholdStatus | null {
        return this.cachedStatus;
    }
}
