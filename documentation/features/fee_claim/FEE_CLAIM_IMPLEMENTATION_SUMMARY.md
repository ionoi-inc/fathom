# Fee Claim and Burn Implementation Summary

## What Was Built

An automated system that runs every 4 hours to:
1. Claim LP fees (WETH) from your Uniswap V3 position on Base
2. Swap 33% of the fees to FATHOM tokens
3. Burn the FATHOM by sending to the dead address
4. Announce the burn on Farcaster, Telegram, and Discord

## Files Created

### Core Services
1. **`backend/src/services/FeeClaimBurner.ts`**
   - Handles claiming, swapping, and burning
   - Interacts with Uniswap V3 contracts
   - Tracks history in JSON file

2. **`backend/src/services/FeeClaimScheduler.ts`**
   - Runs the burn cycle every 4 hours
   - Coordinates social media announcements
   - Provides manual trigger capability

### Documentation
3. **`FEE_CLAIM_BURN_GUIDE.md`**
   - Complete setup and usage guide
   - Troubleshooting tips
   - API documentation

4. **`backend/.env.example.feeclaim`**
   - Example environment variables
   - Configuration template

5. **`FEE_CLAIM_IMPLEMENTATION_SUMMARY.md`**
   - This file - overview of what was built

## Integration Points

### Backend Integration (`backend/src/index.ts`)
- Added scheduler initialization after bot setup
- Added two API endpoints:
  - `GET /api/fee-claim/status` - Check scheduler status
  - `POST /api/fee-claim/trigger` - Manually trigger burn
- Added graceful shutdown for scheduler

### Social Media Integration
- **Farcaster**: Uses existing `FarcasterBot.cast()` method
- **Telegram**: Uses existing `TelegramBot.sendMessage()` method
- **Discord**: Uses existing `DiscordService.sendMessage()` method

## Configuration Required

### Required Environment Variables
```bash
RETAKE_PRIVATE_KEY=your_wallet_private_key
FEE_CLAIM_POSITION_TOKEN_ID=12345
```

### Optional Environment Variables
```bash
FEE_CLAIM_BURN_PERCENTAGE=33
TELEGRAM_ANNOUNCEMENT_CHAT_ID=-1001234567890
DISCORD_ANNOUNCEMENT_CHANNEL_ID=1234567890123456789
```

## How It Works

### Automatic Operation
1. Scheduler starts when backend starts
2. Runs immediately, then every 4 hours
3. Each cycle:
   - Checks for pending fees
   - Claims all WETH fees
   - Calculates 33% for burn
   - Swaps WETH → FATHOM
   - Burns FATHOM
   - Announces on all channels

### Manual Operation
```bash
# Trigger burn manually
curl -X POST http://localhost:5101/api/fee-claim/trigger

# Check status
curl http://localhost:5101/api/fee-claim/status
```

## Data Storage

Burn history stored in: `data/fee-claim-burns.json`

Example record:
```json
{
  "timestamp": 1704067200000,
  "wethClaimed": "100000000000000000",
  "wethForBurn": "33000000000000000",
  "fathomBurned": "123456789000000000000000",
  "claimTxHash": "0x...",
  "swapTxHash": "0x...",
  "burnTxHash": "0x..."
}
```

## Contract Interactions

### Uniswap V3 Position Manager
- **Address**: `0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1`
- **Method**: `collect()` - Claims fees from NFT position

### Uniswap V3 Swap Router
- **Address**: `0x2626664c2603336E57B271c5C0b26F421741e481`
- **Method**: `exactInputSingle()` - Swaps WETH → FATHOM

### FATHOM Token
- **Address**: `0x945320509683cfc75190684a8d258e8711353b07`
- **Method**: `transfer()` - Sends tokens to burn address

### Burn Address
- **Address**: `0x000000000000000000000000000000000000dEaD`

## Security Considerations

1. **Separate Wallet**: Uses `RETAKE_PRIVATE_KEY` (not main treasury)
2. **Minimal Funds**: Only needs gas money
3. **Audit Trail**: Complete transaction history
4. **Read-Only Main**: Never touches main Fathom wallet

## Future Enhancements

When staking is ready:
- Split remaining 67% to staking rewards
- Implement the full distribution model
- Add staking contract calls

Other improvements:
- Variable burn percentage based on fee volume
- Slippage protection for swaps
- Emergency pause functionality
- Multi-pool support

## Testing the System

### 1. Configure Environment
Add required variables to `backend/.env`

### 2. Start Backend
```bash
cd backend
npm run dev
```

Look for:
```
[FATHOM] Fee Claim Scheduler initialized and started
[FATHOM]   Position Token ID: 12345
[FATHOM]   Burn Percentage: 33%
[FATHOM]   Running every 4 hours
```

### 3. Manual Test (Optional)
```bash
curl -X POST http://localhost:5101/api/fee-claim/trigger
```

### 4. Monitor Logs
Watch for cycle execution:
```
[FeeClaimScheduler] Starting burn cycle...
[FeeClaimBurner] Claiming LP fees...
[FeeClaimBurner] Swapping WETH → FATHOM...
[FeeClaimBurner] Burning FATHOM...
[FeeClaimScheduler] ✅ Announced on Farcaster
```

## Announcement Format

Social media posts will look like:
```
🔥 BURN COMPLETE 🔥

Claimed 0.033000 WETH from LP fees
Burned 123456.78 FATHOM (33%)

Burn tx: https://basescan.org/tx/0x...

#Fathom #Burn #DeFi
```

## Next Steps

1. **Deploy**: Add environment variables to production
2. **Monitor**: Watch first few cycles in logs
3. **Verify**: Check burn transactions on BaseScan
4. **Adjust**: Tune burn percentage if needed
5. **Expand**: Add staking distribution when ready

## Questions or Issues?

See `FEE_CLAIM_BURN_GUIDE.md` for detailed troubleshooting.

## Summary

You now have a fully automated fee claim and burn system that:
- ✅ Runs every 4 hours automatically
- ✅ Claims LP fees from Uniswap V3
- ✅ Burns 33% of fees as FATHOM
- ✅ Announces burns on all social channels
- ✅ Tracks complete history
- ✅ Provides manual trigger API
- ✅ Integrates with existing bot infrastructure

Just add the environment variables and start the backend - it will handle everything else!
