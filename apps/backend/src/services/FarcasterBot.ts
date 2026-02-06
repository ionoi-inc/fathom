
import { FarcasterService } from './FarcasterService';
import { HealthService } from './HealthService';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

export class FarcasterBot {
    private farcasterService: FarcasterService;
    private isRunning: boolean = false;
    private pollInterval: NodeJS.Timeout | null = null;
    private readonly AUTO_POST_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours
    private lastAction: number = 0;
    private supabase: SupabaseClient | null = null;

    constructor() {
        this.farcasterService = new FarcasterService();

        // Initialize Supabase for persistence
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
        if (supabaseUrl && supabaseKey) {
            this.supabase = createClient(supabaseUrl, supabaseKey);
        }
    }

    /**
     * Get last post time from Supabase
     */
    private async getLastPostTime(): Promise<number | null> {
        if (!this.supabase) return null;

        try {
            const { data, error } = await this.supabase
                .from('system_state')
                .select('value')
                .eq('key', 'farcaster_last_post')
                .single();

            if (error || !data) return null;
            return parseInt(data.value) || null;
        } catch {
            return null;
        }
    }

    /**
     * Save last post time to Supabase
     */
    private async saveLastPostTime(timestamp: number): Promise<void> {
        if (!this.supabase) return;

        try {
            await this.supabase
                .from('system_state')
                .upsert({
                    key: 'farcaster_last_post',
                    value: timestamp.toString(),
                    updated_at: new Date().toISOString()
                }, { onConflict: 'key' });
        } catch (error: any) {
            console.error('[FarcasterBot] Failed to save last post time:', error.message);
        }
    }

    /**
     * Start the autonomous posting loop
     */
    async start() {
        if (this.isRunning) return;
        this.isRunning = true;
        console.log('[FarcasterBot] Starting autonomous agent loop (6 hour interval)...');
        HealthService.getInstance().reportHeartbeat('FarcasterBot');

        // Check last post time from Supabase to avoid spamming on restart
        const lastPostTime = await this.getLastPostTime();
        const now = Date.now();
        const timeSinceLastPost = lastPostTime ? now - lastPostTime : Infinity;

        if (timeSinceLastPost < this.AUTO_POST_INTERVAL_MS) {
            const nextPostIn = Math.round((this.AUTO_POST_INTERVAL_MS - timeSinceLastPost) / 1000 / 60);
            console.log(`[FarcasterBot] Last post was ${Math.round(timeSinceLastPost / 1000 / 60)} minutes ago. Next post in ${nextPostIn} minutes.`);
        } else {
            console.log('[FarcasterBot] Time for a new post...');
            await this.generateAndPostThought();
        }

        // Schedule future thoughts
        this.pollInterval = setInterval(() => {
            this.generateAndPostThought();
        }, this.AUTO_POST_INTERVAL_MS);
    }

    stop() {
        if (this.pollInterval) clearInterval(this.pollInterval);
        this.isRunning = false;
        console.log('[FarcasterBot] Stopped autonomous agent.');
    }

    /**
     * Get bot status
     */
    getStatus() {
        return {
            running: this.isRunning,
            lastAction: this.lastAction
        };
    }

    /**
     * Manually cast a message (CLI Control)
     */
    async cast(text: string): Promise<string> {
        try {
            console.log(`[FarcasterBot] Executing manual cast command: "${text}"`);
            const hash = await this.farcasterService.publishCast(text);
            console.log(`[FarcasterBot] Cast published successfully! Hash: ${hash}`);
            this.lastAction = Date.now();
            return hash;
        } catch (error: any) {
            console.error('[FarcasterBot] Failed to execute manual cast:', error.message);
            throw error;
        }
    }

    /**
     * Internal: Generate update from REAL DATA only
     * If nothing substantive happened, skip posting entirely
     */
    private async generateAndPostThought() {
        try {
            const update = await this.gatherRealUpdate();

            if (!update) {
                console.log('[FarcasterBot] Nothing substantive to report - skipping post');
                return;
            }

            console.log(`[FarcasterBot] Posting update: "${update}"`);
            const hash = await this.farcasterService.publishCast(update);
            console.log(`[FarcasterBot] Cast published: ${hash}`);
            this.lastAction = Date.now();
            await this.saveLastPostTime(this.lastAction);

        } catch (error: any) {
            console.error('[FarcasterBot] Autonomous cycle failed:', error.message);
            HealthService.getInstance().reportError('FarcasterBot', `Cycle Error: ${error.message}`);
        }
    }

    /**
     * Gather real data from the system and format into a post
     * Returns null if nothing worth posting
     */
    private async gatherRealUpdate(): Promise<string | null> {
        if (!this.supabase) return null;

        try {
            const updates: string[] = [];
            const now = new Date();
            const sixHoursAgo = new Date(now.getTime() - 6 * 60 * 60 * 1000);

            // 1. Check for recent fee burns
            const { data: burns } = await this.supabase
                .from('fee_burns')
                .select('usd_value, created_at')
                .gte('created_at', sixHoursAgo.toISOString())
                .order('created_at', { ascending: false });

            if (burns && burns.length > 0) {
                const totalBurned = burns.reduce((sum, b) => sum + (b.usd_value || 0), 0);
                if (totalBurned > 0) {
                    updates.push(`🔥 ${burns.length} burns totaling $${totalBurned.toFixed(2)} in the last 6h`);
                }
            }

            // 2. Check for recent NFT mints
            const { data: mints } = await this.supabase
                .from('nft_mints')
                .select('usd_value, created_at')
                .gte('created_at', sixHoursAgo.toISOString())
                .order('created_at', { ascending: false });

            if (mints && mints.length > 0) {
                const totalMintValue = mints.reduce((sum, m) => sum + (m.usd_value || 0), 0);
                if (totalMintValue > 0) {
                    updates.push(`🎨 ${mints.length} NFT mints ($${totalMintValue.toFixed(2)})`);
                }
            }

            // 3. Check for recent copy trades
            const { data: trades } = await this.supabase
                .from('copy_trades')
                .select('action, token_symbol, amount_usd, created_at')
                .gte('created_at', sixHoursAgo.toISOString())
                .order('created_at', { ascending: false })
                .limit(5);

            if (trades && trades.length > 0) {
                const totalTradeVolume = trades.reduce((sum, t) => sum + (t.amount_usd || 0), 0);
                if (totalTradeVolume > 100) { // Only mention if > $100
                    updates.push(`📊 ${trades.length} copy trades ($${totalTradeVolume.toFixed(0)} volume)`);
                }
            }

            // 4. Check total fees earned (from FeeTracker if available)
            const { data: feeData } = await this.supabase
                .from('fee_burns')
                .select('usd_value')
                .limit(1000);

            if (feeData && feeData.length > 0) {
                const totalFees = feeData.reduce((sum, f) => sum + (f.usd_value || 0), 0);
                if (totalFees > 1000 && updates.length > 0) {
                    updates.push(`💰 Total fees: $${totalFees.toFixed(0)}`);
                }
            }

            // If we have nothing to report, return null
            if (updates.length === 0) {
                return null;
            }

            // Format the update
            const header = '🌊 Fathom Status';
            const body = updates.join('\n');
            const post = `${header}\n\n${body}`;

            // Ensure it fits in 320 chars
            if (post.length > 320) {
                return `${header}\n\n${updates.slice(0, 2).join('\n')}`;
            }

            return post;

        } catch (error: any) {
            console.error('[FarcasterBot] Error gathering data:', error.message);
            return null;
        }
    }
}
