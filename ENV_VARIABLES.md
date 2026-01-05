# Environment Variables Documentation

This document describes all environment variables needed for the Fathom project.

## Backend Configuration

### Basic Configuration
```bash
PORT=3001
RPC_URL=https://api.mainnet-beta.solana.com
```

### Farcaster / Neynar Configuration

Get your API key from [Neynar Developer Portal](https://dev.neynar.com)

```bash
# Required: Your Neynar API key
NEYNAR_API_KEY=your_neynar_api_key_here

# Required: Your Neynar wallet ID (created in developer portal)
NEYNAR_WALLET_ID=your_neynar_wallet_id_here

# Required: Your app's FID (Farcaster ID) - needed for creating signers
FARCASTER_APP_FID=0

# Required: 12-word mnemonic phrase for your app wallet
# This wallet will be used to sign Farcaster account registrations
FARCASTER_APP_MNEMONIC=your_twelve_word_mnemonic_phrase_here
```

### Discord Bot Configuration

Get your bot token from [Discord Developer Portal](https://discord.com/developers/applications)

```bash
# Required: Discord bot token
DISCORD_BOT_TOKEN=your_discord_bot_token_here

# Required: Discord server ID
# Option 1: Run setup script: npm run setup:discord
# Option 2: Enable Developer Mode > Right-click server > Copy Server ID
# Option 3: Use API endpoint: GET /api/discord/setup
DISCORD_SERVER_ID=your_discord_server_id_here

# Optional: Auto-setup server structure on startup
# Set to 'true' to automatically create channels, roles, and permissions
DISCORD_SETUP_SERVER=true

# Required for verification system (get from setup script output)
DISCORD_VERIFICATION_CHANNEL_ID=channel_id_here
DISCORD_VERIFIED_ROLE_ID=role_id_here
DISCORD_UNVERIFIED_ROLE_ID=role_id_here

# Optional: Minimum account age for verification (default: 3 days)
DISCORD_MIN_ACCOUNT_AGE_DAYS=3
```

**Quick Setup**: After adding your `DISCORD_BOT_TOKEN`, run:
```bash
cd backend
npm run setup:discord
```

This will automatically:
- Connect your bot
- List all servers the bot is in
- Show server IDs
- Generate invite URL if needed

**Full Server Setup**: Set `DISCORD_SETUP_SERVER=true` and restart the backend to automatically:
- Create organized channel structure
- Set up roles (Member, Verified, Moderator)
- Configure permissions
- Enable concierge and moderation features

### AI Service Keys

```bash
# Optional: Gemini API key (for Architect persona)
GEMINI_API_KEY=your_gemini_api_key_here

# Optional: OpenAI API key (for Hunter persona)
OPENAI_API_KEY=your_openai_api_key_here
```

## Frontend Configuration (Next.js)

```bash
# Optional: Site URL for metadata/OG images
NEXT_PUBLIC_SITE_URL=https://fathom.ai
```

## Setup Instructions

1. Copy this file to `.env` in the backend directory
2. Fill in all required values
3. For Farcaster setup:
   - Create account at https://dev.neynar.com
   - Create an app wallet in the developer portal
   - Get your API key and wallet ID
   - Use your app's FID and mnemonic
4. For Discord setup:
   - Create a bot application at https://discord.com/developers/applications
   - Generate a bot token
   - Invite bot to your server with appropriate permissions
   - Get your server ID from server settings

## Security Notes

- Never commit `.env` files to version control
- Keep mnemonic phrases secure and encrypted
- Rotate API keys regularly
- Use environment-specific configurations for production

