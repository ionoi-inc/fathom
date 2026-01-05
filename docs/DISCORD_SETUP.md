# Discord Bot Setup Guide

This guide will help you set up your Discord bot and server programmatically.

## Quick Start: Getting Your Server ID

### Method 1: Enable Developer Mode (Easiest)

1. Open Discord
2. Go to **User Settings** (gear icon) → **Advanced**
3. Enable **Developer Mode**
4. Right-click on your server name → **Copy Server ID**

### Method 2: Using the Bot (Programmatic)

The bot can automatically detect and list servers it's in. See the setup script below.

## Step-by-Step Setup

### 1. Create a Discord Bot Application

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Click **New Application**
3. Name it (e.g., "Fathom Bot")
4. Go to **Bot** section
5. Click **Add Bot**
6. Under **Token**, click **Reset Token** and copy it
7. Save the token to your `.env` file as `DISCORD_BOT_TOKEN`

### 2. Configure Bot Permissions

In the **Bot** section, enable these permissions:
- ✅ Read Messages/View Channels
- ✅ Send Messages
- ✅ Read Message History
- ✅ Use Slash Commands (optional, for future)
- ✅ Embed Links
- ✅ Attach Files

### 3. Invite Bot to Server

Use this URL template (replace `CLIENT_ID` with your bot's Application ID):

```
https://discord.com/api/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=2048&scope=bot
```

Or use the setup script below which generates the invite URL automatically.

### 4. Get Server ID

Once the bot is in your server, use the setup script to get the server ID automatically.

## Automated Setup Script

Run the setup script to:
- Get your server ID automatically
- Verify bot connection
- Test bot functionality
- Generate invite URL

```bash
cd backend
npm run setup:discord
```

Or use the Node.js script directly (see `scripts/discord-setup.js`).

