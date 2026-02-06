import { ethers } from 'ethers';
import { TelegramBot } from './TelegramBot';
import { getParimutuelService } from './ParimutuelService';
import { BASE_RPC_URL, PARIMUTUEL_CONTRACT_ADDRESS } from './constants';

/**
 * MarketEventListener
 * Monitors the ParimutuelMarket contract for events and broadcasts to Telegram.
 * 
 * Events monitored:
 * - MarketCreated: Announce new markets
 * - MarketResolved: Announce winners
 * - MarketCancelled: Notify of cancellations
 * - BetPlaced: Track significant bets (optional)
 */

interface MarketEvent {
    type: 'created' | 'resolved' | 'cancelled' | 'bet';
    marketId: number;
    timestamp: Date;
    details: any;
}

export class MarketEventListener {
    private provider: ethers.JsonRpcProvider;
    private contract: ethers.Contract;
    private telegramBot: TelegramBot | null = null;
    private telegramChatIds: number[] = [];
    private isListening: boolean = false;
    private pollingInterval: NodeJS.Timeout | null = null;
    private lastProcessedBlock: number = 0;
    private readonly POLLING_INTERVAL_MS = 15000; // 15 seconds
    private readonly SIGNIFICANT_BET_THRESHOLD = BigInt(100_000) * BigInt(10 ** 18); // 100K FTHM

    // Contract ABI for events
    private readonly CONTRACT_ABI = [
        'event MarketCreated(uint256 indexed marketId, string question, uint256 endTime, address indexed creator)',
        'event MarketResolved(uint256 indexed marketId, bool outcome, uint256 yesPool, uint256 noPool)',
        'event MarketCancelled(uint256 indexed marketId)',
        'event BetPlaced(uint256 indexed marketId, address indexed bettor, bool isYes, uint256 amount, uint256 newYesPool, uint256 newNoPool)',
        'event WinningsClaimed(uint256 indexed marketId, address indexed winner, uint256 amount)'
    ];

    constructor(telegramBot?: TelegramBot, chatIds?: number[]) {
        this.telegramBot = telegramBot || null;
        this.telegramChatIds = chatIds || [];

        const contractAddress = PARIMUTUEL_CONTRACT_ADDRESS || process.env.PARIMUTUEL_CONTRACT_ADDRESS;
        if (!contractAddress) {
            console.warn('[MarketEventListener] No contract address configured');
        }

        this.provider = new ethers.JsonRpcProvider(BASE_RPC_URL);
        this.contract = new ethers.Contract(
            contractAddress || ethers.ZeroAddress,
            this.CONTRACT_ABI,
            this.provider
        );

        console.log(`[MarketEventListener] Initialized for contract: ${contractAddress || 'NOT SET'}`);
    }

    /**
     * Set Telegram bot and chat IDs for broadcasting
     */
    public setTelegram(bot: TelegramBot, chatIds: number[]): void {
        this.telegramBot = bot;
        this.telegramChatIds = chatIds;
    }

    /**
     * Add a chat ID to broadcast to
     */
    public addChatId(chatId: number): void {
        if (!this.telegramChatIds.includes(chatId)) {
            this.telegramChatIds.push(chatId);
            console.log(`[MarketEventListener] Added chat ID: ${chatId}`);
        }
    }

    /**
     * Start listening for market events
     */
    public async start(): Promise<void> {
        if (this.isListening) {
            console.log('[MarketEventListener] Already listening');
            return;
        }

        if (!PARIMUTUEL_CONTRACT_ADDRESS && !process.env.PARIMUTUEL_CONTRACT_ADDRESS) {
            console.warn('[MarketEventListener] Cannot start - no contract address');
            return;
        }

        try {
            const currentBlock = await this.provider.getBlockNumber();
            this.lastProcessedBlock = currentBlock;
            this.isListening = true;

            console.log(`[MarketEventListener] Started at block ${currentBlock}`);
            this.pollForEvents();
        } catch (error: any) {
            console.error('[MarketEventListener] Failed to start:', error.message);
            throw error;
        }
    }

    /**
     * Poll for new events
     */
    private async pollForEvents(): Promise<void> {
        if (!this.isListening) return;

        try {
            const currentBlock = await this.provider.getBlockNumber();

            if (currentBlock > this.lastProcessedBlock) {
                // Query for MarketCreated events
                await this.processMarketCreatedEvents(this.lastProcessedBlock + 1, currentBlock);

                // Query for MarketResolved events
                await this.processMarketResolvedEvents(this.lastProcessedBlock + 1, currentBlock);

                // Query for MarketCancelled events
                await this.processMarketCancelledEvents(this.lastProcessedBlock + 1, currentBlock);

                this.lastProcessedBlock = currentBlock;
            }
        } catch (error: any) {
            console.error('[MarketEventListener] Polling error:', error.message);
        }

        // Schedule next poll
        if (this.isListening) {
            this.pollingInterval = setTimeout(() => this.pollForEvents(), this.POLLING_INTERVAL_MS);
        }
    }

    /**
     * Process MarketCreated events
     */
    private async processMarketCreatedEvents(fromBlock: number, toBlock: number): Promise<void> {
        try {
            const filter = this.contract.filters.MarketCreated();
            const events = await this.contract.queryFilter(filter, fromBlock, toBlock);

            for (const event of events) {
                if (!('args' in event) || !event.args) continue;

                const [marketId, question, endTime, creator] = event.args;

                console.log(`[MarketEventListener] 📊 New Market Created: #${marketId}`);
                console.log(`  Question: ${question}`);

                await this.broadcastMarketCreated(
                    Number(marketId),
                    question,
                    new Date(Number(endTime) * 1000),
                    creator
                );
            }
        } catch (error: any) {
            console.error('[MarketEventListener] Error processing MarketCreated:', error.message);
        }
    }

    /**
     * Process MarketResolved events
     */
    private async processMarketResolvedEvents(fromBlock: number, toBlock: number): Promise<void> {
        try {
            const filter = this.contract.filters.MarketResolved();
            const events = await this.contract.queryFilter(filter, fromBlock, toBlock);

            for (const event of events) {
                if (!('args' in event) || !event.args) continue;

                const [marketId, outcome, yesPool, noPool] = event.args;

                console.log(`[MarketEventListener] ✅ Market Resolved: #${marketId} → ${outcome ? 'YES' : 'NO'}`);

                await this.broadcastMarketResolved(
                    Number(marketId),
                    outcome,
                    yesPool,
                    noPool
                );
            }
        } catch (error: any) {
            console.error('[MarketEventListener] Error processing MarketResolved:', error.message);
        }
    }

    /**
     * Process MarketCancelled events
     */
    private async processMarketCancelledEvents(fromBlock: number, toBlock: number): Promise<void> {
        try {
            const filter = this.contract.filters.MarketCancelled();
            const events = await this.contract.queryFilter(filter, fromBlock, toBlock);

            for (const event of events) {
                if (!('args' in event) || !event.args) continue;

                const [marketId] = event.args;

                console.log(`[MarketEventListener] 🚫 Market Cancelled: #${marketId}`);

                await this.broadcastMarketCancelled(Number(marketId));
            }
        } catch (error: any) {
            console.error('[MarketEventListener] Error processing MarketCancelled:', error.message);
        }
    }

    /**
     * Broadcast new market creation to Telegram
     */
    private async broadcastMarketCreated(
        marketId: number,
        question: string,
        endTime: Date,
        creator: string
    ): Promise<void> {
        const message = `🆕 *NEW PREDICTION MARKET*

#${marketId} - ${question}

⏰ Ends: ${endTime.toLocaleDateString()} ${endTime.toLocaleTimeString()}
📊 Start betting now with /odds ${marketId}

_Hold a Fathom NFT to participate!_

#Fathom #PredictionMarket`;

        await this.broadcast(message);
    }

    /**
     * Broadcast market resolution to Telegram
     */
    private async broadcastMarketResolved(
        marketId: number,
        outcome: boolean,
        yesPool: bigint,
        noPool: bigint
    ): Promise<void> {
        const totalPool = yesPool + noPool;
        const winningPool = outcome ? yesPool : noPool;
        const losingPool = outcome ? noPool : yesPool;

        // Try to get market question from service
        let question = `Market #${marketId}`;
        try {
            const parimutuel = getParimutuelService();
            if (parimutuel) {
                const market = await parimutuel.getMarket(marketId);
                question = market.question;
            }
        } catch (e) {
            // Use fallback question
        }

        const message = `🏆 *MARKET RESOLVED*

#${marketId} - ${question}

*Outcome: ${outcome ? '✅ YES' : '❌ NO'}*

💰 Total Pool: ${ethers.formatEther(totalPool)} FTHM
🎉 Winners Share: ${ethers.formatEther(winningPool)} FTHM
😢 Losers Pool: ${ethers.formatEther(losingPool)} FTHM

Use /myposition ${marketId} to check your winnings!

#Fathom #PredictionMarket`;

        await this.broadcast(message);
    }

    /**
     * Broadcast market cancellation to Telegram
     */
    private async broadcastMarketCancelled(marketId: number): Promise<void> {
        const message = `🚫 *MARKET CANCELLED*

Market #${marketId} has been cancelled.

All bets will be refunded. Use /myposition ${marketId} to claim your refund.

#Fathom`;

        await this.broadcast(message);
    }

    /**
     * Broadcast message to all configured Telegram chats
     */
    private async broadcast(message: string): Promise<void> {
        if (!this.telegramBot || this.telegramChatIds.length === 0) {
            console.log('[MarketEventListener] No Telegram configured, skipping broadcast');
            return;
        }

        for (const chatId of this.telegramChatIds) {
            try {
                await this.telegramBot.sendMessage(chatId, message);
                console.log(`[MarketEventListener] Broadcasted to chat ${chatId}`);
            } catch (error: any) {
                console.error(`[MarketEventListener] Failed to broadcast to ${chatId}:`, error.message);
            }
        }
    }

    /**
     * Stop listening for events
     */
    public stop(): void {
        if (!this.isListening) return;

        if (this.pollingInterval) {
            clearTimeout(this.pollingInterval);
            this.pollingInterval = null;
        }
        this.isListening = false;
        console.log('[MarketEventListener] Stopped');
    }

    /**
     * Get listener status
     */
    public getStatus(): { isListening: boolean; chatIds: number[]; lastBlock: number } {
        return {
            isListening: this.isListening,
            chatIds: this.telegramChatIds,
            lastBlock: this.lastProcessedBlock
        };
    }
}

// Singleton instance
let marketEventListenerInstance: MarketEventListener | null = null;

export function getMarketEventListener(): MarketEventListener {
    if (!marketEventListenerInstance) {
        marketEventListenerInstance = new MarketEventListener();
    }
    return marketEventListenerInstance;
}
