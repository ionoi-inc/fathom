# Development & Production Management Scripts

## Overview

Two interactive scripts for managing local development and production services:

1. **`dev-interactive.ps1`** - Interactive local development setup
2. **`manage-production.ps1`** - Remote production service management

## 1. Interactive Development Script (`npm run dev`)

**Purpose:** Start local development with interactive service configuration.

**What it does:**
- ✅ **Always enables ElizaOS** (required for chat)
- 🔧 **Interactive menu** to choose which bots/services to enable
- 🛡️ **Automatically disables production bots** if you enable local bots (prevents conflicts)
- 📋 **Shows configuration summary** before starting

**Usage:**
```bash
npm run dev
```

**Or directly:**
```bash
.\scripts\dev-interactive.ps1
```

### Features

- **Bots** (Discord, Telegram, Farcaster)
  - Choose which bots to enable locally
  - Automatically disables production bots to prevent conflicts

- **Automated Services** (Schedulers, Traders, Monitors)
  - Choose which services to enable
  - All disabled by default

- **Safety Checks**
  - Checks if production is running
  - Warns about conflicts
  - Optionally disables production bots automatically

## 2. Production Management Script (`npm run manage:production`)

**Purpose:** Remotely manage production services without running dev locally.

**What it does:**
- 📊 **View** current production configuration
- 🔧 **Toggle** bots and services on/off
- 🔄 **Restart** backend to apply changes
- 📋 **View** status and logs
- ⏸️ **Stop/Start** backend remotely

**Usage:**
```bash
npm run manage:production
```

**Or directly:**
```bash
.\scripts\manage-production.ps1
```

### Menu Options

1. **View current configuration** - See what's enabled/disabled
2. **Manage BOTS** - Toggle Discord, Telegram, Farcaster bots
3. **Manage AUTOMATED SERVICES** - Toggle schedulers, traders, monitors
4. **Toggle ElizaOS** - Enable/disable ElizaOS
5. **Restart backend** - Apply changes (requires restart)
6. **View backend status/logs** - Check if running, view logs
7. **Stop backend** - Stop production backend
8. **Start backend** - Start production backend

## Workflow Examples

### Example 1: Local Development with Chat Only

```bash
# Start interactive dev
npm run dev

# Choose:
# - ElizaOS: ✅ (always enabled)
# - Bots: ❌ All disabled
# - Automated services: ❌ All disabled

# Result: Local backend runs with only ElizaOS, perfect for chat testing
```

### Example 2: Local Development with Discord Bot

```bash
# Start interactive dev
npm run dev

# Choose:
# - ElizaOS: ✅ (always enabled)
# - Discord Bot: ✅ Enabled
# - Telegram/Farcaster: ❌ Disabled
# - When asked: ✅ Yes, disable production bots

# Result:
# - Production Discord bot stops
# - Local Discord bot runs
# - Chat works via ElizaOS
```

### Example 3: Remote Management - Disable All Bots

```bash
# Start remote management
npm run manage:production

# Choose:
# 2. Manage BOTS
# 4. Toggle ALL bots
# n (disable all)

# 5. Restart backend (apply changes)

# Result: All production bots disabled, backend restarted
```

### Example 4: Remote Management - Enable Fee Scheduler

```bash
# Start remote management
npm run manage:production

# Choose:
# 3. Manage AUTOMATED SERVICES
# 2. Fee Claim Scheduler
# y (enable)

# 5. Restart backend (apply changes)

# Result: Fee Claim Scheduler enabled on production
```

## Key Differences from Old Script

### Old `npm run dev`:
- ❌ Disabled ElizaOS (confusing!)
- ❌ Hard-coded all services to `false`
- ❌ No interaction
- ❌ Didn't check production status

### New `npm run dev`:
- ✅ **ElizaOS always enabled** (required for chat)
- ✅ **Interactive menu** to choose services
- ✅ **Checks production** and offers to disable bots
- ✅ **Configuration summary** before starting
- ✅ **Clear feedback** on what's enabled/disabled

## Safety Features

1. **Conflict Prevention**
   - Checks if production is running
   - Warns if you enable bots locally while production is active
   - Optionally disables production bots automatically

2. **No Accidental Changes**
   - Interactive prompts for all changes
   - Confirmation for dangerous operations (stop/restart)
   - Shows current config before changes

3. **Remote Management Safety**
   - Changes are made to `.env.production` on server
   - Requires explicit restart to apply
   - Can view status/logs before making changes

## Configuration Files

- **Local:** `.env.local` (loaded by dev script)
- **Production:** `/var/www/fathom/backend/.env.production` (managed remotely)

## Troubleshooting

**"Failed to connect to production server"**
- Check SSH access: `ssh root@fathomtheabyss.xyz`
- Verify server is accessible

**"Bots responding twice"**
- Production bots are still enabled
- Use `npm run manage:production` to disable production bots
- Or ensure production is stopped before enabling local bots

**"Changes not applied"**
- Environment variable changes require backend restart
- Use menu option 5 in `manage-production.ps1` to restart

## Environment Variables Reference

### Bots
- `ENABLE_DISCORD_BOT=true/false`
- `ENABLE_TELEGRAM_BOT=true/false`
- `ENABLE_FARCASTER_BOT=true/false`

### Automated Services
- `ENABLE_STAKING_DISTRIBUTOR=true/false`
- `ENABLE_FEE_CLAIM_SCHEDULER=true/false`
- `ENABLE_PAPER_TRADING=true/false`
- `ENABLE_FATHOM_MONITOR=true/false`
- `ENABLE_MCAP_THRESHOLD=true/false`
- `ENABLE_FAUCET_REFILL=true/false`

### Core
- `ENABLE_ELIZA=true/false` (required for chat)
