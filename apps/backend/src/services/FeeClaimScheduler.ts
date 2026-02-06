import { FeeClaimBurner, BurnRecord } from './FeeClaimBurner';
import { FarcasterBot } from './FarcasterBot';
import { TelegramBot } from './TelegramBot';
import { DiscordBot } from './DiscordBot';
import { FeeTracker } from './FeeTracker';
import { McapThresholdService } from './McapThresholdService';
import { ethers } from 'ethers';

/**
 * FeeClaimScheduler - Automated fee claim, burn, and staking distribution scheduler
 *
 * Runs every 15 minutes:
 * 1. Claims LP fees from Uniswap
 * 2. Checks MCAP thresholds
 * 3. If thresholds met: Swaps and distributes (33% burn, 33% staking, 33% treasury)
 * 4. Announces distribution on all social channels
 */
export class FeeClaimScheduler {
    private burner: FeeClaimBurner;
    private farcasterBot?: FarcasterBot;
    private telegramBot?: TelegramBot;
    private discordBot?: DiscordBot;
    private intervalId: NodeJS.Timeout | null = null;
    private isRunning: boolean = false;
    private lastExecutionTime: number | null = null;
    private nextRunTime: number | null = null;

    // Run every 15 minutes (in milliseconds)
    private readonly INTERVAL_MS = 15 * 60 * 1000;

    // Channel IDs for announcements
    private telegramChatId?: number;
    private discordAnnouncementChannel?: string;

    constructor(
        burnPercentage: number = parseInt(process.env.FEE_CLAIM_BURN_PERCENTAGE || '33', 10),
        farcasterBot?: FarcasterBot,
        telegramBot?: TelegramBot,
        discordBot?: DiscordBot,
        telegramChatId?: number,
        discordAnnouncementChannel?: string,
        feeTracker?: FeeTracker,
        mcapThresholdService?: McapThresholdService,
        stakingContractAddress?: string
    ) {
        this.burner = new FeeClaimBurner(
            burnPercentage,
            undefined,
            feeTracker,
            mcapThresholdService,
            stakingContractAddress
        );
        this.farcasterBot = farcasterBot;
        this.telegramBot = telegramBot;
        this.discordBot = discordBot;
        this.telegramChatId = telegramChatId;
        this.discordAnnouncementChannel = discordAnnouncementChannel;

        console.log('[FeeClaimScheduler] Initialized');
        console.log(`  Interval: Every ${this.INTERVAL_MS / 1000 / 60 / 60} hours`);
        console.log(`  Burn Percentage: ${burnPercentage}%`);
        if (mcapThresholdService) {
            console.log(`  MCAP threshold checking: Enabled`);
        }
        if (stakingContractAddress) {
            console.log(`  Staking distribution: Enabled`);
        }
    }

    /**
     * Start the scheduler
     * Checks Supabase for last execution time to calculate next run time
     */
    public async start(): Promise<void> {
        if (this.isRunning) {
            console.log('[FeeClaimScheduler] Already running');
            return;
        }

        console.log('[FeeClaimScheduler] Starting scheduler...');
        this.isRunning = true;

        // Check last execution time from Supabase (most recent record, whether burn happened or not)
        const lastExecutionTime = await this.getLastExecutionTime();

        const now = Date.now();
        let timeUntilNextRun: number;

        if (lastExecutionTime) {
            // Calculate time since last execution
            const timeSinceLastExecution = now - lastExecutionTime;
            this.lastExecutionTime = lastExecutionTime;

            if (timeSinceLastExecution >= this.INTERVAL_MS) {
                // It's been at least 15 minutes, run immediately (or very soon)
                timeUntilNextRun = 0;
                this.nextRunTime = now;
            } else {
                // Schedule for when 15 minutes have passed since last execution
                timeUntilNextRun = this.INTERVAL_MS - timeSinceLastExecution;
                this.nextRunTime = lastExecutionTime + this.INTERVAL_MS;
            }
        } else {
            // No previous execution found, run in 15 minutes
            timeUntilNextRun = this.INTERVAL_MS;
            this.nextRunTime = now + this.INTERVAL_MS;
        }

        // Schedule recurring executions every 15 minutes
        this.intervalId = setInterval(() => {
            this.executeBurnCycle().catch(error => {
                console.error('[FeeClaimScheduler] Scheduled burn cycle failed:', error.message);
            });
        }, this.INTERVAL_MS);

        if (timeUntilNextRun > 0) {
            const delayMinutes = Math.round(timeUntilNextRun / 1000 / 60);
            console.log(`[FeeClaimScheduler] Next check scheduled in ${delayMinutes} minutes (${new Date(this.nextRunTime!).toISOString()})`);
            setTimeout(() => {
                this.executeBurnCycle().catch(error => {
                    console.error('[FeeClaimScheduler] Scheduled burn cycle failed:', error.message);
                });
            }, timeUntilNextRun);
        } else {
            // Run immediately
            console.log(`[FeeClaimScheduler] Running immediately (last execution was ${lastExecutionTime ? Math.round((now - lastExecutionTime) / 1000 / 60) : 'never'} minutes ago)`);
            // Run in next tick to avoid blocking startup
            setImmediate(() => {
                this.executeBurnCycle().catch(error => {
                    console.error('[FeeClaimScheduler] Scheduled burn cycle failed:', error.message);
                });
            });
        }

        console.log('[FeeClaimScheduler] Scheduler started successfully');
    }

    /**
     * Get last execution time from Supabase
     * Returns timestamp in milliseconds, or null if no executions found
     * Uses the most recent record from fee_burns (which is saved on every execution, burn or not)
     */
    private async getLastExecutionTime(): Promise<number | null> {
        try {
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

            if (!supabaseUrl || !supabaseKey) {
                console.log('[FeeClaimScheduler] Supabase not configured, cannot check last execution time');
                return null;
            }

            const { createClient } = await import('@supabase/supabase-js');
            const supabase = createClient(supabaseUrl, supabaseKey);

            const { data, error } = await supabase
                .from('fee_burns')
                .select('timestamp')
                .order('timestamp', { ascending: false })
                .limit(1)
                .maybeSingle();

            if (error || !data) {
                // No executions found yet, that's okay
                if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
                    console.warn('[FeeClaimScheduler] Error getting last execution time:', error.message);
                }
                return null;
            }

            const timestamp = new Date(data.timestamp).getTime();
            const hoursAgo = (Date.now() - timestamp) / (1000 * 60 * 60);
            console.log(`[FeeClaimScheduler] Found last execution: ${new Date(timestamp).toISOString()} (${hoursAgo.toFixed(2)} hours ago)`);
            return timestamp;
        } catch (error: any) {
            console.error('[FeeClaimScheduler] Error getting last execution time:', error.message);
            return null;
        }
    }

    /**
     * Stop the scheduler
     */
    public stop(): void {
        if (!this.isRunning) {
            console.log('[FeeClaimScheduler] Not running');
            return;
        }

        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }

        this.isRunning = false;
        console.log('[FeeClaimScheduler] Scheduler stopped');
    }

    /**
     * Save execution time to database (even when no fees to track scheduler runs)
     */
    private async saveExecutionTimeToDatabase(timestamp: number): Promise<void> {
        try {
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;

            if (!supabaseUrl || !supabaseKey) {
                return; // Supabase not configured, skip silently
            }

            const { createClient } = await import('@supabase/supabase-js');
            const supabase = createClient(supabaseUrl, supabaseKey);

            // Save a minimal record with zero values to track execution time
            const { error } = await supabase.from('fee_burns').insert({
                timestamp: new Date(timestamp).toISOString(),
                weth_claimed: '0',
                weth_for_burn: '0',
                fathom_burned: '0',
                usd_value: 0,
                claim_tx_hash: '0x0000000000000000000000000000000000000000000000000000000000000000',
                swap_tx_hash: '0x0000000000000000000000000000000000000000000000000000000000000000',
                burn_tx_hash: '0x0000000000000000000000000000000000000000000000000000000000000000'
            });

            if (error) {
                console.warn('[FeeClaimScheduler] Failed to save execution time to database:', error.message);
            }
        } catch (error: any) {
            console.warn('[FeeClaimScheduler] Error saving execution time to database:', error.message);
        }
    }

    /**
     * Update next run time based on last execution time
     */
    private async updateNextRunTime(): Promise<void> {
        const lastExecution = await this.getLastExecutionTime();
        this.lastExecutionTime = lastExecution;

        const now = Date.now();

        if (lastExecution) {
            // Calculate when the next run should be (15 minutes after last execution)
            this.nextRunTime = lastExecution + this.INTERVAL_MS;

            // If that time has already passed, it means we're overdue
            if (this.nextRunTime <= now) {
                // Last execution was more than 15 minutes ago, next run should be now
                this.nextRunTime = now;
            }
        } else {
            // No previous execution, next run is 15 minutes from now
            this.nextRunTime = now + this.INTERVAL_MS;
        }
    }

    /**
     * Execute a single burn cycle
     */
    private async executeBurnCycle(): Promise<void> {
        console.log('[FeeClaimScheduler] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('[FeeClaimScheduler] Starting burn cycle...');
        console.log(`[FeeClaimScheduler] Time: ${new Date().toISOString()}`);

        try {
            // Check if there are any pending fees first
            const pendingFees = await this.burner.checkPendingFees();
            const wethFees = BigInt(pendingFees.token1Fees);

            if (wethFees === BigInt(0)) {
                console.log('[FeeClaimScheduler] No pending fees to claim. Skipping cycle.');
                // Still update execution time even if no fees - save to database for timer tracking
                const executionTime = Date.now();
                this.lastExecutionTime = executionTime;
                this.nextRunTime = executionTime + this.INTERVAL_MS;
                await this.saveExecutionTimeToDatabase(executionTime);
                return;
            }

            console.log(`[FeeClaimScheduler] Pending WETH fees: ${ethers.formatEther(wethFees)}`);

            // Execute distribution (burn + staking)
            const burnRecord = await this.burner.claimAndDistribute();

            // Update last execution time after successful execution
            this.lastExecutionTime = burnRecord.timestamp;
            this.nextRunTime = burnRecord.timestamp + this.INTERVAL_MS;

            // Announce on all channels
            await this.announceBurn(burnRecord);

            console.log('[FeeClaimScheduler] Burn cycle completed successfully!');
        } catch (error: any) {
            console.error('[FeeClaimScheduler] Burn cycle failed:', error.message);

            // Announce failure
            await this.announceFailure(error);

            // Still update execution time on failure (try again in 15 minutes)
            this.lastExecutionTime = Date.now();
            this.nextRunTime = Date.now() + this.INTERVAL_MS;
        }

        console.log('[FeeClaimScheduler] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    }

    /**
     * Announce successful distribution on all social channels
     */
    private async announceBurn(record: BurnRecord): Promise<void> {
            const wethClaimed = ethers.formatEther(record.wethClaimed);
            const wethForBurn = ethers.formatEther(record.wethForBurn);
            const wethForStaking = ethers.formatEther(record.wethForStaking);
            const wethForStakingAmount = ethers.formatEther(record.wethForStakingAmount);
            const fathomBurned = ethers.formatEther(record.fathomBurned);

        // Fetch ETH price for USD conversion
        let ethPrice: number | null = null;
        try {
            const priceResponse = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd');
            const priceData = await priceResponse.json();
            ethPrice = priceData?.ethereum?.usd || null;
        } catch (e) {
            console.error('[FeeClaimScheduler] Failed to fetch ETH price:', e);
        }

        // Get total burns from burner
        let totalBurns = 'N/A';
        try {
            const stats = this.burner.getStats();
            totalBurns = stats.totalBurns?.toString() || 'N/A';
        } catch (e) {
            console.error('[FeeClaimScheduler] Failed to get burn stats:', e);
        }

        // Create announcement message
        let message: string;

        if (record.mcapThresholdMet) {
            const burnUsd = ethPrice ? `$${(parseFloat(wethForBurn) * ethPrice).toFixed(2)}` : 'N/A';
            const stakingUsd = ethPrice ? `$${(parseFloat(wethForStaking) * ethPrice).toFixed(2)}` : 'N/A';

            message = `🔥 **FATHOM DISTRIBUTION EVENT** 🔥

Claimed: ${parseFloat(wethClaimed).toFixed(6)} WETH

📊 Distribution:
• Burn: ${parseFloat(fathomBurned).toFixed(2)} FATHOM (${burnUsd})
• Staking: ${parseFloat(wethForStakingAmount).toFixed(6)} WETH (${stakingUsd})
• Treasury: ${parseFloat(ethers.formatEther(record.wethForTreasury)).toFixed(6)} WETH

MCAP: $${record.mcapAtTime.toLocaleString()}
Total Burns: ${totalBurns}

${record.burnTxHash ? `Burn TX: https://basescan.org/tx/${record.burnTxHash}` : ''}
${record.stakingTxHash ? `Staking TX: https://basescan.org/tx/${record.stakingTxHash}` : ''}

#Fathom #Burn #Staking #DeFi`;
        } else {
            message = `💰 **FEE CLAIM COMPLETE** 💰

Claimed: ${parseFloat(wethClaimed).toFixed(6)} WETH
Status: Held in treasury (MCAP threshold not met)

MCAP: $${record.mcapAtTime.toLocaleString()}
Required: $25,000+

TX: https://basescan.org/tx/${record.claimTxHash}

#Fathom #Treasury`;
        }

        console.log('[FeeClaimScheduler] Announcing burn...');

        // Announce on Farcaster
        if (this.farcasterBot) {
            try {
                await this.farcasterBot.cast(message);
                console.log('[FeeClaimScheduler] ✅ Announced on Farcaster');
            } catch (error: any) {
                console.error('[FeeClaimScheduler] Failed to announce on Farcaster:', error.message);
            }
        }

        // Announce on Telegram
        if (this.telegramBot) {
            try {
                let chatId = this.telegramChatId;

                // Dynamic Lookup if no static ID
                if (!chatId) {
                    const service = this.telegramBot.getService() as any;
                    if (service.lastActiveChatId) {
                        chatId = service.lastActiveChatId;
                        console.log(`[FeeClaimScheduler] Using dynamic Telegram Chat ID: ${chatId}`);
                    }
                }

                if (chatId) {
                    await this.telegramBot.sendMessage(chatId, message);
                    console.log('[FeeClaimScheduler] ✅ Announced on Telegram');
                } else {
                    console.log('[FeeClaimScheduler] Skipped Telegram: No Chat ID found');
                }
            } catch (error: any) {
                console.error('[FeeClaimScheduler] Failed to announce on Telegram:', error.message);
            }
        }

        // Announce on Discord
        if (this.discordBot) {
            try {
                let channelId = this.discordAnnouncementChannel;
                const discordService = this.discordBot.getService() as any;

                // Dynamic Lookup if no static ID
                if (!channelId && discordService.client) {
                    const channels = discordService.client.channels.cache;
                    const targetChannel = channels.find((c: any) =>
                        c.isTextBased() &&
                        (c.name.includes('announcements') || c.name.includes('general'))
                    );
                    if (targetChannel) {
                        channelId = targetChannel.id;
                        console.log(`[FeeClaimScheduler] Found Discord channel dynamically: #${targetChannel.name}`);
                    }
                }

                if (channelId) {
                    await discordService.sendMessage(channelId, message);
                    console.log('[FeeClaimScheduler] ✅ Announced on Discord');
                } else {
                    console.log('[FeeClaimScheduler] Skipped Discord: No channel found');
                }
            } catch (error: any) {
                console.error('[FeeClaimScheduler] Failed to announce on Discord:', error.message);
            }
        }
    }

    /**
     * Announce failure on all social channels
     */
    private async announceFailure(error: Error): Promise<void> {
        const message = `⚠️ Fee Claim Cycle Failed

Error: ${error.message}

The team has been notified and will investigate.

#Fathom #Status`;

        console.log('[FeeClaimScheduler] Announcing failure...');

        // Only announce on Farcaster for now (don't spam all channels with errors)
        if (this.farcasterBot) {
            try {
                await this.farcasterBot.cast(message);
                console.log('[FeeClaimScheduler] ✅ Failure announced on Farcaster');
            } catch (err: any) {
                console.error('[FeeClaimScheduler] Failed to announce failure:', err.message);
            }
        }
    }

    /**
     * Manually trigger a burn cycle
     */
    public async triggerManualBurn(): Promise<BurnRecord> {
        console.log('[FeeClaimScheduler] Manual burn triggered');

        const burnRecord = await this.burner.claimAndBurn();
        await this.announceBurn(burnRecord);

        return burnRecord;
    }

    /**
     * Check pending fees (delegates to burner)
     */
    public async checkPendingFees() {
        if (!this.burner) return null;
        return this.burner.checkPendingFees();
    }

    /**
     * Get scheduler status
     */
    public getStatus(): {
        isRunning: boolean;
        intervalHours: number;
        stats: any;
        lastExecutionTime: number | null;
        nextRunTime: number | null;
    } {
        return {
            isRunning: this.isRunning,
            intervalHours: this.INTERVAL_MS / 1000 / 60 / 60,
            stats: this.burner.getStats(),
            lastExecutionTime: this.lastExecutionTime,
            nextRunTime: this.nextRunTime
        };
    }

    /**
     * Refresh next run time (call periodically or on status check)
     */
    public async refreshNextRunTime(): Promise<void> {
        if (this.isRunning) {
            await this.updateNextRunTime();
        }
    }
}
