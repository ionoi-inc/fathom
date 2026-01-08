import { FeeClaimBurner, BurnRecord } from './FeeClaimBurner';
import { FarcasterBot } from './FarcasterBot';
import { TelegramBot } from './TelegramBot';
import { DiscordBot } from './DiscordBot';
import { ethers } from 'ethers';

/**
 * FeeClaimScheduler - Automated fee claim and burn scheduler
 *
 * Runs every 4 hours:
 * 1. Claims LP fees from Uniswap
 * 2. Swaps 33% to FATHOM and burns
 * 3. Announces burn on all social channels
 */
export class FeeClaimScheduler {
    private burner: FeeClaimBurner;
    private farcasterBot?: FarcasterBot;
    private telegramBot?: TelegramBot;
    private discordBot?: DiscordBot;
    private intervalId: NodeJS.Timeout | null = null;
    private isRunning: boolean = false;

    // Run every 4 hours (in milliseconds)
    private readonly INTERVAL_MS = 4 * 60 * 60 * 1000;

    // Channel IDs for announcements
    private telegramChatId?: number;
    private discordAnnouncementChannel?: string;

    constructor(
        positionTokenId: number,
        burnPercentage: number = 33,
        farcasterBot?: FarcasterBot,
        telegramBot?: TelegramBot,
        discordBot?: DiscordBot,
        telegramChatId?: number,
        discordAnnouncementChannel?: string
    ) {
        this.burner = new FeeClaimBurner(positionTokenId, burnPercentage);
        this.farcasterBot = farcasterBot;
        this.telegramBot = telegramBot;
        this.discordBot = discordBot;
        this.telegramChatId = telegramChatId;
        this.discordAnnouncementChannel = discordAnnouncementChannel;

        console.log('[FeeClaimScheduler] Initialized');
        console.log(`  Interval: Every ${this.INTERVAL_MS / 1000 / 60 / 60} hours`);
        console.log(`  Burn Percentage: ${burnPercentage}%`);
    }

    /**
     * Start the scheduler
     */
    public start(): void {
        if (this.isRunning) {
            console.log('[FeeClaimScheduler] Already running');
            return;
        }

        console.log('[FeeClaimScheduler] Starting scheduler...');
        this.isRunning = true;

        // Run immediately on start
        this.executeBurnCycle().catch(error => {
            console.error('[FeeClaimScheduler] Initial burn cycle failed:', error.message);
        });

        // Schedule future executions
        this.intervalId = setInterval(() => {
            this.executeBurnCycle().catch(error => {
                console.error('[FeeClaimScheduler] Scheduled burn cycle failed:', error.message);
            });
        }, this.INTERVAL_MS);

        console.log('[FeeClaimScheduler] Scheduler started successfully');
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
                return;
            }

            console.log(`[FeeClaimScheduler] Pending WETH fees: ${ethers.formatEther(wethFees)}`);

            // Execute burn
            const burnRecord = await this.burner.claimAndBurn();

            // Announce on all channels
            await this.announceBurn(burnRecord);

            console.log('[FeeClaimScheduler] Burn cycle completed successfully!');
        } catch (error: any) {
            console.error('[FeeClaimScheduler] Burn cycle failed:', error.message);

            // Announce failure
            await this.announceFailure(error);
        }

        console.log('[FeeClaimScheduler] ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    }

    /**
     * Announce successful burn on all social channels
     */
    private async announceBurn(record: BurnRecord): Promise<void> {
        const wethClaimed = ethers.formatEther(record.wethClaimed);
        const fathomBurned = ethers.formatEther(record.fathomBurned);

        // Format numbers for display
        const wethDisplay = parseFloat(wethClaimed).toFixed(6);
        const fathomDisplay = parseFloat(fathomBurned).toFixed(2);

        // Create announcement message
        const message = `🔥 BURN COMPLETE 🔥

Claimed ${wethDisplay} WETH from LP fees
Burned ${fathomDisplay} FATHOM (33%)

Burn tx: https://basescan.org/tx/${record.burnTxHash}

#Fathom #Burn #DeFi`;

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
        if (this.telegramBot && this.telegramChatId) {
            try {
                await this.telegramBot.sendMessage(this.telegramChatId, message);
                console.log('[FeeClaimScheduler] ✅ Announced on Telegram');
            } catch (error: any) {
                console.error('[FeeClaimScheduler] Failed to announce on Telegram:', error.message);
            }
        }

        // Announce on Discord
        if (this.discordBot && this.discordAnnouncementChannel) {
            try {
                const discordService = this.discordBot.getService();
                await discordService.sendMessage(this.discordAnnouncementChannel, message);
                console.log('[FeeClaimScheduler] ✅ Announced on Discord');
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
     * Get scheduler status
     */
    public getStatus(): {
        isRunning: boolean;
        intervalHours: number;
        stats: any;
    } {
        return {
            isRunning: this.isRunning,
            intervalHours: this.INTERVAL_MS / 1000 / 60 / 60,
            stats: this.burner.getStats()
        };
    }
}
