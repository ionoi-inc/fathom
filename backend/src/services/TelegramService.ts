import TelegramBot from 'node-telegram-bot-api';
import { PersonalityService } from './PersonalityService';

export interface TelegramConfig {
    token: string;
    autoRespond: boolean;
    conciergeMode: boolean; // Respond to messages occasionally
    persona?: 'ARCHITECT' | 'HUNTER';
    chatIds?: number[]; // Optional: limit to specific chat IDs
}

export class TelegramService {
    private bot: TelegramBot | null = null;
    private config: TelegramConfig | null = null;
    private personalityService: PersonalityService;
    private isConnected: boolean = false;
    private reconnectAttempts: number = 0;
    private maxReconnectAttempts: number = 5;
    private messageCache: Map<number, number[]> = new Map(); // For spam detection
    private readonly SPAM_THRESHOLD = 5; // messages per 10 seconds

    constructor() {
        this.personalityService = new PersonalityService();
    }

    /**
     * Initialize and connect the Telegram bot
     */
    async connect(config: TelegramConfig): Promise<void> {
        this.config = config;

        if (this.bot) {
            await this.disconnect();
        }

        try {
            this.bot = new TelegramBot(config.token, { polling: true });
            this.setupEventHandlers();
            this.isConnected = true;
            this.reconnectAttempts = 0;
            console.log('[TelegramService] Bot connected successfully');
        } catch (error: any) {
            console.error('[TelegramService] Failed to connect:', error.message);
            this.isConnected = false;
            throw error;
        }
    }

    /**
     * Setup event handlers for the Telegram bot
     */
    private setupEventHandlers(): void {
        if (!this.bot) return;

        this.bot.on('polling_error', (error: Error) => {
            console.error('[TelegramService] Polling error:', error);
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

        // Check if bot is still connected
        if (!this.isConnected) {
            console.warn('[TelegramService] Bot not connected, ignoring message');
            return;
        }

        try {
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

            // Check if message is a reply to our bot's message
            const isReplyToBot = msg.reply_to_message?.from?.is_bot === true &&
                                 (msg.reply_to_message?.from?.id === botId ||
                                  msg.reply_to_message?.from?.username === botUsername);

            // Check if bot is mentioned (via reply or username mention)
            // Check if any mention entity matches the bot username
            const hasBotMention = msg.entities?.some((e: TelegramBot.MessageEntity) => {
                if (e.type === 'mention' && msg.text) {
                    const mentionedText = msg.text.substring(e.offset, e.offset + (e.length || 0));
                    return mentionedText === `@${botUsername}`;
                }
                return false;
            }) || false;

            const isMentioned = msg.text?.includes(`@${botUsername}`) ||
                               hasBotMention ||
                               isReplyToBot;

            if (isMentioned || isReplyToBot) {
                console.log(`[TelegramService] Bot mentioned/replied by ${msg.from?.username || userId} in chat ${chatId}`);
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

            // Concierge mode - respond occasionally (30% chance) to avoid spam
            if (this.config?.conciergeMode && !msg.from?.is_bot && (msg.chat.type === 'private' || msg.chat.type === 'group')) {
                // Only respond occasionally to avoid spam (30% chance)
                if (Math.random() < 0.3) {
                    await this.handleConciergeMessage(msg);
                }
                return;
            }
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

            const persona = this.config?.persona || 'ARCHITECT';

            // Pass user message directly - PersonalityService now includes knowledge base context
            // Add timeout to OpenAI call (30 seconds)
            const response = await Promise.race([
                this.personalityService.chatWithPersona(persona, userMessage, 'AUTO'),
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

📊 *General*
/help - Show this help
/status - System status

💬 *Chat*
Mention @${botUsername} or reply to bot messages to chat
Or just type a question - the bot may respond when it wants to!

*Note:* The bot can respond proactively or when mentioned/replied to.`;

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
            const systemInfo = await this.personalityService.analyzeSystem();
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

        try {
            // Warn user about spam
            await this.bot.sendMessage(msg.chat.id, `⚠️ Please slow down. You're sending messages too quickly.`).catch(() => { });
        } catch (error: any) {
            console.error('[TelegramService] Error handling spam:', error.message);
        }
    }

    /**
     * Attempt to reconnect after disconnection
     */
    private async attemptReconnect(): Promise<void> {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.error('[TelegramService] Max reconnect attempts reached. Bot will remain disconnected.');
            // Reset attempts after a longer delay
            setTimeout(() => {
                this.reconnectAttempts = 0;
                console.log('[TelegramService] Reconnect attempts reset. Will attempt reconnection on next error.');
            }, 300000); // 5 minutes
            return;
        }

        if (!this.config) {
            console.error('[TelegramService] Cannot reconnect - no config');
            return;
        }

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
                console.log('[TelegramService] Reconnection successful');
            } catch (error: any) {
                console.error('[TelegramService] Reconnect failed:', error.message);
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
}
