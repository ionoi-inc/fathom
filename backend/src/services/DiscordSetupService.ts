import { Client, GatewayIntentBits } from 'discord.js';

export interface ServerInfo {
    id: string;
    name: string;
    memberCount: number;
    ownerId: string;
    channels: Array<{
        id: string;
        name: string;
        type: string;
    }>;
}

export interface SetupResult {
    success: boolean;
    botInfo?: {
        username: string;
        id: string;
    };
    servers?: ServerInfo[];
    inviteUrl?: string;
    error?: string;
}

/**
 * Service to help with Discord bot setup and server discovery
 */
export class DiscordSetupService {
    private client: Client;
    private token: string;

    constructor(token: string) {
        this.token = token;
        this.client = new Client({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMessages,
            ],
        });
    }

    /**
     * Get all servers the bot is in
     */
    async getServers(): Promise<ServerInfo[]> {
        try {
            await this.client.login(this.token);

            const servers: ServerInfo[] = [];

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
        } catch (error: any) {
            await this.client.destroy().catch(() => {});
            throw new Error(`Failed to get servers: ${error.message}`);
        }
    }

    /**
     * Get bot information
     */
    async getBotInfo(): Promise<{ username: string; id: string }> {
        try {
            await this.client.login(this.token);

            const botInfo = {
                username: this.client.user!.tag,
                id: this.client.user!.id,
            };

            await this.client.destroy();
            return botInfo;
        } catch (error: any) {
            await this.client.destroy().catch(() => {});
            throw new Error(`Failed to get bot info: ${error.message}`);
        }
    }

    /**
     * Generate invite URL for the bot
     */
    async generateInviteUrl(permissions: string = '2048'): Promise<string> {
        try {
            await this.client.login(this.token);
            const botId = this.client.user!.id;
            await this.client.destroy();

            return `https://discord.com/api/oauth2/authorize?client_id=${botId}&permissions=${permissions}&scope=bot`;
        } catch (error: any) {
            await this.client.destroy().catch(() => {});
            throw new Error(`Failed to generate invite URL: ${error.message}`);
        }
    }

    /**
     * Complete setup - get all info needed
     */
    async completeSetup(): Promise<SetupResult> {
        try {
            await this.client.login(this.token);

            const botInfo = {
                username: this.client.user!.tag,
                id: this.client.user!.id,
            };

            const servers: ServerInfo[] = [];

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
        } catch (error: any) {
            await this.client.destroy().catch(() => {});
            return {
                success: false,
                error: error.message,
            };
        }
    }

    /**
     * Verify bot token is valid
     */
    async verifyToken(): Promise<boolean> {
        try {
            await this.client.login(this.token);
            await this.client.destroy();
            return true;
        } catch (error) {
            await this.client.destroy().catch(() => {});
            return false;
        }
    }
}

