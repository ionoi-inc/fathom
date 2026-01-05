"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DiscordServerSetup = void 0;
const discord_js_1 = require("discord.js");
class DiscordServerSetup {
    client;
    token;
    constructor(token) {
        this.token = token;
        this.client = new discord_js_1.Client({
            intents: [
                discord_js_1.GatewayIntentBits.Guilds,
                discord_js_1.GatewayIntentBits.GuildMembers,
            ],
        });
    }
    /**
     * Setup a complete server structure
     */
    async setupServer(serverId) {
        await this.client.login(this.token);
        const guild = await this.client.guilds.fetch(serverId);
        const structure = {
            channels: {},
            roles: {},
            categories: {},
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
                discord_js_1.PermissionFlagsBits.KickMembers,
                discord_js_1.PermissionFlagsBits.BanMembers,
                discord_js_1.PermissionFlagsBits.ModerateMembers,
                discord_js_1.PermissionFlagsBits.ManageMessages,
                discord_js_1.PermissionFlagsBits.ManageChannels,
            ],
            position: 10,
        });
        structure.roles.moderator = modRole.id;
        // Create channels
        const generalChannel = await this.createChannel(guild, 'general', {
            type: discord_js_1.ChannelType.GuildText,
            parent: mainCategory.id,
            topic: 'General discussion about Fathom',
        });
        structure.channels.general = generalChannel.id;
        const supportChannel = await this.createChannel(guild, 'support', {
            type: discord_js_1.ChannelType.GuildText,
            parent: mainCategory.id,
            topic: 'Get help with Fathom',
        });
        structure.channels.support = supportChannel.id;
        const announcementsChannel = await this.createChannel(guild, 'announcements', {
            type: discord_js_1.ChannelType.GuildText,
            parent: mainCategory.id,
            topic: 'Important announcements',
        });
        structure.channels.announcements = announcementsChannel.id;
        const verificationChannel = await this.createChannel(guild, 'verify', {
            type: discord_js_1.ChannelType.GuildText,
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
    async createCategory(guild, name, options) {
        const existing = guild.channels.cache.find(ch => ch.name === name.toLowerCase() && ch.type === discord_js_1.ChannelType.GuildCategory);
        if (existing) {
            return existing;
        }
        return await guild.channels.create({
            name,
            type: discord_js_1.ChannelType.GuildCategory,
            ...options,
        });
    }
    /**
     * Create a text channel
     */
    async createChannel(guild, name, options) {
        const existing = guild.channels.cache.find(ch => ch.name === name && ch.type === discord_js_1.ChannelType.GuildText);
        if (existing) {
            return existing;
        }
        return await guild.channels.create({
            name,
            ...options,
        });
    }
    /**
     * Create a role
     */
    async createRole(guild, name, options) {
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
    async setupPermissions(guild, structure) {
        const everyoneRole = guild.roles.everyone;
        const memberRole = guild.roles.cache.get(structure.roles.member);
        const verifiedRole = guild.roles.cache.get(structure.roles.verified);
        const modRole = guild.roles.cache.get(structure.roles.moderator);
        // General channel - everyone can read, members can write
        const generalChannel = guild.channels.cache.get(structure.channels.general);
        if (generalChannel) {
            await generalChannel.permissionOverwrites.edit(everyoneRole.id, {
                ViewChannel: true,
                SendMessages: true,
            });
        }
        // Support channel - everyone can read, verified can write
        const supportChannel = guild.channels.cache.get(structure.channels.support);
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
        const announcementsChannel = guild.channels.cache.get(structure.channels.announcements);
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
        const verificationChannel = guild.channels.cache.get(structure.channels.verification);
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
    async disconnect() {
        await this.client.destroy();
    }
}
exports.DiscordServerSetup = DiscordServerSetup;
