"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DiscordSetupService = void 0;
const discord_js_1 = require("discord.js");
/**
 * Service to help with Discord bot setup and server discovery
 */
class DiscordSetupService {
    client;
    token;
    constructor(token) {
        this.token = token;
        this.client = new discord_js_1.Client({
            intents: [
                discord_js_1.GatewayIntentBits.Guilds,
                discord_js_1.GatewayIntentBits.GuildMessages,
            ],
        });
    }
    /**
     * Get all servers the bot is in
     */
    async getServers() {
        try {
            await this.client.login(this.token);
            const servers = [];
            for (const [id, guild] of this.client.guilds.cache) {
                await guild.fetch(); // Ensure we have full guild data
                const channels = guild.channels.cache
                    .filter(ch => ch.isTextBased())
                    .map(ch => ({
                    id: ch.id,
                    name: ch.name || 'Unknown',
                    type: ch.type.toString(),
                }));
                servers.push({
                    id: guild.id,
                    name: guild.name,
                    memberCount: guild.memberCount,
                    ownerId: guild.ownerId || '',
                    channels: channels.slice(0, 10), // Limit to first 10 channels
                });
            }
            await this.client.destroy();
            return servers;
        }
        catch (error) {
            await this.client.destroy().catch(() => { });
            throw new Error(`Failed to get servers: ${error.message}`);
        }
    }
    /**
     * Get bot information
     */
    async getBotInfo() {
        try {
            await this.client.login(this.token);
            const botInfo = {
                username: this.client.user.tag,
                id: this.client.user.id,
            };
            await this.client.destroy();
            return botInfo;
        }
        catch (error) {
            await this.client.destroy().catch(() => { });
            throw new Error(`Failed to get bot info: ${error.message}`);
        }
    }
    /**
     * Generate invite URL for the bot
     */
    async generateInviteUrl(permissions = '2048') {
        try {
            await this.client.login(this.token);
            const botId = this.client.user.id;
            await this.client.destroy();
            return `https://discord.com/api/oauth2/authorize?client_id=${botId}&permissions=${permissions}&scope=bot`;
        }
        catch (error) {
            await this.client.destroy().catch(() => { });
            throw new Error(`Failed to generate invite URL: ${error.message}`);
        }
    }
    /**
     * Complete setup - get all info needed
     */
    async completeSetup() {
        try {
            await this.client.login(this.token);
            const botInfo = {
                username: this.client.user.tag,
                id: this.client.user.id,
            };
            const servers = [];
            for (const [id, guild] of this.client.guilds.cache) {
                await guild.fetch();
                const channels = guild.channels.cache
                    .filter(ch => ch.isTextBased())
                    .map(ch => ({
                    id: ch.id,
                    name: ch.name || 'Unknown',
                    type: ch.type.toString(),
                }));
                servers.push({
                    id: guild.id,
                    name: guild.name,
                    memberCount: guild.memberCount,
                    ownerId: guild.ownerId || '',
                    channels: channels.slice(0, 10),
                });
            }
            const inviteUrl = await this.generateInviteUrl();
            await this.client.destroy();
            return {
                success: true,
                botInfo,
                servers,
                inviteUrl,
            };
        }
        catch (error) {
            await this.client.destroy().catch(() => { });
            return {
                success: false,
                error: error.message,
            };
        }
    }
    /**
     * Verify bot token is valid
     */
    async verifyToken() {
        try {
            await this.client.login(this.token);
            await this.client.destroy();
            return true;
        }
        catch (error) {
            await this.client.destroy().catch(() => { });
            return false;
        }
    }
}
exports.DiscordSetupService = DiscordSetupService;
