# Fee Claim Scheduler Setup - Conversation Summary

## Problem
The automated fee claim/swap/burn scheduler was disabled because `CLANKER_POSITION_TOKEN_ID` was not set in the environment. The user wanted to:
1. Remove the .env requirement for the position token ID
2. Enable the scheduler
3. Add Supabase timer tracking so it only runs every 4 hours if it hasn't run yet
4. Hardcode the position token ID in the code

## What Was Done

### 1. Removed .env Requirement
- Changed `index.ts` to use a hardcoded constant `CLANKER_POSITION_TOKEN_ID_HARDCODED` (currently set to 0 as placeholder)
- The scheduler now always initializes if the hardcoded value is set
- Manual claim endpoints (`/api/fee-claim/test-swap-burn` and `/api/fee-claim/burn`) also use the hardcoded constant

### 2. Added Supabase Timer Tracking
- Modified `FeeClaimScheduler.start()` to be async
- Added `getLastBurnTime()` method that queries Supabase `fee_burns` table for the most recent burn timestamp
- Scheduler now checks if it's been 4+ hours since the last burn before running
- If less than 4 hours have passed, it schedules the next run for when 4 hours have elapsed

### 3. Fixed Scripts
- Updated `get-position-from-tx.cjs` to accept transaction hash as command-line argument instead of hardcoding it
- Created several scripts to find the position token ID (none successfully found it yet)

## Current Status

### What Works
- The `/api/fee-claim/test-swap-burn` endpoint works and successfully claims fees, swaps, and burns
- Supabase timer tracking is implemented and will prevent duplicate burns on server restarts
- The scheduler structure is in place

### What's Missing
- **The actual position token ID value** - Currently hardcoded as `0` in `index.ts` line ~1546
- The position token ID needs to be extracted from:
  - A successful Collect transaction from the RETAKE wallet, OR
  - The wallet's Uniswap V3 positions, OR
  - A transaction hash that created the LP position

### Key Files Modified
- `backend/src/index.ts` - Added hardcoded constant and Supabase timer check
- `backend/src/services/FeeClaimScheduler.ts` - Made `start()` async and added `getLastBurnTime()` method
- `backend/scripts/get-position-from-tx.cjs` - Now accepts transaction hash as argument

## Next Steps

1. **Find the position token ID** by:
   - Running a script to query Collect events from RETAKE wallet transactions
   - Or manually extracting it from a successful test-swap-burn transaction
   - Or finding the transaction that created the LP position

2. **Update the hardcoded value** in `index.ts`:
   ```typescript
   const CLANKER_POSITION_TOKEN_ID_HARDCODED = <actual_token_id>;
   ```

3. **Deploy** - Once the position token ID is set, the scheduler will automatically start and run every 4 hours (checking Supabase first)

## Important Notes

- The `claim-fees.cjs` script is for a **different** fee claiming system (fee distribution contract), NOT for Uniswap LP fees
- The Uniswap LP fee claiming uses `positionManager.collect()` which requires the position token ID
- The test-swap-burn endpoint is the working reference implementation
- The scheduler will not run until `CLANKER_POSITION_TOKEN_ID_HARDCODED` is set to a value > 0
