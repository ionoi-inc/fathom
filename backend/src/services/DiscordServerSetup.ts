import {
    Client,
    Guild,
    TextChannel,
    CategoryChannel,
    Role,
    PermissionFlagsBits,
    ChannelType,
    GatewayIntentBits
} from 'discord.js';

export interface ServerStructure {
    channels: {
        general: string;
        support: string;
        announcements: string;
        verification: string;
    };
    roles: {
        member: string;
        verified: string;
        moderator: string;
    };
    categories: {
        main: string;
        moderation: string;
    };
}

export class DiscordServerSetup {
    private client: Client;
    private token: string;

    constructor(token: string) {
        this.token = token;
        this.client = new Client({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMembers,
            ],
        });
    }

    /**
     * Setup a complete server structure
     */
    async setupServer(serverId: string): Promise<ServerStructure> {
        await this.client.login(this.token);
        const guild = await this.client.guilds.fetch(serverId);

        const structure: ServerStructure = {
            channels: {} as any,
            roles: {} as any,
            categories: {} as any,
        };

        // Create categories
        const mainCategory = await this.createCategory(guild, '📋 MAIN', {
            position: 0,
        });
        structure.categories.main = mainCategory.id;

        const modCategory = await this.createCategory(guild, '🛡️ MODERATION', {
            position: 1,
        });
        structure.categories.moderation = modCategory.id;

        // Create roles
        const memberRole = await this.createRole(guild, 'Member', {
            color: 0x00f3ff, // Electric blue
            mentionable: false,
            position: 1,
        });
        structure.roles.member = memberRole.id;

        const verifiedRole = await this.createRole(guild, '✅ Verified', {
            color: 0x00ff00, // Green
            mentionable: false,
            position: 2,
        });
        structure.roles.verified = verifiedRole.id;

        const modRole = await this.createRole(guild, 'Moderator', {
            color: 0xff0000, // Red
            mentionable: false,
            permissions: [
                PermissionFlagsBits.KickMembers,
                PermissionFlagsBits.BanMembers,
                PermissionFlagsBits.ModerateMembers,
                PermissionFlagsBits.ManageMessages,
                PermissionFlagsBits.ManageChannels,
            ],
            position: 10,
        });
        structure.roles.moderator = modRole.id;

        // Create channels
        const generalChannel = await this.createChannel(guild, 'general', {
            type: ChannelType.GuildText,
            parent: mainCategory.id,
            topic: 'General discussion about Fathom',
        });
        structure.channels.general = generalChannel.id;

        const supportChannel = await this.createChannel(guild, 'support', {
            type: ChannelType.GuildText,
            parent: mainCategory.id,
            topic: 'Get help with Fathom',
        });
        structure.channels.support = supportChannel.id;

        const announcementsChannel = await this.createChannel(guild, 'announcements', {
            type: ChannelType.GuildText,
            parent: mainCategory.id,
            topic: 'Important announcements',
        });
        structure.channels.announcements = announcementsChannel.id;

        const verificationChannel = await this.createChannel(guild, 'verify', {
            type: ChannelType.GuildText,
            parent: modCategory.id,
            topic: 'Verify yourself to access the server',
        });
        structure.channels.verification = verificationChannel.id;

        // Set up permissions
        await this.setupPermissions(guild, structure);

        // Set default role
        await guild.members.me?.roles.add(memberRole);

        await this.client.destroy();
        return structure;
    }

    /**
     * Create a category channel
     */
    private async createCategory(guild: Guild, name: string, options: any): Promise<CategoryChannel> {
        const existing = guild.channels.cache.find(
            ch => ch.name === name.toLowerCase() && ch.type === ChannelType.GuildCategory
        );

        if (existing) {
            return existing as CategoryChannel;
        }

        return await guild.channels.create({
            name,
            type: ChannelType.GuildCategory,
            ...options,
        }) as CategoryChannel;
    }

    /**
     * Create a text channel
     */
    private async createChannel(guild: Guild, name: string, options: any): Promise<TextChannel> {
        const existing = guild.channels.cache.find(
            ch => ch.name === name && ch.type === ChannelType.GuildText
        );

        if (existing) {
            return existing as TextChannel;
        }

        return await guild.channels.create({
            name,
            ...options,
        }) as TextChannel;
    }

    /**
     * Create a role
     */
    private async createRole(guild: Guild, name: string, options: any): Promise<Role> {
        const existing = guild.roles.cache.find(r => r.name === name);

        if (existing) {
            return existing;
        }

        return await guild.roles.create({
            name,
            ...options,
        });
    }

    /**
     * Setup channel permissions
     */
    private async setupPermissions(guild: Guild, structure: ServerStructure): Promise<void> {
        const everyoneRole = guild.roles.everyone;
        const memberRole = guild.roles.cache.get(structure.roles.member);
        const verifiedRole = guild.roles.cache.get(structure.roles.verified);
        const modRole = guild.roles.cache.get(structure.roles.moderator);

        // General channel - everyone can read, members can write
        const generalChannel = guild.channels.cache.get(structure.channels.general) as TextChannel;
        if (generalChannel) {
            await generalChannel.permissionOverwrites.edit(everyoneRole.id, {
                ViewChannel: true,
                SendMessages: true,
            });
        }

        // Support channel - everyone can read, verified can write
        const supportChannel = guild.channels.cache.get(structure.channels.support) as TextChannel;
        if (supportChannel && verifiedRole) {
            await supportChannel.permissionOverwrites.edit(everyoneRole.id, {
                ViewChannel: true,
                SendMessages: false,
            });
            await supportChannel.permissionOverwrites.edit(verifiedRole.id, {
                SendMessages: true,
            });
        }

        // Announcements - read only for everyone
        const announcementsChannel = guild.channels.cache.get(structure.channels.announcements) as TextChannel;
        if (announcementsChannel) {
            await announcementsChannel.permissionOverwrites.edit(everyoneRole.id, {
                ViewChannel: true,
                SendMessages: false,
            });
            if (modRole) {
                await announcementsChannel.permissionOverwrites.edit(modRole.id, {
                    SendMessages: true,
                });
            }
        }

        // Verification channel - everyone can read/write
        const verificationChannel = guild.channels.cache.get(structure.channels.verification) as TextChannel;
        if (verificationChannel) {
            await verificationChannel.permissionOverwrites.edit(everyoneRole.id, {
                ViewChannel: true,
                SendMessages: true,
            });
        }
    }

    /**
     * Clean up and disconnect
     */
    async disconnect(): Promise<void> {
        await this.client.destroy();
    }
}

