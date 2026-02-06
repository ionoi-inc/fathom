import { TelegramService, TelegramConfig } from './TelegramService';

/**
 * Telegram Bot Manager
 * Handles initialization and lifecycle of Telegram bot instances
 */
export class TelegramBot {
    private telegramService: TelegramService;
    private config: TelegramConfig | null = null;
    private isInitialized: boolean = false;

    constructor() {
        this.telegramService = new TelegramService();
    }

    /**
     * Initialize the Telegram bot with configuration
     */
    async initialize(config: TelegramConfig): Promise<void> {
        if (this.isInitialized) {
            console.warn('[TelegramBot] Bot already initialized');
            return;
        }

        this.config = config;

        // Validate configuration
        if (!config.token) {
            throw new Error('Telegram bot token is required');
        }

        try {
            await this.telegramService.connect(config);
            this.isInitialized = true;
            console.log('[TelegramBot] Bot initialized successfully');
        } catch (error: any) {
            console.error('[TelegramBot] Failed to initialize:', error.message);
            throw error;
        }
    }

    /**
     * Shutdown the Telegram bot
     */
    async shutdown(): Promise<void> {
        if (!this.isInitialized) {
            return;
        }

        try {
            await this.telegramService.disconnect();
            this.isInitialized = false;
            console.log('[TelegramBot] Bot shut down successfully');
        } catch (error: any) {
            console.error('[TelegramBot] Error during shutdown:', error.message);
        }
    }

    /**
     * Get bot status
     */
    async getStatus(): Promise<{
        initialized: boolean;
        connected: boolean;
        botInfo: { username: string; id: number } | null;
        lastMessageReceived: number;
    }> {
        return {
            initialized: this.isInitialized,
            connected: this.telegramService.isBotConnected(),
            botInfo: await this.telegramService.getBotInfo(),
            lastMessageReceived: this.telegramService.getLastMessageReceived()
        };
    }

    /**
     * Send a message to a chat
     */
    async sendMessage(chatId: number, content: string): Promise<void> {
        if (!this.isInitialized) {
            throw new Error('Telegram bot is not initialized');
        }

        await this.telegramService.sendMessage(chatId, content);
    }

    /**
     * Get the Telegram service instance (for advanced usage)
     */
    getService(): TelegramService {
        return this.telegramService;
    }
}
