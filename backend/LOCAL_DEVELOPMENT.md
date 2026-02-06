# Local Development Guide

## Running Backend Locally (While Production is Active)

This guide helps you safely run the Fathom backend locally without interfering with production.

## Quick Start

1. **Copy example config:**
   ```bash
   cp .env.local.example .env.local
   ```

2. **Edit `.env.local` with your local/test credentials**

3. **Start the backend:**
   ```bash
   npm run dev
   # or
   npm run start
   ```

4. **Verify it's using local config:**
   - Should show: `[FATHOM] DiscordBot disabled`
   - Should show: `[FATHOM] TelegramBot disabled`
   - Should show: `[FATHOM] ElizaOS agents enabled` (if you enabled it)
   - Port should be `5101` (or your PORT env var)

## Environment Variable Priority

The backend loads environment variables in this order:

1. `.env.local` (highest priority - **this is what you should use for local dev**)
2. `.env` (lower priority - shared config)
3. System environment variables

**Always use `.env.local` for local development** - it won't be committed to git.

## What Gets Disabled by Default in Development

When `NODE_ENV=development` (or not set to `production`), these are disabled unless explicitly enabled:

- ❌ Discord Bot (`ENABLE_DISCORD_BOT=false`)
- ❌ Telegram Bot (`ENABLE_TELEGRAM_BOT=false`)
- ❌ Staking Distributor (`ENABLE_STAKING_DISTRIBUTOR=false`)
- ❌ Fee Claim Scheduler (`ENABLE_FEE_CLAIM_SCHEDULER=false`)
- ❌ Paper Trading (`ENABLE_PAPER_TRADING=false`)
- ❌ Fathom Monitor (`ENABLE_FATHOM_MONITOR=false`)
- ❌ MCAP Threshold (`ENABLE_MCAP_THRESHOLD=false`)

## What You Need for Chat to Work Locally

**Minimum required for chat/ElizaOS:**

```bash
NODE_ENV=development
ENABLE_ELIZA=true
OPENAI_API_KEY=your-key-here
NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
SUPABASE_SECRET_KEY=your-secret-key
PORT=5101  # or any port you want
```

That's it! Chat will work with just these settings.

## Safety Checklist

Before starting local backend:

- [ ] Using `.env.local` (not `.env` which might have production values)
- [ ] `NODE_ENV=development` is set
- [ ] Bots are disabled (`ENABLE_DISCORD_BOT=false`, `ENABLE_TELEGRAM_BOT=false`)
- [ ] Automated services are disabled (schedulers, etc.)
- [ ] Using test/development API keys (not production)
- [ ] Using test/development database (or your own Supabase project)
- [ ] Using test wallets/private keys (NEVER production keys!)
- [ ] Port is set to something other than production (`PORT=5101`)

## Testing Specific Features

If you want to test a specific feature locally:

```bash
# Test Discord bot locally (be careful - don't interfere with production!)
ENABLE_DISCORD_BOT=true
DISCORD_BOT_TOKEN=your-test-token
DISCORD_SERVER_ID=your-test-server-id

# Test Telegram bot locally
ENABLE_TELEGRAM_BOT=true
TELEGRAM_BOT_TOKEN=your-test-token

# Test paper trading locally
ENABLE_PAPER_TRADING=true
```

## Port Conflicts

If port 5101 is already in use (by production or another service):

```bash
PORT=5102 npm run dev
```

Then update your streaming-dashboard `.env.local`:
```bash
VITE_API_ENDPOINT=http://localhost:5102
VITE_WS_ENDPOINT=ws://localhost:5102
```

## Connecting Streaming Dashboard

After starting local backend, update `streaming-dashboard/.env.local`:

```bash
VITE_API_ENDPOINT=http://localhost:5101
VITE_WS_ENDPOINT=ws://localhost:5101
```

Then restart the streaming-dashboard dev server.

## Troubleshooting

**Backend won't start:**
- Check if port is already in use: `netstat -an | grep 5101`
- Check `.env.local` has required values (OPENAI_API_KEY, SUPABASE_URL, etc.)

**Chat not working:**
- Verify `ENABLE_ELIZA=true` in `.env.local`
- Check ElizaOS logs for initialization errors
- Verify OpenAI API key is valid

**Bots interfering with production:**
- Make sure `ENABLE_DISCORD_BOT=false` and `ENABLE_TELEGRAM_BOT=false` in `.env.local`
- Check console logs on startup - should say "disabled"

**CORS errors:**
- Backend CORS is configured to allow `http://localhost:5173` (Vite default)
- If using different port, update `backend/src/index.ts` CORS config

## Verifying Local Setup

After starting, check logs for:

```
[FATHOM] DiscordBot disabled (set ENABLE_DISCORD_BOT=true to enable)
[FATHOM] TelegramBot disabled (set ENABLE_TELEGRAM_BOT=true to enable)
[FATHOM] ElizaOS agents initialized
[FATHOM] Server listening on port 5101
```

If you see bots starting, check your `.env.local` file!
