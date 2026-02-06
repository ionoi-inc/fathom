import {
    Client,
    GatewayIntentBits,
    TextChannel,
    Message,
    Events,
    GuildMember,
    EmbedBuilder,
    PermissionFlagsBits,
    Interaction,
    ButtonInteraction,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} from 'discord.js';
import { Connection, PublicKey } from '@solana/web3.js';
import { getAssociatedTokenAddress, getAccount } from '@solana/spl-token';
import { elizaChatService } from './ElizaChatService';
import { DiscordModerationService } from './DiscordModerationService';
import { AgentSignalService } from './AgentSignalService';
import { AgentTreasury } from './AgentTreasury';

import { DiscordIntelligenceCollector } from './DiscordIntelligenceCollector';

export interface DiscordConfig {
    token: string;
    serverId: string;
    channelIds?: string[];
    autoRespond: boolean;
    conciergeMode: boolean; // Respond to all messages in general channels
    persona?: 'FATHOM' | 'ABYSS';
    verificationChannelId?: string;
    verifiedRoleId?: string;
    unverifiedRoleId?: string;
    minAccountAgeDays?: number;
    tokenMint?: string; // Babylon token mint address
    rpcUrl?: string; // Solana RPC URL
    signalsChannelId?: string; // Channel for agent signals
    agentTreasury?: AgentTreasury;
    signalService?: AgentSignalService;
    intelligenceCollector?: DiscordIntelligenceCollector; // Optional: for meta-prediction
}

export class DiscordService {
    private client: Client | null = null;
    private config: DiscordConfig | null = null;
    private moderationService: DiscordModerationService;
    private isConnected: boolean = false;
    private reconnectAttempts: number = 0;
    private maxReconnectAttempts: number = 5;
    private messageCache: Map<string, number[]> = new Map(); // For spam detection
    private spamWarningCooldown: Map<string, number> = new Map(); // Track last spam warning per user
    private spamWarnedUsers: Set<string> = new Set(); // Users who have been warned (snarky message sent)
    private walletLinks: Map<string, string> = new Map(); // Discord user ID -> Solana wallet
    private copyTradingEnabled: Map<string, boolean> = new Map(); // Discord user ID -> enabled
    private readonly SPAM_THRESHOLD = 5; // messages per 10 seconds
    private readonly SPAM_WARNING_COOLDOWN = 60000; // 60 seconds between warnings
    private readonly MIN_ACCOUNT_AGE_MS = 3 * 24 * 60 * 60 * 1000; // 3 days in milliseconds
    private healthCheckInterval: NodeJS.Timeout | null = null;
    private lastHealthCheck: number = Date.now();
    private lastMessageReceived: number = 0;

    constructor() {
        this.moderationService = new DiscordModerationService();
    }

    /**
     * Initialize and connect the Discord bot
     */
    async connect(config: DiscordConfig): Promise<void> {
        this.config = config;

        if (this.client) {
            await this.disconnect();
        }

        this.client = new Client({
            intents: [
                GatewayIntentBits.Guilds,
                GatewayIntentBits.GuildMessages,
                GatewayIntentBits.MessageContent,
                GatewayIntentBits.GuildMembers,
            ],
        });

        this.setupEventHandlers();

        try {
            await this.client.login(config.token);
            this.isConnected = true;
            this.reconnectAttempts = 0;
            console.log('[DiscordService] Bot connected successfully');
        } catch (error: any) {
            console.error('[DiscordService] Failed to connect:', error.message);
            this.isConnected = false;
            throw error;
        }
    }

    /**
     * Setup event handlers for the Discord client
     */
    private setupEventHandlers(): void {
        if (!this.client) return;

        this.client.once(Events.ClientReady, (readyClient) => {
            console.log(`[DiscordService] Bot ready! Logged in as ${readyClient.user.tag}`);
            this.isConnected = true;
            this.lastHealthCheck = Date.now();
            this.startHealthCheck();
        });

        this.client.on(Events.MessageCreate, async (message: Message) => {
            try {
                await this.handleMessage(message);
            } catch (error: any) {
                console.error('[DiscordService] Unhandled error in handleMessage:', error);
                // Don't let errors crash the event handler
            }
        });

        this.client.on(Events.GuildMemberAdd, async (member: GuildMember) => {
            try {
                await this.handleMemberJoin(member);
            } catch (error: any) {
                console.error('[DiscordService] Unhandled error in handleMemberJoin:', error);
            }
        });

        this.client.on(Events.InteractionCreate, async (interaction: Interaction) => {
            try {
                await this.handleInteraction(interaction);
            } catch (error: any) {
                console.error('[DiscordService] Unhandled error in handleInteraction:', error);
                // Try to respond to interaction if possible
                if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
                    try {
                        await interaction.reply({ content: '⚠️ An error occurred. Please try again.', ephemeral: true });
                    } catch {
                        // Ignore errors
                    }
                }
            }
        });

        this.client.on(Events.Error, (error) => {
            console.error('[DiscordService] Client error:', error);
            this.isConnected = false;
            // Attempt reconnect on error
            this.attemptReconnect();
        });

        this.client.on(Events.ShardDisconnect, () => {
            console.warn('[DiscordService] Bot disconnected');
            this.isConnected = false;
            this.attemptReconnect();
        });

        this.client.on(Events.ShardReconnecting, () => {
            console.log('[DiscordService] Bot reconnecting...');
        });

        this.client.on(Events.Warn, (warning) => {
            console.warn('[DiscordService] Client warning:', warning);
        });

        // Handle unhandled promise rejections in event handlers
        process.on('unhandledRejection', (error) => {
            if (error && typeof error === 'object' && 'message' in error) {
                const errorMessage = (error as Error).message;
                if (errorMessage.includes('Discord') || errorMessage.includes('discord')) {
                    console.error('[DiscordService] Unhandled promise rejection:', error);
                    this.isConnected = false;
                    this.attemptReconnect();
                }
            }
        });
    }

    /**
     * Handle new member joining - Assign unverified role immediately
     */
    private async handleMemberJoin(member: GuildMember): Promise<void> {
        if (!this.config?.unverifiedRoleId) {
            console.warn('[DiscordService] Unverified role not configured, skipping auto-assignment');
            return;
        }

        try {
            // Assign unverified role immediately (default-deny)
            const unverifiedRole = member.guild.roles.cache.get(this.config.unverifiedRoleId);
            if (unverifiedRole && !member.roles.cache.has(unverifiedRole.id)) {
                await member.roles.add(unverifiedRole);
                console.log(`[DiscordService] Assigned unverified role to ${member.user.tag}`);
            }
        } catch (error: any) {
            console.error('[DiscordService] Error assigning unverified role:', error.message);
        }
    }

    /**
     * Handle button interactions (verification)
     */
    private async handleInteraction(interaction: Interaction): Promise<void> {
        if (!interaction.isButton()) return;

        const buttonInteraction = interaction as ButtonInteraction;

        if (buttonInteraction.customId !== 'verify_user') return;

        try {
            const member = buttonInteraction.member as GuildMember;
            if (!member) return;

            // Account age check (anti-bot)
            const accountAgeMs = Date.now() - member.user.createdAt.getTime();
            const minAge = (this.config?.minAccountAgeDays || 3) * 24 * 60 * 60 * 1000;

            if (accountAgeMs < minAge) {
                await buttonInteraction.reply({
                    content: `❌ Your account is too new to verify. Your account must be at least ${this.config?.minAccountAgeDays || 3} days old.`,
                    ephemeral: true,
                });
                return;
            }

            // Check if already verified
            if (this.config?.verifiedRoleId && member.roles.cache.has(this.config.verifiedRoleId)) {
                await buttonInteraction.reply({
                    content: '✅ You are already verified!',
                    ephemeral: true,
                });
                return;
            }

            // Remove unverified role
            if (this.config?.unverifiedRoleId) {
                const unverifiedRole = member.guild.roles.cache.get(this.config.unverifiedRoleId);
                if (unverifiedRole && member.roles.cache.has(unverifiedRole.id)) {
                    await member.roles.remove(unverifiedRole);
                }
            }

            // Add verified role
            if (this.config?.verifiedRoleId) {
                const verifiedRole = member.guild.roles.cache.get(this.config.verifiedRoleId);
                if (verifiedRole) {
                    await member.roles.add(verifiedRole);
                }
            }

            // Lock verification channel for this user (they can't see it anymore)
            if (this.config?.verificationChannelId) {
                // Add timeout to channel fetch (10 seconds)
                const verifyChannel = await Promise.race([
                    this.client!.channels.fetch(this.config.verificationChannelId) as Promise<TextChannel>,
                    new Promise<TextChannel>((_, reject) =>
                        setTimeout(() => reject(new Error('Channel fetch timeout')), 10000)
                    )
                ]);
                if (verifyChannel) {
                    await verifyChannel.permissionOverwrites.edit(member.id, {
                        ViewChannel: false,
                    });
                }
            }

            await buttonInteraction.reply({
                content: '✅ You are now verified! Welcome to Fathom.',
                ephemeral: true,
            });

            console.log(`[DiscordService] Verified user: ${member.user.tag}`);
        } catch (error: any) {
            console.error('[DiscordService] Error handling verification:', error.message);
            if (!buttonInteraction.replied && !buttonInteraction.deferred) {
                await buttonInteraction.reply({
                    content: '❌ An error occurred during verification. Please contact a moderator.',
                    ephemeral: true,
                });
            }
        }
    }

    /**
     * Handle incoming messages
     */
    private async handleMessage(message: Message): Promise<void> {
        // Ignore bot messages
        if (message.author.bot) return;

        // Check if bot is still connected
        if (!this.isConnected || !this.client?.isReady()) {
            console.warn('[DiscordService] Bot not ready, ignoring message');
            return;
        }

        this.lastMessageReceived = Date.now();

        try {
            // Process message through intelligence collector if available
            if (this.config?.intelligenceCollector) {
                try {
                    await this.config.intelligenceCollector.processMessage(message);
                } catch (error: any) {
                    // Don't fail message handling if intelligence collection fails
                    console.warn('[DiscordService] Intelligence collection failed:', error.message);
                }
            }

            // Spam detection
            if (await this.detectSpam(message)) {
                await this.handleSpam(message);
                return;
            }

            // Check if bot is mentioned FIRST - mentions should always work regardless of channel
            const isMentioned = message.mentions.has(this.client?.user?.id || '');
            if (isMentioned) {
                console.log(`[DiscordService] Bot mentioned by ${message.author.tag} in ${message.channel.id}`);
                await this.handleConciergeMessage(message);
                return; // Don't process further if responding to mention
            }

            // Check if message is in monitored channels
            if (this.config?.channelIds && this.config.channelIds.length > 0) {
                if (!this.config.channelIds.includes(message.channel.id)) {
                    return;
                }
            }

            // Handle commands
            if (message.content.startsWith('!')) {
                await this.handleCommand(message);
                return;
            }

            // Always respond to DMs (direct messages)
            if (message.channel.isDMBased() && !message.author.bot) {
                await this.handleConciergeMessage(message);
                return;
            }

            // Concierge mode - respond occasionally (30% chance) in guild channels
            if (this.config?.conciergeMode &&
                message.inGuild() &&
                message.channel.isTextBased() &&
                !message.author.bot
            ) {
                // Safe cast after checks, though we technically just need to check the name
                // We use 'any' cast for safety if types are mismatched in this version of discord.js
                if (this.isGeneralChannel(message.channel as any)) {
                    // Only respond occasionally to avoid spam (30% chance)
                    if (Math.random() < 0.3) {
                        await this.handleConciergeMessage(message);
                    }
                    return;
                }
            }
        } catch (error: any) {
            console.error('[DiscordService] Error in handleMessage:', error.message);
            // Try to send error message to user if possible
            try {
                if (message.channel.isTextBased()) {
                    await message.reply('⚠️ An error occurred processing your message. Please try again.').catch(() => { });
                }
            } catch {
                // Ignore errors sending error message
            }
        }
    }

    /**
     * Check if channel is a general discussion channel
     */
    private isGeneralChannel(channel: TextChannel): boolean {
        // Ensure channel has a name property (it should on TextChannel, but type definitions can be tricky)
        if (!('name' in channel)) return false;

        const name = (channel as any).name || '';
        const generalNames = ['general', 'chat', 'main', 'discussion', 'support'];
        return generalNames.some(n => name.toLowerCase().includes(n));
    }

    /**
     * Handle concierge messages (answering questions, helping users)
     */
    private async handleConciergeMessage(message: Message): Promise<void> {
        try {
            const userMessage = message.content.replace(/<@!?\d+>/g, '').trim();
            if (userMessage.length < 3) return;

            const persona = this.config?.persona || 'FATHOM';
            const channelId = message.channel.id;
            const userId = message.author.id;
            const userName = message.author.username;
            const userDisplayName = message.author.displayName || message.author.username;

            // Use ElizaOS for chat with cross-platform memory
            // Add timeout to ElizaOS call (30 seconds)
            const response = await Promise.race([
                elizaChatService.chat(
                    persona,
                    userMessage,
                    userId,
                    `discord-${channelId}`,
                    userName,
                    'discord'
                ),
                new Promise<string>((_, reject) =>
                    setTimeout(() => reject(new Error('Response timeout')), 30000)
                )
            ]) as string;

            await message.reply(response);
        } catch (error: any) {
            console.error('[DiscordService] Error in concierge message:', error.message);
            // Try to send error message
            try {
                if (error.message.includes('timeout')) {
                    await message.reply('⏱️ Response timeout. Please try again.').catch(() => { });
                } else {
                    await message.reply('⚠️ Unable to process request. Please try again later.').catch(() => { });
                }
            } catch {
                // Ignore errors sending error message
            }
        }
    }

    /**
     * Handle commands
     */
    private async handleCommand(message: Message): Promise<void> {
        const content = message.content.replace(/<@!?\d+>/g, '').trim();
        const args = content.split(' ');
        const command = args[0]?.toLowerCase();

        // Check if bot is ready before processing commands
        if (!this.client?.isReady()) {
            try {
                await message.reply('⚠️ Bot is not ready. Please try again in a moment.');
            } catch {
                // Ignore errors
            }
            return;
        }

        try {
            switch (command) {
                case '!help':
                case '!fathom':
                    await this.handleHelpCommand(message);
                    break;

                case '!status':
                    await this.handleStatusCommand(message);
                    break;

                case '!verify':
                    await this.handleVerifyCommand(message);
                    break;

                // Token & Trading commands
                case '!linkwallet':
                    await this.handleLinkWalletCommand(message, args);
                    break;

                case '!copytrade':
                    await this.handleCopyTradeCommand(message, args);
                    break;

                case '!agentstatus':
                    await this.handleAgentStatusCommand(message);
                    break;

                case '!signals':
                    await this.handleSignalsCommand(message, args);
                    break;

                case '!stake':
                    await this.handleStakeCommand(message, args);
                    break;

                // Moderation commands
                case '!warn':
                    await this.handleWarnCommand(message, args);
                    break;

                case '!kick':
                    await this.handleKickCommand(message, args);
                    break;

                case '!ban':
                    await this.handleBanCommand(message, args);
                    break;

                case '!timeout':
                case '!mute':
                    await this.handleTimeoutCommand(message, args);
                    break;

                case '!purge':
                case '!clear':
                    await this.handlePurgeCommand(message, args);
                    break;

                default:
                    // Try as a chat message
                    const userMessage = content.replace(/^!\w+\s*/i, '').trim();
                    if (userMessage.length > 0) {
                        await this.handleConciergeMessage(message);
                    }
            }
        } catch (error: any) {
            await message.reply(`❌ Error: ${error.message}`);
        }
    }

    /**
     * Help command
     */
    private async handleHelpCommand(message: Message): Promise<void> {
        const embed = new EmbedBuilder()
            .setColor(0x00f3ff)
            .setTitle('🤖 Fathom Bot Commands')
            .addFields(
                { name: '📊 General', value: '`!help` - Show this help\n`!status` - System status\n`!verify` - Verify yourself' },
                { name: '💰 Token & Trading', value: '`!linkwallet <address>` - Link Solana wallet\n`!copytrade on/off` - Enable/disable copy trading\n`!agentstatus` - Agent performance\n`!signals` - Recent trading signals\n`!stake <amount>` - Stake tokens' },
                { name: '💬 Chat', value: 'Mention @Fathom or ask questions in general channels' },
                { name: '🛡️ Moderation', value: '`!warn <user> <reason>`\n`!kick <user> <reason>`\n`!ban <user> <reason>`\n`!timeout <user> <minutes> <reason>`\n`!purge <amount>`' }
            )
            .setFooter({ text: 'Fathom - Autonomous Launch Controller' })
            .setTimestamp();

        await message.reply({ embeds: [embed] });
    }

    /**
     * Status command
     */
    private async handleStatusCommand(message: Message): Promise<void> {
        // System info - ElizaOS doesn't have analyzeSystem, use static info
        const systemInfo = 'Fathom System v0.9.2 - ElizaOS Powered';
        const embed = new EmbedBuilder()
            .setColor(0x00f3ff)
            .setTitle('🤖 Fathom Status')
            .setDescription(`\`\`\`${systemInfo}\`\`\``)
            .setTimestamp();

        await message.reply({ embeds: [embed] });
    }

    /**
     * Verify command (redirects to button)
     */
    private async handleVerifyCommand(message: Message): Promise<void> {
        await message.reply('🔐 Please use the **Verify** button in the verification channel to verify your account.');
    }

    /**
     * Warn command
     */
    private async handleWarnCommand(message: Message, args: string[]): Promise<void> {
        if (!message.member || !this.moderationService.canModerate(message.member)) {
            await message.reply('❌ You do not have permission to use this command.');
            return;
        }

        const target = message.mentions.members?.first();
        if (!target) {
            await message.reply('❌ Please mention a user to warn.');
            return;
        }

        const reason = args.slice(2).join(' ') || 'No reason provided';
        const result = await this.moderationService.warnUser(target, reason, message.author.id);
        await message.reply(result);
    }

    /**
     * Kick command
     */
    private async handleKickCommand(message: Message, args: string[]): Promise<void> {
        if (!message.member || !this.moderationService.canModerate(message.member)) {
            await message.reply('❌ You do not have permission to use this command.');
            return;
        }

        const target = message.mentions.members?.first();
        if (!target) {
            await message.reply('❌ Please mention a user to kick.');
            return;
        }

        const reason = args.slice(2).join(' ') || 'No reason provided';
        const result = await this.moderationService.kickUser(target, reason);
        await message.reply(result);
    }

    /**
     * Ban command
     */
    private async handleBanCommand(message: Message, args: string[]): Promise<void> {
        if (!message.member || !this.moderationService.canModerate(message.member)) {
            await message.reply('❌ You do not have permission to use this command.');
            return;
        }

        const target = message.mentions.members?.first();
        if (!target) {
            await message.reply('❌ Please mention a user to ban.');
            return;
        }

        const reason = args.slice(2).join(' ') || 'No reason provided';
        const result = await this.moderationService.banUser(target, reason);
        await message.reply(result);
    }

    /**
     * Timeout command
     */
    private async handleTimeoutCommand(message: Message, args: string[]): Promise<void> {
        if (!message.member || !this.moderationService.canModerate(message.member)) {
            await message.reply('❌ You do not have permission to use this command.');
            return;
        }

        const target = message.mentions.members?.first();
        if (!target) {
            await message.reply('❌ Please mention a user to timeout.');
            return;
        }

        const minutes = parseInt(args[2]) || 10;
        const reason = args.slice(3).join(' ') || 'No reason provided';
        const result = await this.moderationService.timeoutUser(target, minutes, reason);
        await message.reply(result);
    }

    /**
     * Purge command
     */
    private async handlePurgeCommand(message: Message, args: string[]): Promise<void> {
        if (!message.member || !this.moderationService.canModerate(message.member)) {
            await message.reply('❌ You do not have permission to use this command.');
            return;
        }

        const amount = parseInt(args[1]) || 10;
        if (amount > 100) {
            await message.reply('❌ Cannot delete more than 100 messages at once.');
            return;
        }

        const result = await this.moderationService.deleteMessages(message.channel as TextChannel, amount);
        await message.reply(result);
    }

    /**
     * Detect spam
     */
    private async detectSpam(message: Message): Promise<boolean> {
        const userId = message.author.id;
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
    private async handleSpam(message: Message): Promise<void> {
        try {
            const userId = message.author.id;
            const now = Date.now();
            const lastWarning = this.spamWarningCooldown.get(userId) || 0;
            const hasBeenWarned = this.spamWarnedUsers.has(userId);

            // Add timeout to member fetch (10 seconds)
            const member = await Promise.race([
                message.guild?.members.fetch(userId) as Promise<GuildMember>,
                new Promise<GuildMember>((_, reject) =>
                    setTimeout(() => reject(new Error('Member fetch timeout')), 10000)
                )
            ]).catch(() => null);
            if (!member) return;

            // Always delete the spam message
            await message.delete().catch(() => { });

            // If user has been warned and cooldown hasn't passed, silently timeout
            if (hasBeenWarned && now - lastWarning < this.SPAM_WARNING_COOLDOWN) {
                // Silently timeout without sending message
                await this.moderationService.timeoutUser(member, 5, 'Spam detected').catch(() => { });
                return;
            }

            // First time or cooldown passed - send snarky message then timeout
            const snarkyMessages = [
                `🐌 Slow down there, speed demon. I'm not going anywhere.`,
                `⏰ Take a breath, champ. Messages aren't going to expire.`,
                `🚦 Red light! You're sending messages faster than I can process them.`,
                `💨 Whoa there, turbo. One message at a time, please.`,
                `🎯 I see you're excited, but let's pace ourselves, shall we?`
            ];
            const snarkyMessage = snarkyMessages[Math.floor(Math.random() * snarkyMessages.length)];

            await (message.channel as TextChannel).send(snarkyMessage).catch(() => { });
            await this.moderationService.timeoutUser(member, 5, 'Spam detected').catch(() => { });

            // Mark user as warned and update cooldown
            this.spamWarningCooldown.set(userId, now);
            this.spamWarnedUsers.add(userId);

            // Clean up old warned users (remove after 1 hour of no spam)
            setTimeout(() => {
                this.spamWarnedUsers.delete(userId);
            }, 3600000); // 1 hour
        } catch (error: any) {
            console.error('[DiscordService] Error handling spam:', error.message);
        }
    }

    /**
     * Attempt to reconnect after disconnection
     */
    private async attemptReconnect(): Promise<void> {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.error('[DiscordService] Max reconnect attempts reached. Bot will remain disconnected.');
            // Reset attempts after a longer delay to allow for network recovery
            setTimeout(() => {
                this.reconnectAttempts = 0;
                console.log('[DiscordService] Reconnect attempts reset. Will attempt reconnection on next error.');
            }, 300000); // 5 minutes
            return;
        }

        if (!this.config) {
            console.error('[DiscordService] Cannot reconnect - no config');
            return;
        }

        this.reconnectAttempts++;
        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);

        console.log(`[DiscordService] Attempting reconnect in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

        setTimeout(async () => {
            try {
                // Clean up old client if it exists
                if (this.client) {
                    try {
                        await this.client.destroy();
                    } catch {
                        // Ignore cleanup errors
                    }
                    this.client = null;
                }

                await this.connect(this.config!);
                console.log('[DiscordService] Reconnection successful');
            } catch (error: any) {
                console.error('[DiscordService] Reconnect failed:', error.message);
                // Continue attempting reconnection
                this.attemptReconnect();
            }
        }, delay);
    }

    /**
     * Start health check to monitor bot responsiveness
     */
    private startHealthCheck(): void {
        // Clear existing interval if any
        if (this.healthCheckInterval) {
            clearInterval(this.healthCheckInterval);
        }

        // Run health check every 60 seconds
        this.healthCheckInterval = setInterval(() => {
            // Check if bot is still connected and responsive
            if (this.client?.isReady()) {
                this.lastHealthCheck = Date.now();
                // Bot is healthy
            } else {
                console.warn('[DiscordService] Health check: Bot not ready');
                this.isConnected = false;
                // Attempt reconnection if not already attempting
                if (this.reconnectAttempts < this.maxReconnectAttempts) {
                    this.attemptReconnect();
                }
            }
        }, 60000); // Check every 60 seconds
    }

    /**
     * Disconnect the bot
     */
    async disconnect(): Promise<void> {
        // Stop health check
        if (this.healthCheckInterval) {
            clearInterval(this.healthCheckInterval);
            this.healthCheckInterval = null;
        }

        if (this.client) {
            this.client.destroy();
            this.client = null;
            this.isConnected = false;
            console.log('[DiscordService] Bot disconnected');
        }
    }

    /**
     * Get connection status
     */
    isBotConnected(): boolean {
        return this.isConnected && this.client?.isReady() || false;
    }

    /**
     * Send a message to a specific channel
     */
    async sendMessage(channelId: string, content: string): Promise<void> {
        if (!this.client?.isReady()) {
            throw new Error('Discord bot is not connected');
        }

        // Add timeout to channel fetch (10 seconds)
        const channel = await Promise.race([
            this.client.channels.fetch(channelId),
            new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('Channel fetch timeout')), 10000)
            )
        ]).catch(() => null);

        if (!channel || !channel.isTextBased()) {
            throw new Error(`Channel ${channelId} is not a text channel or fetch timed out`);
        }

        await (channel as TextChannel).send(content);
    }

    /**
     * Get timestamp of last message received
     */
    getLastMessageReceived(): number {
        return this.lastMessageReceived;
    }

    /**
     * Link wallet command
     */
    private async handleLinkWalletCommand(message: Message, args: string[]): Promise<void> {
        const walletAddress = args[1];

        if (!walletAddress) {
            await message.reply('❌ Please provide a Solana wallet address. Usage: `!linkwallet <address>`');
            return;
        }

        // Validate Solana address format
        try {
            new PublicKey(walletAddress);
        } catch (error) {
            await message.reply('❌ Invalid Solana wallet address format.');
            return;
        }

        // Check token balance if token mint is configured
        let tokenBalance = 0;
        if (this.config?.tokenMint && this.config?.rpcUrl) {
            try {
                const connection = new Connection(this.config.rpcUrl);
                const tokenMint = new PublicKey(this.config.tokenMint);
                const walletPubkey = new PublicKey(walletAddress);

                const tokenAccount = await getAssociatedTokenAddress(tokenMint, walletPubkey);
                try {
                    const account = await getAccount(connection, tokenAccount);
                    tokenBalance = Number(account.amount) / 1e9;
                } catch {
                    tokenBalance = 0;
                }
            } catch (error: any) {
                console.error('[DiscordService] Error checking token balance:', error.message);
            }
        }

        this.walletLinks.set(message.author.id, walletAddress);

        const embed = new EmbedBuilder()
            .setColor(0x00f3ff)
            .setTitle('✅ Wallet Linked')
            .setDescription(`Wallet: \`${walletAddress}\``)
            .addFields(
                { name: 'Token Balance', value: `${tokenBalance.toFixed(2)} tokens`, inline: true }
            )
            .setFooter({ text: 'Fathom - Autonomous Launch Controller' })
            .setTimestamp();

        await message.reply({ embeds: [embed] });
    }

    /**
     * Copy trade command
     */
    private async handleCopyTradeCommand(message: Message, args: string[]): Promise<void> {
        const action = args[1]?.toLowerCase();

        if (action !== 'on' && action !== 'off') {
            await message.reply('❌ Usage: `!copytrade on` or `!copytrade off`');
            return;
        }

        const wallet = this.walletLinks.get(message.author.id);
        if (!wallet) {
            await message.reply('❌ Please link your wallet first using `!linkwallet <address>`');
            return;
        }

        const enabled = action === 'on';
        this.copyTradingEnabled.set(message.author.id, enabled);

        // Update signal service subscription if available
        if (this.config?.signalService) {
            this.config.signalService.setCopyTradingEnabled(wallet, enabled);
        }

        const embed = new EmbedBuilder()
            .setColor(enabled ? 0x00ff00 : 0xff0000)
            .setTitle(enabled ? '✅ Copy Trading Enabled' : '❌ Copy Trading Disabled')
            .setDescription(`Copy trading is now ${enabled ? 'enabled' : 'disabled'} for your wallet.`)
            .setFooter({ text: 'Fathom - Autonomous Launch Controller' })
            .setTimestamp();

        await message.reply({ embeds: [embed] });
    }

    /**
     * Agent status command
     */
    private async handleAgentStatusCommand(message: Message): Promise<void> {
        if (!this.config?.agentTreasury) {
            await message.reply('❌ Agent treasury not configured.');
            return;
        }

        try {
            const status = await this.config.agentTreasury.getTreasuryStatus();
            const performance = status.performance;

            const embed = new EmbedBuilder()
                .setColor(0x00f3ff)
                .setTitle('🤖 Agent Status')
                .addFields(
                    { name: '💰 Token Balance', value: `${status.tokenBalance.toFixed(2)} tokens`, inline: true },
                    { name: '💎 SOL Balance', value: `${status.solBalance.toFixed(4)} SOL`, inline: true },
                    { name: '📊 Win Rate', value: `${performance.winRate.toFixed(1)}%`, inline: true },
                    { name: '🎯 Total Trades', value: `${performance.totalTrades}`, inline: true },
                    { name: '💵 Total Winnings', value: `${performance.totalWinnings.toFixed(4)} SOL`, inline: true },
                    { name: '📈 Average Profit', value: `${performance.averageProfit.toFixed(4)} SOL`, inline: true },
                    { name: '💡 Recommended Allocation', value: `${status.recommendedAllocation.toFixed(2)} tokens`, inline: false }
                )
                .setFooter({ text: 'Fathom - Autonomous Launch Controller' })
                .setTimestamp();

            await message.reply({ embeds: [embed] });
        } catch (error: any) {
            await message.reply(`❌ Error: ${error.message}`);
        }
    }

    /**
     * Signals command
     */
    private async handleSignalsCommand(message: Message, args: string[]): Promise<void> {
        if (!this.config?.signalService) {
            await message.reply('❌ Signal service not configured.');
            return;
        }

        const limit = parseInt(args[1]) || 5;
        const signals = this.config.signalService.getRecentSignals(Math.min(limit, 10));

        if (signals.length === 0) {
            await message.reply('📡 No recent signals available.');
            return;
        }

        const embed = new EmbedBuilder()
            .setColor(0x00f3ff)
            .setTitle(`📡 Recent Trading Signals (${signals.length})`)
            .setTimestamp();

        signals.forEach((signal, index) => {
            const typeEmoji = signal.type === 'BUY' ? '🟢' : signal.type === 'SELL' ? '🔴' : '🟡';
            embed.addFields({
                name: `${typeEmoji} ${signal.type} - ${signal.tokenOut || signal.tokenIn}`,
                value: `Confidence: ${signal.confidence}%\n${signal.reason.substring(0, 100)}...`,
                inline: false,
            });
        });

        await message.reply({ embeds: [embed] });
    }

    /**
     * Stake command
     */
    private async handleStakeCommand(message: Message, args: string[]): Promise<void> {
        const amount = parseFloat(args[1]);

        if (!amount || amount <= 0) {
            await message.reply('❌ Please provide a valid amount. Usage: `!stake <amount>`');
            return;
        }

        const wallet = this.walletLinks.get(message.author.id);
        if (!wallet) {
            // In production, this would interact with the staking smart contract
            const embed = new EmbedBuilder()
                .setColor(0x00f3ff)
                .setTitle('💰 Staking Request')
                .setDescription(`Staking ${amount} tokens from wallet: \`${wallet}\``)
                .addFields(
                    { name: 'Status', value: '⏳ Pending on-chain confirmation', inline: false },
                    { name: 'Note', value: 'Please confirm the transaction in your wallet.', inline: false }
                )
                .setFooter({ text: 'Fathom - Autonomous Launch Controller' })
                .setTimestamp();

            await message.reply({ embeds: [embed] });
        } else {
            await message.reply('❌ Please link your wallet first using `!linkwallet <address>`');
        }
    }

    /**
     * Check if user has token balance (for token-gated channels)
     */
    async checkTokenBalance(userId: string, minBalance: number = 0): Promise<boolean> {
        const wallet = this.walletLinks.get(userId);
        if (!wallet || !this.config?.tokenMint || !this.config?.rpcUrl) {
            return false;
        }

        try {
            const connection = new Connection(this.config.rpcUrl);
            const tokenMint = new PublicKey(this.config.tokenMint);
            const walletPubkey = new PublicKey(wallet);

            const tokenAccount = await getAssociatedTokenAddress(tokenMint, walletPubkey);
            const account = await getAccount(connection, tokenAccount);
            const balance = Number(account.amount) / 1e9;

            return balance >= minBalance;
        } catch {
            return false;
        }
    }

    /**
     * Broadcast signal to signals channel
     */
    async broadcastSignalToChannel(signal: any): Promise<void> {
        if (!this.config?.signalsChannelId || !this.client?.isReady()) {
            return;
        }

        try {
            // Add timeout to channel fetch (10 seconds)
            const channel = await Promise.race([
                this.client.channels.fetch(this.config.signalsChannelId) as Promise<TextChannel>,
                new Promise<TextChannel>((_, reject) =>
                    setTimeout(() => reject(new Error('Channel fetch timeout')), 10000)
                )
            ]).catch(() => null);

            if (!channel) return;

            const typeEmoji = signal.type === 'BUY' ? '🟢' : signal.type === 'SELL' ? '🔴' : '🟡';
            const embed = new EmbedBuilder()
                .setColor(signal.type === 'BUY' ? 0x00ff00 : 0xff0000)
                .setTitle(`${typeEmoji} ${signal.type} Signal`)
                .setDescription(`**Token:** ${signal.tokenOut || signal.tokenIn}\n**Confidence:** ${signal.confidence}%`)
                .addFields(
                    { name: 'Reason', value: signal.reason.substring(0, 500), inline: false }
                )
                .setFooter({ text: 'Fathom Agent Signal' })
                .setTimestamp(signal.timestamp);

            await channel.send({ embeds: [embed] });
        } catch (error: any) {
            console.error('[DiscordService] Error broadcasting signal:', error.message);
        }
    }

    /**
     * Get bot user info
     */
    getBotInfo(): { username: string; id: string } | null {
        if (!this.client?.isReady()) {
            return null;
        }

        return {
            username: this.client.user.username,
            id: this.client.user.id,
        };
    }
}
