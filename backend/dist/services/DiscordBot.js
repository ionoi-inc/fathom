"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DiscordBot = void 0;
const DiscordService_1 = require("./DiscordService");
const DiscordServerSetup_1 = require("./DiscordServerSetup");
/**
 * Discord Bot Manager
 * Handles initialization and lifecycle of Discord bot instances
 */
class DiscordBot {
    discordService;
    config = null;
    isInitialized = false;
    serverStructure = null;
    constructor() {
        this.discordService = new DiscordService_1.DiscordService();
    }
    /**
     * Setup server structure (channels, roles, permissions)
     */
    async setupServer(token, serverId) {
        const setupService = new DiscordServerSetup_1.DiscordServerSetup(token);
        try {
            this.serverStructure = await setupService.setupServer(serverId);
            await setupService.disconnect();
            return this.serverStructure;
        }
        catch (error) {
            await setupService.disconnect();
            throw error;
        }
    }
    /**
     * Initialize the Discord bot with configuration
     */
    async initialize(config, setupServer = false) {
        if (this.isInitialized) {
            console.warn('[DiscordBot] Bot already initialized');
            return;
        }
        this.config = config;
        // Validate configuration
        if (!config.token) {
            throw new Error('Discord bot token is required');
        }
        if (!config.serverId) {
            throw new Error('Discord server ID is required');
        }
        try {
            // Setup server structure if requested
            if (setupServer) {
                console.log('[DiscordBot] Setting up server structure...');
                this.serverStructure = await this.setupServer(config.token, config.serverId);
                // Update config with channel/role IDs
                if (this.serverStructure) {
                    config.verificationChannelId = this.serverStructure.channels.verification;
                    config.verifiedRoleId = this.serverStructure.roles.verified;
                    config.channelIds = [
                        this.serverStructure.channels.general,
                        this.serverStructure.channels.support,
                        this.serverStructure.channels.announcements,
                    ];
                }
            }
            await this.discordService.connect(config);
            this.isInitialized = true;
            console.log('[DiscordBot] Bot initialized successfully');
        }
        catch (error) {
            console.error('[DiscordBot] Failed to initialize:', error.message);
            throw error;
        }
    }
    /**
     * Shutdown the Discord bot
     */
    async shutdown() {
        if (!this.isInitialized) {
            return;
        }
        try {
            await this.discordService.disconnect();
            this.isInitialized = false;
            console.log('[DiscordBot] Bot shut down successfully');
        }
        catch (error) {
            console.error('[DiscordBot] Error during shutdown:', error.message);
        }
    }
    /**
     * Get bot status
     */
    getStatus() {
        return {
            initialized: this.isInitialized,
            connected: this.discordService.isBotConnected(),
            botInfo: this.discordService.getBotInfo(),
            lastMessageReceived: this.discordService.getLastMessageReceived()
        };
    }
    /**
     * Send a message to a channel
     */
    async sendMessage(channelId, content) {
        if (!this.isInitialized) {
            throw new Error('Discord bot is not initialized');
        }
        await this.discordService.sendMessage(channelId, content);
    }
    /**
     * Get the Discord service instance (for advanced usage)
     */
    getService() {
        return this.discordService;
    }
}
exports.DiscordBot = DiscordBot;
