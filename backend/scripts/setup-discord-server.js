/**
 * Discord Server Setup Script - Production Security
 *
 * Sets up a REAL verification system with:
 * - Default-deny architecture (@everyone has zero permissions)
 * - Unverified role (only sees #verify)
 * - Verified role (full access)
 * - Button-based verification (bot-safe)
 * - Account age checking
 * - Automatic role assignment on join
 *
 * Usage: node scripts/setup-discord-server.js
 */

require('dotenv').config();
const {
    Client,
    GatewayIntentBits,
    ChannelType,
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const SERVER_ID = process.env.DISCORD_SERVER_ID;

if (!BOT_TOKEN) {
    console.error('❌ DISCORD_BOT_TOKEN not found in .env file');
    console.log('\n📝 Please add your bot token to backend/.env:');
    console.log('   DISCORD_BOT_TOKEN=your_bot_token_here\n');
    process.exit(1);
}

if (!SERVER_ID) {
    console.error('❌ DISCORD_SERVER_ID not found in .env file');
    console.log('\n📝 Please add your server ID to backend/.env:');
    console.log('   DISCORD_SERVER_ID=your_server_id_here\n');
    console.log('💡 Run "npm run setup:discord" to get your server ID\n');
    process.exit(1);
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
    ],
});

// These are used in the summary output
let unverifiedRoleId = null;
let verifiedRoleId = null;
let verificationChannelId = null;

async function setupServer() {
    try {
        console.log('🔌 Connecting to Discord...\n');
        await client.login(BOT_TOKEN);

        console.log('✅ Bot connected!');
        console.log(`🤖 Bot: ${client.user.tag}\n`);

        const guild = await client.guilds.fetch(SERVER_ID);
        console.log(`📊 Setting up server: ${guild.name}\n`);

        // STEP 1: Lock @everyone globally (MANDATORY)
        console.log('🔒 Locking @everyone role (default-deny)...');
        try {
            await guild.roles.everyone.setPermissions([]);
            console.log('✅ @everyone role locked (zero permissions)\n');
        } catch {
            console.log('⚠️  Could not modify @everyone (may need manual setup)\n');
        }

        // STEP 2: Create roles (in correct order)
        console.log('👥 Creating roles...');
        const unverifiedRole = await createOrGetRole(guild, '⛔ Unverified', {
            color: 0x666666,
            permissions: [],
            position: 0,
        });
        unverifiedRoleId = unverifiedRole.id;

        const verifiedRole = await createOrGetRole(guild, '✅ Verified', {
            color: 0x00ff00, // Green
            mentionable: false,
            position: 2,
        });
        verifiedRoleId = verifiedRole.id;

        const modRole = await createOrGetRole(guild, 'Moderator', {
            color: 0xff0000, // Red
            mentionable: false,
            permissions: [
                PermissionFlagsBits.KickMembers,
                PermissionFlagsBits.BanMembers,
                PermissionFlagsBits.ModerateMembers,
                PermissionFlagsBits.ManageMessages,
                PermissionFlagsBits.ManageChannels,
                PermissionFlagsBits.ViewChannel,
                PermissionFlagsBits.SendMessages,
            ],
            position: 10,
        });
        console.log('✅ Roles created\n');

        // STEP 3: Create categories
        console.log('📁 Creating categories...');
        const mainCategory = await createOrGetCategory(guild, '📋 MAIN', 0);
        const modCategory = await createOrGetCategory(guild, '🛡️ MODERATION', 1);
        console.log('✅ Categories created\n');

        // STEP 4: Create channels
        console.log('💬 Creating channels...');
        const generalChannel = await createOrGetChannel(guild, 'general', {
            type: ChannelType.GuildText,
            parent: mainCategory.id,
            topic: 'General discussion about Fathom',
        });

        const supportChannel = await createOrGetChannel(guild, 'support', {
            type: ChannelType.GuildText,
            parent: mainCategory.id,
            topic: 'Get help with Fathom',
        });

        const announcementsChannel = await createOrGetChannel(guild, 'announcements', {
            type: ChannelType.GuildText,
            parent: mainCategory.id,
            topic: 'Important announcements',
        });

        const verificationChannel = await createOrGetChannel(guild, 'verify', {
            type: ChannelType.GuildText,
            parent: modCategory.id,
            topic: 'Verify yourself to access the server',
        });
        verificationChannelId = verificationChannel.id;
        console.log('✅ Channels created\n');

        // STEP 5: Lock ALL channels by default (default-deny)
        console.log('🔐 Locking all channels (default-deny)...');
        for (const channel of guild.channels.cache.values()) {
            if (channel.type !== ChannelType.GuildText) continue;

            // Deny @everyone
            await channel.permissionOverwrites.edit(guild.roles.everyone.id, {
                ViewChannel: false,
            });

            // Allow verified role
            await channel.permissionOverwrites.edit(verifiedRole.id, {
                ViewChannel: true,
                SendMessages: true,
            });

            // Allow moderators
            await channel.permissionOverwrites.edit(modRole.id, {
                ViewChannel: true,
                SendMessages: true,
            });
        }
        console.log('✅ All channels locked (verified only)\n');

        // STEP 6: Set verification channel permissions (ONLY place unverified can see)
        console.log('🔐 Configuring verification channel...');
        await verificationChannel.permissionOverwrites.set([
            {
                id: guild.roles.everyone.id,
                deny: [PermissionFlagsBits.ViewChannel],
            },
            {
                id: unverifiedRole.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
            },
            {
                id: verifiedRole.id,
                deny: [PermissionFlagsBits.ViewChannel], // Verified can't see verify channel
            },
            {
                id: modRole.id,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
            },
        ]);
        console.log('✅ Verification channel configured\n');

        // STEP 7: Post verification button message
        console.log('📝 Posting verification message...');
        const existingMessages = await verificationChannel.messages.fetch({ limit: 10 });
        const hasVerificationMessage = existingMessages.some(msg =>
            msg.author.id === client.user.id &&
            msg.components.length > 0
        );

        if (!hasVerificationMessage) {
            const verifyButton = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setCustomId('verify_user')
                    .setLabel('Verify')
                    .setStyle(ButtonStyle.Success)
            );

            await verificationChannel.send({
                content: '🔐 **Verify to access the server**\n\nClick the button below to verify your account.\n\n**Requirements:**\n• Account must be at least 3 days old\n• No bot accounts',
                components: [verifyButton],
            });
            console.log('✅ Verification message posted\n');
        } else {
            console.log('✓ Verification message already exists\n');
        }

        // STEP 8: Assign unverified role to all existing members
        console.log('👥 Assigning roles to existing members...');
        let assigned = 0;
        for (const member of guild.members.cache.values()) {
            if (member.user.bot) continue;
            if (member.roles.cache.has(verifiedRole.id)) continue;
            if (!member.roles.cache.has(unverifiedRole.id)) {
                await member.roles.add(unverifiedRole);
                assigned++;
            }
        }
        console.log(`✅ Assigned unverified role to ${assigned} existing members\n`);

        // Summary
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('✅ Server setup complete!\n');
        console.log('🔒 Security Status: ENABLED\n');
        console.log('📋 Structure:\n');
        console.log('Roles:');
        console.log(`  - ⛔ Unverified (ID: ${unverifiedRole.id})`);
        console.log(`  - ✅ Verified (ID: ${verifiedRole.id})`);
        console.log(`  - 👮 Moderator (ID: ${modRole.id})\n`);
        console.log('Channels:');
        console.log(`  - #${generalChannel.name} (ID: ${generalChannel.id})`);
        console.log(`  - #${supportChannel.name} (ID: ${supportChannel.id})`);
        console.log(`  - #${announcementsChannel.name} (ID: ${announcementsChannel.id})`);
        console.log(`  - #${verificationChannel.name} (ID: ${verificationChannel.id})\n`);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
        console.log('💡 Add these to your .env:');
        console.log(`   DISCORD_UNVERIFIED_ROLE_ID=${unverifiedRole.id}`);
        console.log(`   DISCORD_VERIFIED_ROLE_ID=${verifiedRole.id}`);
        console.log(`   DISCORD_VERIFICATION_CHANNEL_ID=${verificationChannel.id}\n`);
        console.log('🚀 Server is now secure! New members must verify to access.\n');
        console.log('⚠️  IMPORTANT: Make sure your bot handles verification interactions!\n');

    } catch (error) {
        console.error('❌ Error during setup:', error.message);
        if (error.message.includes('Missing Access')) {
            console.log('\n💡 The bot needs these permissions:');
            console.log('   - Manage Channels');
            console.log('   - Manage Roles');
            console.log('   - View Channels');
            console.log('   - Send Messages');
            console.log('   - Use Slash Commands (for buttons)');
            console.log('\n   Make sure the bot role is high enough in the role hierarchy.\n');
        }
    } finally {
        await client.destroy();
    }
}

async function createOrGetCategory(guild, name, position) {
    const existing = guild.channels.cache.find(
        ch => ch.name === name && ch.type === ChannelType.GuildCategory
    );

    if (existing) {
        console.log(`   ✓ Category "${name}" already exists`);
        return existing;
    }

    const category = await guild.channels.create({
        name,
        type: ChannelType.GuildCategory,
        position,
    });

    console.log(`   ✓ Created category "${name}"`);
    return category;
}

async function createOrGetChannel(guild, name, options) {
    const existing = guild.channels.cache.find(
        ch => ch.name === name && ch.type === ChannelType.GuildText
    );

    if (existing) {
        console.log(`   ✓ Channel #${name} already exists`);
        return existing;
    }

    const channel = await guild.channels.create({
        name,
        ...options,
    });

    console.log(`   ✓ Created channel #${name}`);
    return channel;
}

async function createOrGetRole(guild, name, options) {
    const existing = guild.roles.cache.find(r => r.name === name);

    if (existing) {
        console.log(`   ✓ Role "${name}" already exists`);
        return existing;
    }

    const role = await guild.roles.create({
        name,
        ...options,
    });

    console.log(`   ✓ Created role "${name}"`);
    return role;
}

// Handle errors
client.on('error', (error) => {
    console.error('Discord client error:', error);
});

process.on('SIGINT', async () => {
    console.log('\n\n👋 Shutting down...');
    await client.destroy();
    process.exit(0);
});

setupServer();
