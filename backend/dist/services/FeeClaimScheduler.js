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
exports.FeeClaimScheduler = void 0;
const FeeClaimBurner_1 = require("./FeeClaimBurner");
const ethers_1 = require("ethers");
/**
 * FeeClaimScheduler - Automated fee claim, burn, and staking distribution scheduler
 *
 * Runs every 15 minutes:
 * 1. Claims LP fees from Uniswap
 * 2. Checks MCAP thresholds
 * 3. If thresholds met: Swaps and distributes (33% burn, 33% staking, 33% treasury)
 * 4. Announces distribution on all social channels
 */
class FeeClaimScheduler {
    burner;
    farcasterBot;
    telegramBot;
    discordBot;
    intervalId = null;
    isRunning = false;
    lastExecutionTime = null;
    nextRunTime = null;
    // Run every 15 minutes (in milliseconds)
    INTERVAL_MS = 15 * 60 * 1000;
    // Channel IDs for announcements
    telegramChatId;
    discordAnnouncementChannel;
    constructor(burnPercentage = parseInt(process.env.FEE_CLAIM_BURN_PERCENTAGE || '33', 10), farcasterBot, telegramBot, discordBot, telegramChatId, discordAnnouncementChannel, feeTracker, mcapThresholdService, stakingContractAddress) {
        this.burner = new FeeClaimBurner_1.FeeClaimBurner(burnPercentage, undefined, feeTracker, mcapThresholdService, stakingContractAddress);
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
    async start() {
        if (this.isRunning) {
            console.log('[FeeClaimScheduler] Already running');
            return;
        }
        console.log('[FeeClaimScheduler] Starting scheduler...');
        this.isRunning = true;
        // Check last execution time from Supabase (most recent record, whether burn happened or not)
        const lastExecutionTime = await this.getLastExecutionTime();
        const now = Date.now();
        let timeUntilNextRun;
        if (lastExecutionTime) {
            // Calculate time since last execution
            const timeSinceLastExecution = now - lastExecutionTime;
            this.lastExecutionTime = lastExecutionTime;
            if (timeSinceLastExecution >= this.INTERVAL_MS) {
                // It's been at least 15 minutes, run immediately (or very soon)
                timeUntilNextRun = 0;
                this.nextRunTime = now;
            }
            else {
                // Schedule for when 15 minutes have passed since last execution
                timeUntilNextRun = this.INTERVAL_MS - timeSinceLastExecution;
                this.nextRunTime = lastExecutionTime + this.INTERVAL_MS;
            }
        }
        else {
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
            console.log(`[FeeClaimScheduler] Next check scheduled in ${delayMinutes} minutes (${new Date(this.nextRunTime).toISOString()})`);
            setTimeout(() => {
                this.executeBurnCycle().catch(error => {
                    console.error('[FeeClaimScheduler] Scheduled burn cycle failed:', error.message);
                });
            }, timeUntilNextRun);
        }
        else {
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
    async getLastExecutionTime() {
        try {
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
            if (!supabaseUrl || !supabaseKey) {
                console.log('[FeeClaimScheduler] Supabase not configured, cannot check last execution time');
                return null;
            }
            const { createClient } = await Promise.resolve().then(() => __importStar(require('@supabase/supabase-js')));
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
        }
        catch (error) {
            console.error('[FeeClaimScheduler] Error getting last execution time:', error.message);
            return null;
        }
    }
    /**
     * Stop the scheduler
     */
    stop() {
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
    async saveExecutionTimeToDatabase(timestamp) {
        try {
            const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
            const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
            if (!supabaseUrl || !supabaseKey) {
                return; // Supabase not configured, skip silently
            }
            const { createClient } = await Promise.resolve().then(() => __importStar(require('@supabase/supabase-js')));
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
        }
        catch (error) {
            console.warn('[FeeClaimScheduler] Error saving execution time to database:', error.message);
        }
    }
    /**
     * Update next run time based on last execution time
     */
    async updateNextRunTime() {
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
        }
        else {
            // No previous execution, next run is 15 minutes from now
            this.nextRunTime = now + this.INTERVAL_MS;
        }
    }
    /**
     * Execute a single burn cycle
     */
    async executeBurnCycle() {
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
            console.log(`[FeeClaimScheduler] Pending WETH fees: ${ethers_1.ethers.formatEther(wethFees)}`);
            // Execute distribution (burn + staking)
            const burnRecord = await this.burner.claimAndDistribute();
            // Update last execution time after successful execution
            this.lastExecutionTime = burnRecord.timestamp;
            this.nextRunTime = burnRecord.timestamp + this.INTERVAL_MS;
            // Announce on all channels
            await this.announceBurn(burnRecord);
            console.log('[FeeClaimScheduler] Burn cycle completed successfully!');
        }
        catch (error) {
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
    async announceBurn(record) {
        const wethClaimed = ethers_1.ethers.formatEther(record.wethClaimed);
        const wethForBurn = ethers_1.ethers.formatEther(record.wethForBurn);
        const wethForStaking = ethers_1.ethers.formatEther(record.wethForStaking);
        const wethForStakingAmount = ethers_1.ethers.formatEther(record.wethForStakingAmount);
        const fathomBurned = ethers_1.ethers.formatEther(record.fathomBurned);
        // Fetch ETH price for USD conversion
        let ethPrice = null;
        try {
            const priceResponse = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd');
            const priceData = await priceResponse.json();
            ethPrice = priceData?.ethereum?.usd || null;
        }
        catch (e) {
            console.error('[FeeClaimScheduler] Failed to fetch ETH price:', e);
        }
        // Get total burns from burner
        let totalBurns = 'N/A';
        try {
            const stats = this.burner.getStats();
            totalBurns = stats.totalBurns?.toString() || 'N/A';
        }
        catch (e) {
            console.error('[FeeClaimScheduler] Failed to get burn stats:', e);
        }
        // Create announcement message
        let message;
        if (record.mcapThresholdMet) {
            const burnUsd = ethPrice ? `$${(parseFloat(wethForBurn) * ethPrice).toFixed(2)}` : 'N/A';
            const stakingUsd = ethPrice ? `$${(parseFloat(wethForStaking) * ethPrice).toFixed(2)}` : 'N/A';
            message = `🔥 **FATHOM DISTRIBUTION EVENT** 🔥

Claimed: ${parseFloat(wethClaimed).toFixed(6)} WETH

📊 Distribution:
• Burn: ${parseFloat(fathomBurned).toFixed(2)} FATHOM (${burnUsd})
• Staking: ${parseFloat(wethForStakingAmount).toFixed(6)} WETH (${stakingUsd})
• Treasury: ${parseFloat(ethers_1.ethers.formatEther(record.wethForTreasury)).toFixed(6)} WETH

MCAP: $${record.mcapAtTime.toLocaleString()}
Total Burns: ${totalBurns}

${record.burnTxHash ? `Burn TX: https://basescan.org/tx/${record.burnTxHash}` : ''}
${record.stakingTxHash ? `Staking TX: https://basescan.org/tx/${record.stakingTxHash}` : ''}

#Fathom #Burn #Staking #DeFi`;
        }
        else {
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
            }
            catch (error) {
                console.error('[FeeClaimScheduler] Failed to announce on Farcaster:', error.message);
            }
        }
        // Announce on Telegram
        if (this.telegramBot) {
            try {
                let chatId = this.telegramChatId;
                // Dynamic Lookup if no static ID
                if (!chatId) {
                    const service = this.telegramBot.getService();
                    if (service.lastActiveChatId) {
                        chatId = service.lastActiveChatId;
                        console.log(`[FeeClaimScheduler] Using dynamic Telegram Chat ID: ${chatId}`);
                    }
                }
                if (chatId) {
                    await this.telegramBot.sendMessage(chatId, message);
                    console.log('[FeeClaimScheduler] ✅ Announced on Telegram');
                }
                else {
                    console.log('[FeeClaimScheduler] Skipped Telegram: No Chat ID found');
                }
            }
            catch (error) {
                console.error('[FeeClaimScheduler] Failed to announce on Telegram:', error.message);
            }
        }
        // Announce on Discord
        if (this.discordBot) {
            try {
                let channelId = this.discordAnnouncementChannel;
                const discordService = this.discordBot.getService();
                // Dynamic Lookup if no static ID
                if (!channelId && discordService.client) {
                    const channels = discordService.client.channels.cache;
                    const targetChannel = channels.find((c) => c.isTextBased() &&
                        (c.name.includes('announcements') || c.name.includes('general')));
                    if (targetChannel) {
                        channelId = targetChannel.id;
                        console.log(`[FeeClaimScheduler] Found Discord channel dynamically: #${targetChannel.name}`);
                    }
                }
                if (channelId) {
                    await discordService.sendMessage(channelId, message);
                    console.log('[FeeClaimScheduler] ✅ Announced on Discord');
                }
                else {
                    console.log('[FeeClaimScheduler] Skipped Discord: No channel found');
                }
            }
            catch (error) {
                console.error('[FeeClaimScheduler] Failed to announce on Discord:', error.message);
            }
        }
    }
    /**
     * Announce failure on all social channels
     */
    async announceFailure(error) {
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
            }
            catch (err) {
                console.error('[FeeClaimScheduler] Failed to announce failure:', err.message);
            }
        }
    }
    /**
     * Manually trigger a burn cycle
     */
    async triggerManualBurn() {
        console.log('[FeeClaimScheduler] Manual burn triggered');
        const burnRecord = await this.burner.claimAndBurn();
        await this.announceBurn(burnRecord);
        return burnRecord;
    }
    /**
     * Check pending fees (delegates to burner)
     */
    async checkPendingFees() {
        if (!this.burner)
            return null;
        return this.burner.checkPendingFees();
    }
    /**
     * Get scheduler status
     */
    getStatus() {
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
    async refreshNextRunTime() {
        if (this.isRunning) {
            await this.updateNextRunTime();
        }
    }
}
exports.FeeClaimScheduler = FeeClaimScheduler;
