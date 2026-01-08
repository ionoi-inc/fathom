import { EventEmitter } from 'events';
import { ethers } from 'ethers';
import fs from 'fs';
import path from 'path';
import { FATHOM_TOKEN_ADDRESS } from './constants';

const DATA_DIR = path.join(process.cwd(), 'data');
const CURATORS_DIR = path.join(DATA_DIR, 'curators');

// Ensure directories exist
if (!fs.existsSync(CURATORS_DIR)) {
    fs.mkdirSync(CURATORS_DIR, { recursive: true });
}

export interface CuratorProfile {
    wallet: string;
    username?: string;
    signalsGenerated: number;
    signalsProfitable: number;
    totalAlphaGenerated: number; // Total profit from followers
    followers: number; // How many copy their trades
    reputationScore: number; // 0-100
    fathomBalance: number;
    accessTier: 'BASIC' | 'PREMIUM' | 'ELITE';
    lastUpdated: string;
}

export interface CuratorStats {
    signalsGenerated: number;
    signalsProfitable: number;
    totalAlphaGenerated: number;
    followers: number;
    winRate: number;
    reputationScore: number;
}

export class CuratorService extends EventEmitter {
    private profiles: Map<string, CuratorProfile> = new Map();
    private readonly FATHOM_TOKEN_ADDRESS = FATHOM_TOKEN_ADDRESS;
    private readonly ERC20_ABI = [
        'function balanceOf(address owner) view returns (uint256)',
        'function decimals() view returns (uint8)'
    ];
    private provider: ethers.JsonRpcProvider | null = null;
    private readonly MIN_FATHOM_PREMIUM = 1000; // 1000 FATHOM for premium
    private readonly MIN_FATHOM_ELITE = 10000; // 10000 FATHOM for elite

    constructor(rpcUrl?: string) {
        super();
        if (rpcUrl) {
            this.provider = new ethers.JsonRpcProvider(rpcUrl);
        }
        this.loadAllProfiles();
    }

    /**
     * Load all curator profiles from disk
     */
    private loadAllProfiles(): void {
        if (!fs.existsSync(CURATORS_DIR)) {
            return;
        }

        const files = fs.readdirSync(CURATORS_DIR).filter(f => f.endsWith('.json'));
        for (const file of files) {
            try {
                const filePath = path.join(CURATORS_DIR, file);
                const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
                const wallet = file.replace('.json', '');
                this.profiles.set(wallet.toLowerCase(), data);
            } catch (error: any) {
                console.error(`[CuratorService] Failed to load profile ${file}:`, error.message);
            }
        }
        console.log(`[CuratorService] Loaded ${this.profiles.size} curator profiles`);
    }

    /**
     * Save curator profile to disk
     */
    private saveProfile(profile: CuratorProfile): void {
        try {
            const filePath = path.join(CURATORS_DIR, `${profile.wallet.toLowerCase()}.json`);
            fs.writeFileSync(filePath, JSON.stringify(profile, null, 2));
        } catch (error: any) {
            console.error(`[CuratorService] Failed to save profile for ${profile.wallet}:`, error.message);
        }
    }

    /**
     * Get or create curator profile
     */
    private getOrCreateProfile(wallet: string): CuratorProfile {
        const normalizedWallet = wallet.toLowerCase();
        if (!this.profiles.has(normalizedWallet)) {
            const profile: CuratorProfile = {
                wallet: normalizedWallet,
                signalsGenerated: 0,
                signalsProfitable: 0,
                totalAlphaGenerated: 0,
                followers: 0,
                reputationScore: 50, // Start at neutral
                fathomBalance: 0,
                accessTier: 'BASIC',
                lastUpdated: new Date().toISOString()
            };
            this.profiles.set(normalizedWallet, profile);
            this.saveProfile(profile);
        }
        return this.profiles.get(normalizedWallet)!;
    }

    /**
     * Get FATHOM balance for a wallet
     */
    async getFathomBalance(wallet: string): Promise<number> {
        if (!this.provider) {
            console.warn('[CuratorService] No provider configured, cannot check FATHOM balance');
            return 0;
        }

        try {
            const tokenContract = new ethers.Contract(
                this.FATHOM_TOKEN_ADDRESS,
                this.ERC20_ABI,
                this.provider
            );
            const balance = await tokenContract.balanceOf(wallet);
            return Number(balance) / 1e18; // FATHOM has 18 decimals
        } catch (error: any) {
            console.error(`[CuratorService] Failed to get FATHOM balance for ${wallet}:`, error.message);
            return 0;
        }
    }

    /**
     * Get access tier based on FATHOM balance
     */
    async getAccessTier(wallet: string): Promise<'BASIC' | 'PREMIUM' | 'ELITE'> {
        const balance = await this.getFathomBalance(wallet);
        if (balance >= this.MIN_FATHOM_ELITE) return 'ELITE';
        if (balance >= this.MIN_FATHOM_PREMIUM) return 'PREMIUM';
        return 'BASIC';
    }

    /**
     * Update curator profile with latest FATHOM balance and access tier
     */
    async refreshCuratorProfile(wallet: string): Promise<void> {
        const profile = this.getOrCreateProfile(wallet);
        profile.fathomBalance = await this.getFathomBalance(wallet);
        profile.accessTier = await this.getAccessTier(wallet);
        profile.lastUpdated = new Date().toISOString();
        this.saveProfile(profile);
    }

    /**
     * Get curator profile
     */
    async getCuratorProfile(wallet: string): Promise<CuratorProfile | null> {
        const normalizedWallet = wallet.toLowerCase();
        if (!this.profiles.has(normalizedWallet)) {
            return null;
        }

        const profile = this.profiles.get(normalizedWallet)!;
        // Refresh FATHOM balance and access tier
        await this.refreshCuratorProfile(wallet);
        return this.profiles.get(normalizedWallet)!;
    }

    /**
     * Update curator statistics when a signal outcome is recorded
     */
    async updateCuratorStats(wallet: string, profit: number, isWin: boolean): Promise<void> {
        const profile = this.getOrCreateProfile(wallet);

        // Note: signalsGenerated is incremented when signal is created, not here
        if (isWin) {
            profile.signalsProfitable++;
        }
        profile.totalAlphaGenerated += profit;

        // Recalculate reputation
        profile.reputationScore = this.calculateReputation(profile);
        profile.lastUpdated = new Date().toISOString();

        this.saveProfile(profile);
        this.emit('curatorUpdated', profile);
    }

    /**
     * Increment signals generated count
     */
    incrementSignalsGenerated(wallet: string): void {
        const profile = this.getOrCreateProfile(wallet);
        profile.signalsGenerated++;
        profile.reputationScore = this.calculateReputation(profile);
        profile.lastUpdated = new Date().toISOString();
        this.saveProfile(profile);
    }

    /**
     * Increment follower count
     */
    incrementFollowers(wallet: string): void {
        const profile = this.getOrCreateProfile(wallet);
        profile.followers++;
        profile.reputationScore = this.calculateReputation(profile);
        profile.lastUpdated = new Date().toISOString();
        this.saveProfile(profile);
    }

    /**
     * Set curator username
     */
    setCuratorUsername(wallet: string, username: string): void {
        const profile = this.getOrCreateProfile(wallet);
        profile.username = username;
        profile.lastUpdated = new Date().toISOString();
        this.saveProfile(profile);
    }

    /**
     * Calculate reputation score based on performance
     */
    private calculateReputation(profile: CuratorProfile): number {
        let score = 50; // Start at neutral

        // Win rate contribution (0-30 points)
        if (profile.signalsGenerated > 0) {
            const winRate = profile.signalsProfitable / profile.signalsGenerated;
            score += winRate * 30; // Up to 30 points for perfect win rate
        }

        // Alpha generation contribution (0-30 points)
        // Normalize: 1000 alpha = 30 points
        const alphaScore = Math.min(30, (profile.totalAlphaGenerated / 1000) * 30);
        score += alphaScore;

        // Follower contribution (0-20 points)
        // 100 followers = 20 points
        const followerScore = Math.min(20, (profile.followers / 100) * 20);
        score += followerScore;

        // FATHOM staked bonus (0-20 points)
        // 10000 FATHOM = 20 points
        const fathomScore = Math.min(20, (profile.fathomBalance / 10000) * 20);
        score += fathomScore;

        return Math.max(0, Math.min(100, Math.round(score)));
    }

    /**
     * Get curator reputation/stats
     */
    getCuratorReputation(wallet: string): CuratorStats | null {
        const profile = this.profiles.get(wallet.toLowerCase());
        if (!profile) return null;

        return {
            signalsGenerated: profile.signalsGenerated,
            signalsProfitable: profile.signalsProfitable,
            totalAlphaGenerated: profile.totalAlphaGenerated,
            followers: profile.followers,
            winRate: profile.signalsGenerated > 0
                ? (profile.signalsProfitable / profile.signalsGenerated) * 100
                : 0,
            reputationScore: profile.reputationScore
        };
    }

    /**
     * Get top curators by reputation
     */
    getTopCurators(limit: number = 10): CuratorProfile[] {
        return Array.from(this.profiles.values())
            .sort((a, b) => b.reputationScore - a.reputationScore)
            .slice(0, limit);
    }

    /**
     * Get top curators by alpha generated
     */
    getTopCuratorsByAlpha(limit: number = 10): CuratorProfile[] {
        return Array.from(this.profiles.values())
            .sort((a, b) => b.totalAlphaGenerated - a.totalAlphaGenerated)
            .slice(0, limit);
    }

    /**
     * Get all curators
     */
    getAllCurators(): CuratorProfile[] {
        return Array.from(this.profiles.values());
    }

    /**
     * Initialize curator from tracked user
     */
    async initializeCurator(wallet: string, username?: string): Promise<CuratorProfile> {
        const profile = this.getOrCreateProfile(wallet);
        if (username) {
            profile.username = username;
        }
        await this.refreshCuratorProfile(wallet);
        return profile;
    }

    /**
     * Get curator leaderboard
     */
    getLeaderboard(limit: number = 20): CuratorProfile[] {
        return this.getTopCurators(limit);
    }

    /**
     * Recommend curators based on various criteria
     */
    recommendCurators(options: {
        minReputation?: number;
        minSignals?: number;
        minWinRate?: number;
        minFathom?: number;
        limit?: number;
    }): CuratorProfile[] {
        const {
        minReputation = 0,
        minSignals = 0,
        minWinRate = 0,
        minFathom = 0,
        limit = 10
    } = options;

    return Array.from(this.profiles.values())
        .filter(profile => {
            const winRate = profile.signalsGenerated > 0
                ? (profile.signalsProfitable / profile.signalsGenerated) * 100
                : 0;

            return profile.reputationScore >= minReputation &&
                   profile.signalsGenerated >= minSignals &&
                   winRate >= minWinRate &&
                   profile.fathomBalance >= minFathom;
            })
            .sort((a, b) => {
                // Sort by reputation score, then by alpha generated
                if (b.reputationScore !== a.reputationScore) {
                    return b.reputationScore - a.reputationScore;
                }
                return b.totalAlphaGenerated - a.totalAlphaGenerated;
            })
            .slice(0, limit);
    }
}

