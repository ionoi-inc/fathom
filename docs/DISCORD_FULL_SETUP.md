# Complete Discord Server Setup Guide

This guide will help you set up a fully automated Discord server with Fathom bot acting as concierge, moderator, and representative.

## Quick Start

### 1. Get Your Server ID

```bash
cd backend
npm run setup:discord
```

This will show you all servers your bot is in and their IDs.

### 2. Configure Environment Variables

Add to `backend/.env`:

```bash
DISCORD_BOT_TOKEN=your_bot_token_here
DISCORD_SERVER_ID=your_server_id_here
DISCORD_SETUP_SERVER=true  # Set to true to auto-setup server structure on first run
```

### 3. Start the Backend

```bash
npm run dev
```

The bot will:
- Connect to your server
- Set up channels, roles, and permissions (if `DISCORD_SETUP_SERVER=true`)
- Start acting as concierge and moderator

## Server Structure

When `DISCORD_SETUP_SERVER=true`, the bot automatically creates:

### Categories
- **📋 MAIN** - General discussion channels
- **🛡️ MODERATION** - Moderation and verification

### Channels
- `#general` - Main discussion channel (everyone can chat)
- `#support` - Support channel (verified users only)
- `#announcements` - Announcements (read-only for members)
- `#verify` - Verification channel

### Roles
- **Member** - Default role for all users
- **✅ Verified** - Verified users (can access support)
- **Moderator** - Moderation permissions

## Bot Features

### Concierge Mode
The bot automatically responds to messages in general channels (30% response rate to avoid spam). It can:
- Answer questions about Fathom
- Help users with general questions
- Act as your representative

### Moderation Commands
Moderators can use:
- `!warn <user> <reason>` - Warn a user
- `!kick <user> <reason>` - Kick a user
- `!ban <user> <reason>` - Ban a user
- `!timeout <user> <minutes> <reason>` - Timeout a user
- `!purge <amount>` - Delete messages

### General Commands
- `!help` - Show all commands
- `!status` - System status
- `!verify` - Verify yourself

### Auto-Moderation
- **Spam Detection**: Automatically times out users who spam (5+ messages in 10 seconds)
- **Auto-Warning**: After 3 warnings, users are automatically timed out

## Manual Server Setup

If you prefer to set up the server manually:

1. Create the channels and roles as described above
2. Set permissions:
   - `#general`: Everyone can read/write
   - `#support`: Everyone can read, verified can write
   - `#announcements`: Everyone can read, moderators can write
   - `#verify`: Everyone can read/write

3. Update your `.env` with channel/role IDs:
```bash
DISCORD_VERIFICATION_CHANNEL_ID=channel_id_here
DISCORD_VERIFIED_ROLE_ID=role_id_here
```

## API Endpoints

### Setup Server Structure
```bash
POST /api/discord/setup-server
```

This will create all channels, roles, and set up permissions.

### Get Server Info
```bash
GET /api/discord/setup
```

Returns all servers the bot is in with their structure.

## Configuration Options

In `backend/src/index.ts`, you can customize:

```typescript
discordBot.initialize({
    token: process.env.DISCORD_BOT_TOKEN,
    serverId: process.env.DISCORD_SERVER_ID,
    autoRespond: true,
    conciergeMode: true,  // Enable concierge mode
    persona: 'ARCHITECT', // 'ARCHITECT' or 'HUNTER'
}, setupServer);
```

## Troubleshooting

### Bot not responding
- Check that `conciergeMode: true` is set
- Verify bot has "Send Messages" permission
- Check bot is in the correct channels

### Moderation commands not working
- Ensure user has moderator role
- Check bot has necessary permissions (Kick, Ban, Moderate Members)

### Server setup failed
- Ensure bot has "Manage Channels" and "Manage Roles" permissions
- Check bot role is high enough in hierarchy

## Security Notes

- Bot automatically detects and handles spam
- Warnings are tracked per user
- All moderation actions are logged
- Verification system prevents unauthorized access to support channels

