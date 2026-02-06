import TelegramBot from 'node-telegram-bot-api';
import { elizaChatService } from './ElizaChatService';
import { TelegramIntelligenceCollector } from './TelegramIntelligenceCollector';
import { getParimutuelService, ParimutuelService } from './ParimutuelService';
import { getTelegramWalletService } from './TelegramWalletService';
import { getMarketSentimentOracle } from './MarketSentimentOracle';
import { getOracleNotekeeper } from './OracleNotekeeper';
import { ethers } from 'ethers';

export interface TelegramConfig {
    token: string;
    autoRespond: boolean;
    conciergeMode: boolean; // Respond to messages occasionally
    persona?: 'FATHOM' | 'ABYSS';
    chatIds?: number[]; // Optional: limit to specific chat IDs
    intelligenceCollector?: TelegramIntelligenceCollector; // Optional: for meta-prediction
}

export class TelegramService {
    private bot: TelegramBot | null = null;
    private config: TelegramConfig | null = null;
    private isConnected: boolean = false;
    private reconnectAttempts: number = 0;
    private maxReconnectAttempts: number = 5;
    private isReconnecting: boolean = false; // Prevent multiple simultaneous reconnection attempts
    private messageCache: Map<number, number[]> = new Map(); // For spam detection
    private spamWarningCooldown: Map<number, number> = new Map(); // Track last spam warning per user
    private spamWarnedUsers: Set<number> = new Set(); // Users who have been warned (snarky message sent)
    private readonly SPAM_THRESHOLD = 5; // messages per 10 seconds
    private readonly SPAM_WARNING_COOLDOWN = 60000; // 60 seconds between warnings (longer since we're being snarky)
    private lastMessageReceived: number = 0;
    private botStartTime: number = 0; // Track when bot started to ignore historical messages

    constructor() {
        // ElizaOS chat service is a singleton, no initialization needed
    }

    /**
     * Initialize and connect the Telegram bot
     */
    async connect(config: TelegramConfig): Promise<void> {
        this.config = config;
        this.lastMessageReceived = 0;
        // Set bot start time to NOW - ignore all messages before this
        // Telegram message timestamps are in Unix seconds, so we convert to seconds
        this.botStartTime = Math.floor(Date.now() / 1000);

        if (this.bot) {
            await this.disconnect();
        }

        try {
            this.bot = new TelegramBot(config.token, { polling: true });
            this.setupEventHandlers();
            this.isConnected = true;
            this.reconnectAttempts = 0;
            this.isReconnecting = false;
            console.log(`[TelegramService] Bot connected successfully - ignoring messages before ${new Date(this.botStartTime * 1000).toISOString()}`);
        } catch (error: any) {
            console.error('[TelegramService] Failed to connect:', error.message);
            this.isConnected = false;
            this.isReconnecting = false;
            throw error;
        }
    }

    /**
     * Setup event handlers for the Telegram bot
     */
    private setupEventHandlers(): void {
        if (!this.bot) return;

        this.bot.on('polling_error', (error: Error) => {
            const errorMessage = error.message || String(error);
            console.error('[TelegramService] Polling error:', errorMessage);

            // Don't reconnect on conflict errors (another instance is running)
            if (errorMessage.includes('Conflict') || errorMessage.includes('terminated by other getUpdates')) {
                console.warn('[TelegramService] Another bot instance detected. Stopping polling to avoid conflicts.');
                this.isConnected = false;
                // Don't attempt reconnect - let the other instance handle it
                return;
            }

            // Don't reconnect if already reconnecting
            if (this.isReconnecting) {
                console.warn('[TelegramService] Reconnection already in progress, skipping...');
                return;
            }

            this.isConnected = false;
            this.attemptReconnect();
        });

        this.bot.on('message', async (msg: TelegramBot.Message) => {
            try {
                await this.handleMessage(msg);
            } catch (error: any) {
                console.error('[TelegramService] Unhandled error in handleMessage:', error);
            }
        });

        // Handle bot mentions (when someone replies to bot's message)
        this.bot.on('callback_query', async (query: TelegramBot.CallbackQuery) => {
            try {
                await this.handleCallbackQuery(query);
            } catch (error: any) {
                console.error('[TelegramService] Unhandled error in handleCallbackQuery:', error);
            }
        });
    }

    /**
     * Handle incoming messages
     */
    private async handleMessage(msg: TelegramBot.Message): Promise<void> {
        if (!this.bot || !msg.text) return;

        // Ignore bot messages (unless it's a reply to our bot)
        if (msg.from?.is_bot && !msg.reply_to_message) return;

        // CRITICAL: Ignore historical messages from before bot started
        // Telegram message.date is Unix timestamp in seconds
        // Only process messages that arrived AFTER the bot started
        if (msg.date && msg.date < this.botStartTime) {
            // Silently ignore - this is a historical message from before bot was online
            return;
        }

        this.lastMessageReceived = Date.now();

        // Check if bot is still connected
        if (!this.isConnected) {
            console.warn('[TelegramService] Bot not connected, ignoring message');
            return;
        }

        try {
            // Process message through intelligence collector if available
            if (this.config?.intelligenceCollector) {
                try {
                    await this.config.intelligenceCollector.processMessage(msg);
                } catch (error: any) {
                    // Don't fail message handling if intelligence collection fails
                    console.warn('[TelegramService] Intelligence collection failed:', error.message);
                }
            }

            // Spam detection
            if (await this.detectSpam(msg)) {
                await this.handleSpam(msg);
                return;
            }

            const chatId = msg.chat.id;
            const userId = msg.from?.id;

            if (!userId) return;

            // Get bot info for mention detection
            const botInfo = await this.bot.getMe().catch(() => null);
            const botUsername = botInfo?.username || '';
            const botId = botInfo?.id;

            // Debug logging for group messages
            const isGroupChat = msg.chat.type === 'group' || msg.chat.type === 'supergroup';
            if (isGroupChat) {
                console.log(`[TelegramService] Group message: "${msg.text?.substring(0, 50)}" | Bot: @${botUsername} | Chat: ${msg.chat.title}`);
            }

            // Check if message is a reply to our bot's message
            const isReplyToBot = msg.reply_to_message?.from?.is_bot === true &&
                (msg.reply_to_message?.from?.id === botId ||
                    msg.reply_to_message?.from?.username?.toLowerCase() === botUsername.toLowerCase());

            // Check if bot is mentioned (via reply or username mention)
            // Case-insensitive check for bot username
            const textLower = msg.text?.toLowerCase() || '';
            const botUsernameLower = botUsername.toLowerCase();

            // Check if any mention entity matches the bot username
            const hasBotMention = msg.entities?.some((e: TelegramBot.MessageEntity) => {
                if (e.type === 'mention' && msg.text) {
                    const mentionedText = msg.text.substring(e.offset, e.offset + (e.length || 0));
                    return mentionedText.toLowerCase() === `@${botUsernameLower}`;
                }
                return false;
            }) || false;

            // Also check for simple text mention (case-insensitive)
            const hasTextMention = botUsername && textLower.includes(`@${botUsernameLower}`);

            const isMentioned = hasTextMention || hasBotMention || isReplyToBot;

            if (isMentioned) {
                console.log(`[TelegramService] ✅ Bot mentioned/replied by ${msg.from?.username || userId} in chat ${chatId} (hasTextMention: ${hasTextMention}, hasBotMention: ${hasBotMention}, isReplyToBot: ${isReplyToBot})`);
                await this.handleConciergeMessage(msg);
                return;
            }

            // Check if message is in monitored chats (if specified)
            if (this.config?.chatIds && this.config.chatIds.length > 0) {
                if (!this.config.chatIds.includes(chatId)) {
                    return;
                }
            }

            // Handle commands (messages starting with /)
            if (msg.text.startsWith('/')) {
                await this.handleCommand(msg);
                return;
            }

            // Always respond to DMs (private messages)
            if (msg.chat.type === 'private' && !msg.from?.is_bot) {
                await this.handleConciergeMessage(msg);
                return;
            }

            // In groups/supergroups - only respond to mentions (handled above)
            // The isMentioned check at line ~133 handles @mentions and replies
        } catch (error: any) {
            console.error('[TelegramService] Error in handleMessage:', error.message);
            try {
                if (msg.chat && this.bot) {
                    await this.bot.sendMessage(msg.chat.id, '⚠️ An error occurred processing your message. Please try again.').catch(() => { });
                }
            } catch {
                // Ignore errors sending error message
            }
        }
    }

    /**
     * Handle callback queries (button presses)
     */
    private async handleCallbackQuery(query: TelegramBot.CallbackQuery): Promise<void> {
        if (!this.bot || !query.message) return;

        try {
            // Answer the callback query to stop loading indicator
            await this.bot.answerCallbackQuery(query.id).catch(() => { });
        } catch (error: any) {
            console.error('[TelegramService] Error handling callback query:', error.message);
        }
    }

    /**
     * Handle concierge messages (answering questions, helping users)
     */
    private async handleConciergeMessage(msg: TelegramBot.Message): Promise<void> {
        if (!this.bot || !msg.text || !msg.chat) return;

        try {
            // Remove bot mention if present
            let userMessage = msg.text.replace(/@\w+/g, '').trim();
            if (userMessage.length < 3) return;

            const persona = this.config?.persona || 'FATHOM';
            const chatId = msg.chat.id.toString();
            const userId = msg.from?.id?.toString() || 'unknown';
            const userName = msg.from?.username || undefined;
            const userDisplayName = msg.from?.first_name || msg.from?.username || undefined;

            // Use ElizaOS for chat with cross-platform memory
            // Add timeout to ElizaOS call (30 seconds)
            const response = await Promise.race([
                elizaChatService.chat(
                    persona,
                    userMessage,
                    userId,
                    `telegram-${chatId}`,
                    userName,
                    'telegram'
                ),
                new Promise<string>((_, reject) =>
                    setTimeout(() => reject(new Error('Response timeout')), 30000)
                )
            ]) as string;

            await this.bot.sendMessage(msg.chat.id, response, {
                reply_to_message_id: msg.message_id
            });
        } catch (error: any) {
            console.error('[TelegramService] Error in concierge message:', error.message);
            // Try to send error message
            try {
                if (msg.chat && this.bot) {
                    if (error.message.includes('timeout')) {
                        await this.bot.sendMessage(msg.chat.id, '⏱️ Response timeout. Please try again.', {
                            reply_to_message_id: msg.message_id
                        }).catch(() => { });
                    } else {
                        await this.bot.sendMessage(msg.chat.id, '⚠️ Unable to process request. Please try again later.', {
                            reply_to_message_id: msg.message_id
                        }).catch(() => { });
                    }
                }
            } catch {
                // Ignore errors sending error message
            }
        }
    }

    /**
     * Handle commands
     */
    private async handleCommand(msg: TelegramBot.Message): Promise<void> {
        if (!this.bot || !msg.text || !msg.chat) return;

        const content = msg.text.trim();
        const args = content.split(' ');
        const command = args[0]?.toLowerCase();

        if (!this.isConnected) {
            try {
                await this.bot.sendMessage(msg.chat.id, '⚠️ Bot is not ready. Please try again in a moment.').catch(() => { });
            } catch {
                // Ignore errors
            }
            return;
        }

        try {
            switch (command) {
                case '/start':
                case '/help':
                    await this.handleHelpCommand(msg);
                    break;

                case '/status':
                    await this.handleStatusCommand(msg);
                    break;

                case '/markets':
                    await this.handleMarketsCommand(msg);
                    break;

                case '/odds':
                    await this.handleOddsCommand(msg, args);
                    break;

                case '/myposition':
                    await this.handlePositionCommand(msg, args);
                    break;

                case '/linkwallet':
                    await this.handleLinkWalletCommand(msg);
                    break;

                case '/verify':
                    await this.handleVerifyCommand(msg, args);
                    break;

                case '/sentiment':
                    await this.handleSentimentCommand(msg, args);
                    break;

                case '/oracle':
                    await this.handleOracleCommand(msg, args);
                    break;

                default:
                    // Try as a chat message
                    const userMessage = content.replace(/^\/\w+\s*/i, '').trim();
                    if (userMessage.length > 0) {
                        await this.handleConciergeMessage(msg);
                    }
            }
        } catch (error: any) {
            if (msg.chat && this.bot) {
                await this.bot.sendMessage(msg.chat.id, `❌ Error: ${error.message}`).catch(() => { });
            }
        }
    }

    /**
     * Help command
     */
    private async handleHelpCommand(msg: TelegramBot.Message): Promise<void> {
        if (!this.bot || !msg.chat) return;

        const botInfo = await this.bot.getMe().catch(() => null);
        const botUsername = botInfo?.username || 'bot';

        const helpText = `🤖 *Fathom Bot Commands*

📊 *Prediction Markets*
/markets - View active markets
/odds <id> - Check odds for a market
/myposition <id> - View your position

📊 *General*
/help - Show this help
/status - System status

💬 *Chat*
Mention @${botUsername} or reply to bot messages to chat

_NFT holders can participate in prediction markets!_`;

        await this.bot.sendMessage(msg.chat.id, helpText, {
            parse_mode: 'Markdown',
            reply_to_message_id: msg.message_id
        });
    }

    /**
     * Status command
     */
    private async handleStatusCommand(msg: TelegramBot.Message): Promise<void> {
        if (!this.bot || !msg.chat) return;

        try {
            // System info - ElizaOS doesn't have analyzeSystem, use static info
            const systemInfo = 'Fathom System v0.9.2 - ElizaOS Powered';
            await this.bot.sendMessage(msg.chat.id, `🤖 *Fathom Status*\n\n\`\`\`${systemInfo}\`\`\``, {
                parse_mode: 'Markdown',
                reply_to_message_id: msg.message_id
            });
        } catch (error: any) {
            if (this.bot) {
                await this.bot.sendMessage(msg.chat.id, `❌ Error: ${error.message}`).catch(() => { });
            }
        }
    }

    /**
     * Markets command - list active prediction markets
     */
    private async handleMarketsCommand(msg: TelegramBot.Message): Promise<void> {
        if (!this.bot || !msg.chat) return;

        try {
            const parimutuel = getParimutuelService();
            if (!parimutuel) {
                await this.bot.sendMessage(msg.chat.id, '⚠️ Prediction markets not configured.', {
                    reply_to_message_id: msg.message_id
                });
                return;
            }

            const markets = await parimutuel.getActiveMarkets(0, 10);

            if (markets.length === 0) {
                await this.bot.sendMessage(msg.chat.id, '📊 No active markets at the moment.', {
                    reply_to_message_id: msg.message_id
                });
                return;
            }

            let response = '📊 *Active Prediction Markets*\n\n';

            for (const market of markets) {
                const odds = await parimutuel.getCurrentOdds(market.id);
                response += parimutuel.formatMarketForTelegram(market, odds) + '\n\n';
            }

            response += '_Use /odds <id> for detailed odds_';

            await this.bot.sendMessage(msg.chat.id, response, {
                parse_mode: 'Markdown',
                reply_to_message_id: msg.message_id
            });
        } catch (error: any) {
            console.error('[TelegramService] Error in handleMarketsCommand:', error);
            await this.bot.sendMessage(msg.chat.id, `❌ Error fetching markets: ${error.message}`).catch(() => { });
        }
    }

    /**
     * Odds command - show detailed odds for a market
     */
    private async handleOddsCommand(msg: TelegramBot.Message, args: string[]): Promise<void> {
        if (!this.bot || !msg.chat) return;

        try {
            const parimutuel = getParimutuelService();
            if (!parimutuel) {
                await this.bot.sendMessage(msg.chat.id, '⚠️ Prediction markets not configured.');
                return;
            }

            const marketId = parseInt(args[1]);
            if (isNaN(marketId)) {
                await this.bot.sendMessage(msg.chat.id, '❓ Usage: /odds <market_id>\n\nExample: /odds 1', {
                    reply_to_message_id: msg.message_id
                });
                return;
            }

            const market = await parimutuel.getMarket(marketId);
            const odds = await parimutuel.getCurrentOdds(marketId);

            const totalPool = market.yesPool + market.noPool;
            const minBet = await parimutuel.getMinBet();

            const response = `📈 *Market #${marketId} Odds*

❓ ${market.question}

*Current Odds:*
• YES: ${odds.yesPercent}% (${(odds.yesOdds / 100).toFixed(2)}x payout)
• NO: ${odds.noPercent}% (${(odds.noOdds / 100).toFixed(2)}x payout)

💰 *Pool Size:* ${ethers.formatEther(totalPool)} FTHM
👥 *Bettors:* ${market.totalBettors}
🎯 *Min Bet:* ${ethers.formatEther(minBet)} FTHM

_Hold Fathom NFT to participate!_`;

            await this.bot.sendMessage(msg.chat.id, response, {
                parse_mode: 'Markdown',
                reply_to_message_id: msg.message_id
            });
        } catch (error: any) {
            console.error('[TelegramService] Error in handleOddsCommand:', error);
            await this.bot.sendMessage(msg.chat.id, `❌ Error: ${error.message}`).catch(() => { });
        }
    }

    /**
     * Position command - show user's position in a market
     */
    private async handlePositionCommand(msg: TelegramBot.Message, args: string[]): Promise<void> {
        if (!this.bot || !msg.chat || !msg.from) return;

        try {
            const parimutuel = getParimutuelService();
            if (!parimutuel) {
                await this.bot.sendMessage(msg.chat.id, '⚠️ Prediction markets not configured.');
                return;
            }

            const marketId = parseInt(args[1]);
            if (isNaN(marketId)) {
                await this.bot.sendMessage(msg.chat.id, '❓ Usage: /myposition <market_id>\n\nExample: /myposition 1', {
                    reply_to_message_id: msg.message_id
                });
                return;
            }

            // Check for linked wallet
            const walletService = getTelegramWalletService();
            const wallet = walletService.getWalletForUser(msg.from.id);

            if (!wallet) {
                await this.bot.sendMessage(msg.chat.id, `🔗 *Wallet Not Linked*

To view your position in market #${marketId}, you need to link your wallet first.

Use /linkwallet to connect your wallet.`, {
                    parse_mode: 'Markdown',
                    reply_to_message_id: msg.message_id
                });
                return;
            }

            // Get user position
            const market = await parimutuel.getMarket(marketId);
            const position = await parimutuel.getUserPosition(marketId, wallet);

            if (position.yesBet === BigInt(0) && position.noBet === BigInt(0)) {
                await this.bot.sendMessage(msg.chat.id, `📊 *Market #${marketId}*\n\n❓ ${market.question}\n\nYou have no position in this market.`, {
                    parse_mode: 'Markdown',
                    reply_to_message_id: msg.message_id
                });
                return;
            }

            const response = `📊 *Market #${marketId} - Your Position*

❓ ${market.question}

${parimutuel.formatPosition(position, market.resolved, market.outcome)}

💰 Wallet: \`${wallet.slice(0, 6)}...${wallet.slice(-4)}\``;

            await this.bot.sendMessage(msg.chat.id, response, {
                parse_mode: 'Markdown',
                reply_to_message_id: msg.message_id
            });
        } catch (error: any) {
            console.error('[TelegramService] Error in handlePositionCommand:', error);
            await this.bot.sendMessage(msg.chat.id, `❌ Error: ${error.message}`).catch(() => { });
        }
    }

    /**
     * Link wallet command - start wallet verification flow
     */
    private async handleLinkWalletCommand(msg: TelegramBot.Message): Promise<void> {
        if (!this.bot || !msg.chat || !msg.from) return;

        try {
            const walletService = getTelegramWalletService();

            // Check if already linked
            const existingWallet = walletService.getWalletForUser(msg.from.id);
            if (existingWallet) {
                await this.bot.sendMessage(msg.chat.id, `✅ *Wallet Already Linked*

Your wallet is already connected:
\`${existingWallet}\`

Use /myposition <id> to check your market positions.`, {
                    parse_mode: 'Markdown',
                    reply_to_message_id: msg.message_id
                });
                return;
            }

            // Generate challenge
            const challenge = walletService.generateChallenge(msg.from.id);

            await this.bot.sendMessage(msg.chat.id, `🔗 *Link Your Wallet*

To verify ownership, sign this message with your wallet:

\`\`\`
${challenge}
\`\`\`

Then send the signature using:
/verify <signature>

⏱️ *Expires in 10 minutes*

_You can use a wallet like MetaMask or any EVM wallet to sign._`, {
                parse_mode: 'Markdown',
                reply_to_message_id: msg.message_id
            });
        } catch (error: any) {
            console.error('[TelegramService] Error in handleLinkWalletCommand:', error);
            await this.bot.sendMessage(msg.chat.id, `❌ Error: ${error.message}`).catch(() => { });
        }
    }

    /**
     * Verify command - complete wallet verification with signature
     */
    private async handleVerifyCommand(msg: TelegramBot.Message, args: string[]): Promise<void> {
        if (!this.bot || !msg.chat || !msg.from) return;

        try {
            const signature = args.slice(1).join('').trim();

            if (!signature || signature.length < 10) {
                await this.bot.sendMessage(msg.chat.id, `❓ Usage: /verify <signature>

First use /linkwallet to get a message to sign, then paste your signature here.`, {
                    reply_to_message_id: msg.message_id
                });
                return;
            }

            const walletService = getTelegramWalletService();
            const result = await walletService.verifyAndLink(msg.from.id, signature);

            if (result.success) {
                await this.bot.sendMessage(msg.chat.id, `✅ *Wallet Linked Successfully!*

Your wallet is now connected:
\`${result.walletAddress}\`

You can now:
• /myposition <id> - View your market positions
• Participate in prediction markets!

_Make sure you hold a Fathom NFT to place bets._`, {
                    parse_mode: 'Markdown',
                    reply_to_message_id: msg.message_id
                });
            } else {
                await this.bot.sendMessage(msg.chat.id, `❌ *Verification Failed*

${result.error}

Try /linkwallet again to get a fresh challenge.`, {
                    parse_mode: 'Markdown',
                    reply_to_message_id: msg.message_id
                });
            }
        } catch (error: any) {
            console.error('[TelegramService] Error in handleVerifyCommand:', error);
            await this.bot.sendMessage(msg.chat.id, `❌ Error: ${error.message}`).catch(() => { });
        }
    }

    /**
     * Sentiment command - show oracle sentiment for a market
     */
    private async handleSentimentCommand(msg: TelegramBot.Message, args: string[]): Promise<void> {
        if (!this.bot || !msg.chat) return;

        try {
            const parimutuel = getParimutuelService();
            if (!parimutuel) {
                await this.bot.sendMessage(msg.chat.id, '⚠️ Prediction markets not configured.');
                return;
            }

            const marketId = parseInt(args[1]);
            if (isNaN(marketId)) {
                await this.bot.sendMessage(msg.chat.id, '❓ Usage: /sentiment <market_id>\n\nExample: /sentiment 1', {
                    reply_to_message_id: msg.message_id
                });
                return;
            }

            const oracle = getMarketSentimentOracle();
            const signal = await oracle.getSignal(marketId);

            if (!signal) {
                await this.bot.sendMessage(msg.chat.id, `📊 No sentiment data yet for market #${marketId}.\n\n_Community discussion will build the oracle signal._`, {
                    parse_mode: 'Markdown',
                    reply_to_message_id: msg.message_id
                });
                return;
            }

            const response = oracle.formatSignalForTelegram(signal);

            await this.bot.sendMessage(msg.chat.id, response, {
                parse_mode: 'Markdown',
                reply_to_message_id: msg.message_id
            });
        } catch (error: any) {
            console.error('[TelegramService] Error in handleSentimentCommand:', error);
            await this.bot.sendMessage(msg.chat.id, `❌ Error: ${error.message}`).catch(() => { });
        }
    }

    /**
     * Oracle command - admin view of resolution readiness
     */
    private async handleOracleCommand(msg: TelegramBot.Message, args: string[]): Promise<void> {
        if (!this.bot || !msg.chat) return;

        try {
            const parimutuel = getParimutuelService();
            if (!parimutuel) {
                await this.bot.sendMessage(msg.chat.id, '⚠️ Prediction markets not configured.');
                return;
            }

            const marketId = parseInt(args[1]);

            // If no market ID, show all markets with resolution status
            if (isNaN(marketId)) {
                const oracle = getMarketSentimentOracle();
                const signals = await oracle.getAllActiveSignals();

                if (signals.length === 0) {
                    await this.bot.sendMessage(msg.chat.id, '📊 No active markets with oracle data.', {
                        reply_to_message_id: msg.message_id
                    });
                    return;
                }

                let response = '🔮 *Oracle Status - All Markets*\n\n';
                for (const signal of signals) {
                    const readiness = oracle.getResolutionReadiness(signal);
                    const statusEmoji = readiness.ready ? '✅' : '⏳';
                    response += `${statusEmoji} #${signal.marketId}: ${signal.predictedOutcome} @ ${(signal.confidenceScore * 100).toFixed(0)}%\n`;
                }
                response += '\n_Use /oracle <id> for details_';

                await this.bot.sendMessage(msg.chat.id, response, {
                    parse_mode: 'Markdown',
                    reply_to_message_id: msg.message_id
                });
                return;
            }

            // Get detailed oracle info for specific market
            const oracle = getMarketSentimentOracle();
            const notekeeper = getOracleNotekeeper();

            const signal = await oracle.getSignal(marketId, true); // Force refresh
            if (!signal) {
                await this.bot.sendMessage(msg.chat.id, `📊 No oracle data for market #${marketId}.`, {
                    reply_to_message_id: msg.message_id
                });
                return;
            }

            const readiness = oracle.getResolutionReadiness(signal);
            const notes = notekeeper.getNotes(marketId);

            let response = notekeeper.formatNotesForTelegram(notes!);
            response += '\n\n---\n';
            response += `*Resolution Status:* ${readiness.ready ? '✅ READY' : '⏳ NOT READY'}\n`;
            response += `_${readiness.reason}_\n`;

            if (readiness.ready && readiness.suggestedOutcome !== undefined) {
                response += `\n*Suggested Outcome:* ${readiness.suggestedOutcome ? 'YES ✅' : 'NO ❌'}`;
            }

            await this.bot.sendMessage(msg.chat.id, response, {
                parse_mode: 'Markdown',
                reply_to_message_id: msg.message_id
            });
        } catch (error: any) {
            console.error('[TelegramService] Error in handleOracleCommand:', error);
            await this.bot.sendMessage(msg.chat.id, `❌ Error: ${error.message}`).catch(() => { });
        }
    }

    /**
     * Detect spam
     */
    private async detectSpam(msg: TelegramBot.Message): Promise<boolean> {
        const userId = msg.from?.id;
        if (!userId) return false;

        const now = Date.now();
        const window = 10000; // 10 seconds

        if (!this.messageCache.has(userId)) {
            this.messageCache.set(userId, []);
        }

        const timestamps = this.messageCache.get(userId)!;
        const recent = timestamps.filter(t => now - t < window);
        recent.push(now);
        this.messageCache.set(userId, recent);

        return recent.length >= this.SPAM_THRESHOLD;
    }

    /**
     * Handle spam
     */
    private async handleSpam(msg: TelegramBot.Message): Promise<void> {
        if (!this.bot || !msg.chat) return;

        const userId = msg.from?.id;
        if (!userId) return;

        const chatId = msg.chat.id;
        const now = Date.now();
        const lastWarning = this.spamWarningCooldown.get(userId) || 0;
        const hasBeenWarned = this.spamWarnedUsers.has(userId);

        // If user has been warned and cooldown hasn't passed, silently ignore
        if (hasBeenWarned && now - lastWarning < this.SPAM_WARNING_COOLDOWN) {
            // Silently delete the message if possible (only works in groups where bot has permissions)
            try {
                await this.bot.deleteMessage(chatId, msg.message_id).catch(() => { });
            } catch {
                // Ignore deletion errors
            }
            return;
        }

        // First time or cooldown passed - send snarky message
        const snarkyMessages = [
            `🐌 Slow down there, speed demon. I'm not going anywhere.`,
            `⏰ Take a breath, champ. Messages aren't going to expire.`,
            `🚦 Red light! You're sending messages faster than I can process them.`,
            `💨 Whoa there, turbo. One message at a time, please.`,
            `🎯 I see you're excited, but let's pace ourselves, shall we?`
        ];
        const snarkyMessage = snarkyMessages[Math.floor(Math.random() * snarkyMessages.length)];

        try {
            await this.bot.sendMessage(chatId, snarkyMessage, {
                reply_to_message_id: msg.message_id
            }).catch(() => { });
            // Mark user as warned and update cooldown
            this.spamWarningCooldown.set(userId, now);
            this.spamWarnedUsers.add(userId);

            // Clean up old warned users (remove after 1 hour of no spam)
            setTimeout(() => {
                this.spamWarnedUsers.delete(userId);
            }, 3600000); // 1 hour
        } catch (error: any) {
            console.error('[TelegramService] Error handling spam:', error.message);
        }
    }

    /**
     * Attempt to reconnect after disconnection
     */
    private async attemptReconnect(): Promise<void> {
        // Prevent multiple simultaneous reconnection attempts
        if (this.isReconnecting) {
            return;
        }

        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.error('[TelegramService] Max reconnect attempts reached. Bot will remain disconnected.');
            // Reset attempts after a longer delay
            setTimeout(() => {
                this.reconnectAttempts = 0;
                this.isReconnecting = false;
                console.log('[TelegramService] Reconnect attempts reset. Will attempt reconnection on next error.');
            }, 300000); // 5 minutes
            return;
        }

        if (!this.config) {
            console.error('[TelegramService] Cannot reconnect - no config');
            this.isReconnecting = false;
            return;
        }

        this.isReconnecting = true;
        this.reconnectAttempts++;
        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);

        console.log(`[TelegramService] Attempting reconnect in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

        setTimeout(async () => {
            try {
                // Clean up old bot if it exists
                if (this.bot) {
                    try {
                        await this.bot.stopPolling();
                    } catch {
                        // Ignore cleanup errors
                    }
                    this.bot = null;
                }

                await this.connect(this.config!);
                this.isReconnecting = false;
                this.reconnectAttempts = 0; // Reset on success
                console.log('[TelegramService] Reconnection successful');
            } catch (error: any) {
                console.error('[TelegramService] Reconnect failed:', error.message);
                this.isReconnecting = false;
                // Continue attempting reconnection
                this.attemptReconnect();
            }
        }, delay);
    }

    /**
     * Disconnect the bot
     */
    async disconnect(): Promise<void> {
        if (this.bot) {
            try {
                await this.bot.stopPolling();
            } catch {
                // Ignore errors
            }
            this.bot = null;
            this.isConnected = false;
            console.log('[TelegramService] Bot disconnected');
        }
    }

    /**
     * Get connection status
     */
    isBotConnected(): boolean {
        return this.isConnected && this.bot !== null;
    }

    /**
     * Send a message to a specific chat
     */
    async sendMessage(chatId: number, content: string): Promise<void> {
        if (!this.bot || !this.isConnected) {
            throw new Error('Telegram bot is not connected');
        }

        await this.bot.sendMessage(chatId, content);
    }

    /**
     * Get bot user info
     */
    async getBotInfo(): Promise<{ username: string; id: number } | null> {
        if (!this.bot || !this.isConnected) {
            return null;
        }

        try {
            const me = await this.bot.getMe();
            return {
                username: me.username || '',
                id: me.id,
            };
        } catch {
            return null;
        }
    }

    /**
     * Get timestamp of last message received
     */
    getLastMessageReceived(): number {
        return this.lastMessageReceived;
    }
}
