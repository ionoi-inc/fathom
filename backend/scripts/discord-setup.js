/**
 * Discord Bot Setup Script
 *
 * This script helps you:
 * 1. Get your Discord server ID
 * 2. Verify bot token
 * 3. List all servers the bot is in
 * 4. Generate invite URL
 *
 * Usage: node scripts/discord-setup.js
 */

require('dotenv').config();
const { Client, GatewayIntentBits } = require('discord.js');

const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;

if (!BOT_TOKEN) {
    console.error('❌ DISCORD_BOT_TOKEN not found in .env file');
    console.log('\n📝 Please add your bot token to backend/.env:');
    console.log('   DISCORD_BOT_TOKEN=your_bot_token_here\n');
    process.exit(1);
}

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
    ],
});

async function setup() {
    try {
        console.log('🔌 Connecting to Discord...\n');

        await client.login(BOT_TOKEN);

        console.log('✅ Bot connected successfully!');
        console.log(`🤖 Bot Username: ${client.user.tag}`);
        console.log(`🆔 Bot ID: ${client.user.id}\n`);

        // List all servers
        const guilds = client.guilds.cache;

        if (guilds.size === 0) {
            console.log('⚠️  Bot is not in any servers yet!\n');
            console.log('📋 To invite the bot to your server:');
            console.log(`   https://discord.com/api/oauth2/authorize?client_id=${client.user.id}&permissions=2048&scope=bot\n`);
            await client.destroy();
            return;
        }

        console.log(`📊 Bot is in ${guilds.size} server(s):\n`);

        guilds.forEach((guild, index) => {
            console.log(`${index + 1}. ${guild.name}`);
            console.log(`   Server ID: ${guild.id}`);
            console.log(`   Member Count: ${guild.memberCount}`);
            console.log(`   Owner: ${guild.ownerId ? guild.members.cache.get(guild.ownerId)?.user?.tag || 'Unknown' : 'Unknown'}`);
            console.log('');
        });

        // If only one server, suggest using it
        if (guilds.size === 1) {
            const serverId = guilds.first().id;
            console.log('💡 Suggested .env configuration:');
            console.log(`   DISCORD_SERVER_ID=${serverId}\n`);
        } else {
            console.log('💡 Copy the Server ID you want to use and add it to your .env file:');
            console.log('   DISCORD_SERVER_ID=your_server_id_here\n');
        }

        // Generate invite URL
        console.log('🔗 Invite URL (if you need to add bot to more servers):');
        console.log(`   https://discord.com/api/oauth2/authorize?client_id=${client.user.id}&permissions=2048&scope=bot\n`);

        // Test channels
        console.log(' channels in first server:');
        const firstGuild = guilds.first();
        const channels = firstGuild.channels.cache.filter(ch => ch.isTextBased());
        if (channels.size > 0) {
            channels.forEach((channel, index) => {
                if (index < 5) { // Show first 5 channels
                    console.log(`   - #${channel.name} (ID: ${channel.id})`);
                }
            });
            if (channels.size > 5) {
                console.log(`   ... and ${channels.size - 5} more channels`);
            }
        } else {
            console.log('   No text channels found');
        }

        console.log('\n✅ Setup complete! Add DISCORD_SERVER_ID to your .env file and restart the backend.\n');

    } catch (error) {
        console.error('❌ Error during setup:', error.message);
        if (error.message.includes('Invalid token')) {
            console.log('\n💡 Your bot token is invalid. Please check:');
            console.log('   1. Token is copied correctly from Discord Developer Portal');
            console.log('   2. Token is in backend/.env as DISCORD_BOT_TOKEN');
            console.log('   3. Bot application exists in Discord Developer Portal\n');
        }
    } finally {
        await client.destroy();
    }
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

setup();

