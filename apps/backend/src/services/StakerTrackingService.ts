import { ethers } from 'ethers';
import { IdentityService } from './IdentityService';
import { BASE_RPC_URL } from './constants';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * StakerTrackingService - Track stakers and cache their profile info
 *
 * This service:
 * 1. Queries the staking contract for staker positions
 * 2. Resolves wallet addresses to FID/username/PFP via IdentityService
 * 3. Tracks staking metrics (total staked, weighted stake, position count)
 * 4. Saves to Supabase for public display (OGs page)
 *
 * Similar to SentimentAnalysisService - caches profile info from Neynar
 */

interface StakerData {
    walletAddress: string;
    fid?: number;
    username?: string;
    pfpUrl?: string;
    totalStaked: string; // FATHOM amount (wei -> formatted)
    totalWeightedStake: string; // Weighted stake (wei -> formatted)
    positionCount: number;
    firstStakedAt?: string;
    lastStakedAt?: string;
    lastUnstakedAt?: string;
}

export class StakerTrackingService {
    private provider: ethers.JsonRpcProvider;
    private stakingContract: ethers.Contract;
    private supabase: SupabaseClient | null = null;
    private readonly STAKING_ADDRESS: string;

    // Staking contract ABI (minimal - only functions we need)
    private readonly STAKING_ABI = [
        'function getStakeCount(address user) external view returns (uint256)',
        'function getStake(address user, uint256 stakeIndex) external view returns (uint256 amount, uint256 lockPeriod, uint256 unlockTime, uint256 multiplier, uint256 weightedAmount, uint256 pendingRewards)',
        'function totalStaked(address user) external view returns (uint256)',
    ];

    constructor(stakingAddress: string, rpcUrl: string = BASE_RPC_URL) {
        this.STAKING_ADDRESS = stakingAddress;
        this.provider = new ethers.JsonRpcProvider(rpcUrl);

        // Initialize staking contract (read-only, no wallet needed)
        this.stakingContract = new ethers.Contract(
            this.STAKING_ADDRESS,
            this.STAKING_ABI,
            this.provider
        );

        // Initialize Supabase for persistence
        try {
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
            if (supabaseUrl && supabaseKey) {
                this.supabase = createClient(supabaseUrl, supabaseKey);
                console.log('[StakerTracking] Supabase client initialized');
            } else {
                console.warn('[StakerTracking] Supabase not configured - stakers will not be saved');
            }
        } catch (error: any) {
            console.warn('[StakerTracking] Failed to initialize Supabase:', error.message);
        }

        console.log('[StakerTracking] Initialized');
        console.log(`  Staking contract: ${this.STAKING_ADDRESS}`);
    }

    /**
     * Sync a staker's data from the contract and save to Supabase
     * This should be called after stake/unstake transactions
     */
    async syncStaker(walletAddress: string): Promise<StakerData | null> {
        try {
            // Normalize address (lowercase)
            const normalizedAddress = walletAddress.toLowerCase();

            // Query contract for staker positions
            const [stakeCount, totalStakedWei] = await Promise.all([
                this.stakingContract.getStakeCount(normalizedAddress),
                this.stakingContract.totalStaked(normalizedAddress)
            ]);

            const positionCount = Number(stakeCount);
            const totalStaked = ethers.formatEther(totalStakedWei);

            // If no positions, check if they should be removed or just have zero
            // We'll keep the record but with zero values
            if (positionCount === 0) {
                // Calculate total weighted stake (would be 0, but let's be explicit)
                const totalWeightedStake = '0';

                // Try to resolve wallet to user (for PFP/username caching)
                const identity = await IdentityService.resolveWalletToUser(normalizedAddress);

                const stakerData: StakerData = {
                    walletAddress: normalizedAddress,
                    fid: identity?.fid,
                    username: identity?.username,
                    pfpUrl: identity?.pfp_url,
                    totalStaked: totalStaked,
                    totalWeightedStake: totalWeightedStake,
                    positionCount: 0,
                    lastUnstakedAt: new Date().toISOString()
                };

                // Save to Supabase
                await this.saveStakerToSupabase(stakerData);

                return stakerData;
            }

            // Get all positions to calculate total weighted stake
            const positions = [];
            for (let i = 0; i < positionCount; i++) {
                try {
                    const position = await this.stakingContract.getStake(normalizedAddress, i);
                    positions.push(position);
                } catch (error: any) {
                    console.warn(`[StakerTracking] Failed to fetch position ${i} for ${normalizedAddress}:`, error.message);
                }
            }

            // Calculate total weighted stake
            let totalWeightedStakeWei = BigInt(0);
            let firstStakeTime: number | null = null;
            let lastStakeTime: number | null = null;

            for (const position of positions) {
                const [amount, lockPeriod, unlockTime, multiplier, weightedAmount] = position;
                totalWeightedStakeWei += weightedAmount;

                // Track first/last stake times (unlockTime - lockPeriod = stakeTime)
                const stakeTime = Number(unlockTime) - Number(lockPeriod);
                if (firstStakeTime === null || stakeTime < firstStakeTime) {
                    firstStakeTime = stakeTime;
                }
                if (lastStakeTime === null || stakeTime > lastStakeTime) {
                    lastStakeTime = stakeTime;
                }
            }

            const totalWeightedStake = ethers.formatEther(totalWeightedStakeWei);

            // Resolve wallet to user (for PFP/username caching)
            const identity = await IdentityService.resolveWalletToUser(normalizedAddress);

            const stakerData: StakerData = {
                walletAddress: normalizedAddress,
                fid: identity?.fid,
                username: identity?.username,
                pfpUrl: identity?.pfp_url,
                totalStaked: totalStaked,
                totalWeightedStake: totalWeightedStake,
                positionCount: positionCount,
                firstStakedAt: firstStakeTime ? new Date(firstStakeTime * 1000).toISOString() : undefined,
                lastStakedAt: lastStakeTime ? new Date(lastStakeTime * 1000).toISOString() : undefined
            };

            // Save to Supabase
            await this.saveStakerToSupabase(stakerData);

            console.log(`[StakerTracking] ✅ Synced staker ${normalizedAddress}: ${totalStaked} FATHOM staked, ${positionCount} positions`);
            return stakerData;
        } catch (error: any) {
            console.error(`[StakerTracking] Failed to sync staker ${walletAddress}:`, error.message);
            return null;
        }
    }

    /**
     * Save staker data to Supabase
     */
    private async saveStakerToSupabase(data: StakerData): Promise<void> {
        if (!this.supabase) {
            console.warn('[StakerTracking] Supabase not configured, skipping save');
            return;
        }

        try {
            const supabaseData = {
                wallet_address: data.walletAddress.toLowerCase(),
                fid: data.fid || null,
                username: data.username || null,
                pfp_url: data.pfpUrl || null,
                total_staked: data.totalStaked,
                total_weighted_stake: data.totalWeightedStake,
                position_count: data.positionCount,
                first_staked_at: data.firstStakedAt || null,
                last_staked_at: data.lastStakedAt || null,
                last_unstaked_at: data.lastUnstakedAt || null,
                updated_at: new Date().toISOString()
            };

            // Upsert (insert or update if exists)
            const { error } = await this.supabase
                .from('stakers')
                .upsert(supabaseData, {
                    onConflict: 'wallet_address',
                    ignoreDuplicates: false
                });

            if (error) {
                console.error('[StakerTracking] Failed to save to Supabase:', error.message);
            } else {
                console.log(`[StakerTracking] ✅ Saved staker to Supabase: ${data.walletAddress}`);
            }
        } catch (error: any) {
            console.error('[StakerTracking] Error saving to Supabase:', error.message);
        }
    }

    /**
     * Get all stakers from Supabase (for OGs display)
     */
    async getAllStakers(): Promise<StakerData[]> {
        if (!this.supabase) {
            console.warn('[StakerTracking] Supabase not configured, cannot fetch stakers');
            return [];
        }

        try {
            const { data, error } = await this.supabase
                .from('stakers')
                .select('*')
                .gt('total_staked', 0) // Only return stakers with active positions
                .order('total_weighted_stake', { ascending: false });

            if (error) {
                console.error('[StakerTracking] Failed to fetch stakers:', error.message);
                return [];
            }

            return (data || []).map((row: any) => ({
                walletAddress: row.wallet_address,
                fid: row.fid || undefined,
                username: row.username || undefined,
                pfpUrl: row.pfp_url || undefined,
                totalStaked: row.total_staked,
                totalWeightedStake: row.total_weighted_stake,
                positionCount: row.position_count,
                firstStakedAt: row.first_staked_at || undefined,
                lastStakedAt: row.last_staked_at || undefined,
                lastUnstakedAt: row.last_unstaked_at || undefined
            }));
        } catch (error: any) {
            console.error('[StakerTracking] Error fetching stakers:', error.message);
            return [];
        }
    }
}
