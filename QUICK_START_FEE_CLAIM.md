# Quick Start: Fee Claim and Burn

## TL;DR
Automated system that claims LP fees every 4 hours, burns 33% as FATHOM, and announces it everywhere.

## Setup (5 minutes)

### 1. Add Environment Variables

Edit `backend/.env` and add:

```bash
# Required
RETAKE_PRIVATE_KEY=your_wallet_private_key_here
FEE_CLAIM_POSITION_TOKEN_ID=your_uniswap_position_id

# Optional (but recommended)
FEE_CLAIM_BURN_PERCENTAGE=33
TELEGRAM_ANNOUNCEMENT_CHAT_ID=your_telegram_chat_id
DISCORD_ANNOUNCEMENT_CHANNEL_ID=your_discord_channel_id
```

### 2. Start the Backend

```bash
cd backend
npm run dev
```

You should see:
```
[FATHOM] Fee Claim Scheduler initialized and started
[FATHOM]   Position Token ID: 12345
[FATHOM]   Burn Percentage: 33%
[FATHOM]   Running every 4 hours
```

### 3. Done!

That's it. The system will now:
- Run automatically every 4 hours
- Claim LP fees
- Burn 33% as FATHOM
- Announce on Farcaster, Telegram, Discord

## Manual Trigger (Optional)

Want to test it immediately?

```bash
curl -X POST http://localhost:5101/api/fee-claim/trigger
```

## Check Status

```bash
curl http://localhost:5101/api/fee-claim/status
```

## Finding Your Position Token ID

1. Go to https://app.uniswap.org/#/pool
2. Connect wallet
3. Click your position
4. The token ID is in the URL or position details

## Finding Channel IDs

### Telegram
1. Add your bot to a group/channel
2. Send a message
3. Visit: `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
4. Look for `"chat":{"id":-1001234567890}`

### Discord
1. Enable Developer Mode (User Settings → Advanced)
2. Right-click the channel
3. Click "Copy Channel ID"

## That's It!

The system is now running. Check the logs to see burn cycles happen every 4 hours.

## What Happens Each Cycle?

1. **Check fees** - Looks for pending WETH
2. **Claim** - Collects all fees to RETAKE wallet
3. **Calculate** - Takes 33% for burn
4. **Swap** - WETH → FATHOM on Uniswap
5. **Burn** - Sends FATHOM to burn address
6. **Announce** - Posts on all social channels

## Troubleshooting

**Not starting?**
- Check environment variables are set
- Make sure `RETAKE_PRIVATE_KEY` is valid
- Verify `FEE_CLAIM_POSITION_TOKEN_ID` is correct

**No announcements?**
- Check bot tokens are configured
- Verify channel IDs are correct
- Check bot permissions

**Need more help?**
See `FEE_CLAIM_BURN_GUIDE.md` for full documentation.
