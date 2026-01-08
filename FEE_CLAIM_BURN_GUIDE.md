# Fee Claim and Burn Automation

Automated system for claiming LP fees from Uniswap V3 and burning a percentage of FATHOM tokens every 4 hours.

## Overview

The Fee Claim and Burn system:
1. Runs automatically every 4 hours
2. Claims accumulated LP fees (WETH) from your Uniswap V3 position
3. Swaps 33% (configurable) of the WETH to FATHOM tokens
4. Burns the FATHOM tokens by sending them to the burn address
5. Announces the burn on Farcaster, Telegram, and Discord

## Architecture

### Services

1. **FeeClaimBurner** (`backend/src/services/FeeClaimBurner.ts`)
   - Handles the core logic for claiming, swapping, and burning
   - Interacts with Uniswap V3 contracts on Base network
   - Tracks burn history in `data/fee-claim-burns.json`

2. **FeeClaimScheduler** (`backend/src/services/FeeClaimScheduler.ts`)
   - Manages the 4-hour automation schedule
   - Coordinates with social media bots for announcements
   - Provides manual trigger capability

## Setup

### Required Environment Variables

Add these to your `backend/.env` file:

```bash
# Fee Claim Configuration
RETAKE_PRIVATE_KEY=your_wallet_private_key_here
FEE_CLAIM_POSITION_TOKEN_ID=your_uniswap_v3_nft_position_id
FEE_CLAIM_BURN_PERCENTAGE=33  # Optional, defaults to 33%

# Social Media Announcements (Optional)
TELEGRAM_ANNOUNCEMENT_CHAT_ID=your_telegram_chat_id
DISCORD_ANNOUNCEMENT_CHANNEL_ID=your_discord_channel_id

# Base Network (Already configured)
BASE_RPC_URL=https://mainnet.base.org
```

### Finding Your Position Token ID

1. Go to [Uniswap V3 Positions](https://app.uniswap.org/#/pool)
2. Connect your wallet
3. Find your position
4. The token ID is in the URL or position details

### Security Note

The `RETAKE_PRIVATE_KEY` is used for a separate wallet that:
- Receives the LP fee claims
- Executes swaps and burns
- Should have minimal funds (only what's needed for gas)
- Is separate from your main Fathom treasury wallet

## Usage

### Automatic Operation

Once configured, the scheduler starts automatically when the backend starts:

```bash
cd backend
npm run dev
```

You'll see:
```
[FATHOM] Fee Claim Scheduler initialized and started
[FATHOM]   Position Token ID: 12345
[FATHOM]   Burn Percentage: 33%
[FATHOM]   Running every 4 hours
```

### Manual Trigger

You can manually trigger a burn cycle via the API:

```bash
# Trigger burn manually
curl -X POST http://localhost:5101/api/fee-claim/trigger

# Check scheduler status
curl http://localhost:5101/api/fee-claim/status
```

### API Endpoints

#### GET `/api/fee-claim/status`
Returns scheduler status and statistics:
```json
{
  "configured": true,
  "isRunning": true,
  "intervalHours": 4,
  "stats": {
    "totalBurns": 10,
    "totalWETHClaimed": "0.5",
    "totalWETHBurned": "0.165",
    "totalFathomBurned": "1234567.89",
    "burnPercentage": 33,
    "retakeWallet": "0x...",
    "positionTokenId": 12345,
    "recentBurns": [...]
  }
}
```

#### POST `/api/fee-claim/trigger`
Manually triggers a fee claim and burn cycle:
```json
{
  "success": true,
  "message": "Fee claim and burn completed successfully",
  "record": {
    "timestamp": 1704067200000,
    "wethClaimed": "100000000000000000",
    "wethForBurn": "33000000000000000",
    "fathomBurned": "123456789000000000000000",
    "claimTxHash": "0x...",
    "swapTxHash": "0x...",
    "burnTxHash": "0x..."
  }
}
```

## How It Works

### Step-by-Step Process

1. **Check Pending Fees** (every 4 hours)
   - Queries the Uniswap V3 Position Manager for pending fees
   - If no fees are pending, skips the cycle

2. **Claim LP Fees**
   - Calls `collect()` on the Uniswap V3 Position Manager
   - Claims all pending WETH fees to the RETAKE wallet

3. **Calculate Burn Amount**
   - Takes the configured percentage (default 33%) of claimed WETH
   - Example: If 0.1 WETH claimed, 0.033 WETH goes to burn

4. **Swap WETH → FATHOM**
   - Approves Uniswap V3 Swap Router
   - Swaps the burn amount of WETH for FATHOM tokens
   - Uses 1% fee tier pool

5. **Burn FATHOM**
   - Transfers FATHOM to burn address: `0x000000000000000000000000000000000000dEaD`
   - Records transaction hash

6. **Announce**
   - Posts burn announcement on Farcaster
   - Sends message to Telegram (if configured)
   - Posts in Discord announcement channel (if configured)

### Announcement Format

```
🔥 BURN COMPLETE 🔥

Claimed 0.033000 WETH from LP fees
Burned 123456.78 FATHOM (33%)

Burn tx: https://basescan.org/tx/0x...

#Fathom #Burn #DeFi
```

## Data Storage

Burn history is stored in `data/fee-claim-burns.json`:

```json
{
  "burns": [
    {
      "timestamp": 1704067200000,
      "wethClaimed": "100000000000000000",
      "wethForBurn": "33000000000000000",
      "fathomBurned": "123456789000000000000000",
      "claimTxHash": "0x...",
      "swapTxHash": "0x...",
      "burnTxHash": "0x..."
    }
  ]
}
```

The file keeps the last 100 burn records.

## Monitoring

### Logs

The scheduler logs all operations:
```
[FeeClaimScheduler] Starting burn cycle...
[FeeClaimBurner] Step 1: Claiming LP fees...
[FeeClaimBurner] Step 2: Swapping WETH → FATHOM...
[FeeClaimBurner] Step 3: Burning FATHOM tokens...
[FeeClaimScheduler] ✅ Announced on Farcaster
[FeeClaimScheduler] ✅ Announced on Telegram
[FeeClaimScheduler] ✅ Announced on Discord
[FeeClaimScheduler] Burn cycle completed successfully!
```

### Error Handling

If a burn cycle fails:
- Error is logged to console
- Failure announcement posted on Farcaster only (to avoid spam)
- Scheduler continues running for next cycle

## Troubleshooting

### Scheduler Not Starting

Check that required env vars are set:
```bash
# Should see this in logs:
[FATHOM] Fee Claim Scheduler initialized and started

# If not configured:
[FATHOM] Fee Claim Scheduler not configured
[FATHOM]   Required: FEE_CLAIM_POSITION_TOKEN_ID, RETAKE_PRIVATE_KEY
```

### No Announcements

Check bot configurations:
- Farcaster: `NEYNAR_API_KEY` and `NEYNAR_SIGNER_UUID`
- Telegram: `TELEGRAM_BOT_TOKEN` and `TELEGRAM_ANNOUNCEMENT_CHAT_ID`
- Discord: `DISCORD_BOT_TOKEN` and `DISCORD_ANNOUNCEMENT_CHANNEL_ID`

### Transaction Failures

Common issues:
- Insufficient gas in RETAKE wallet
- No pending fees to claim
- Pool liquidity too low for swap
- Incorrect Position Token ID

Check the logs for specific error messages.

## Future Enhancements

Planned features:
- [ ] Variable burn percentages based on fee amounts
- [ ] Split remaining fees to staking when ready
- [ ] Slippage protection for swaps
- [ ] Emergency pause functionality
- [ ] Multi-pool support
- [ ] Telegram/Discord commands for status checks

## Contract Addresses (Base)

- Uniswap V3 Position Manager: `0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1`
- Uniswap V3 Swap Router: `0x2626664c2603336E57B271c5C0b26F421741e481`
- WETH: `0x4200000000000000000000000000000000000006`
- FATHOM: `0x945320509683cfc75190684a8d258e8711353b07`
- Burn Address: `0x000000000000000000000000000000000000dEaD`

## Questions?

Contact the Fathom team on Discord or Telegram if you have questions or issues.
