"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TelegramBot = void 0;
const TelegramService_1 = require("./TelegramService");
/**
 * Telegram Bot Manager
 * Handles initialization and lifecycle of Telegram bot instances
 */
class TelegramBot {
    telegramService;
    config = null;
    isInitialized = false;
    constructor() {
        this.telegramService = new TelegramService_1.TelegramService();
    }
    /**
     * Initialize the Telegram bot with configuration
     */
    async initialize(config) {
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
        }
        catch (error) {
            console.error('[TelegramBot] Failed to initialize:', error.message);
            throw error;
        }
    }
    /**
     * Shutdown the Telegram bot
     */
    async shutdown() {
        if (!this.isInitialized) {
            return;
        }
        try {
            await this.telegramService.disconnect();
            this.isInitialized = false;
            console.log('[TelegramBot] Bot shut down successfully');
        }
        catch (error) {
            console.error('[TelegramBot] Error during shutdown:', error.message);
        }
    }
    /**
     * Get bot status
     */
    async getStatus() {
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
    async sendMessage(chatId, content) {
        if (!this.isInitialized) {
            throw new Error('Telegram bot is not initialized');
        }
        await this.telegramService.sendMessage(chatId, content);
    }
    /**
     * Get the Telegram service instance (for advanced usage)
     */
    getService() {
        return this.telegramService;
    }
}
exports.TelegramBot = TelegramBot;
