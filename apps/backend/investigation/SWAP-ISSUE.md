# CRITICAL ISSUE: 0x API Swap Failing

## Problem

**0x API swap is failing because the amount is too small.**

## Root Cause

From logs:
- WETH for burn: `0.000013020047691942` WETH (~$0.04)
- 0x API Error: `"no Route matched with those values"`
- This tiny amount (7.5% of a small LP fee claim) is below 0x API's minimum swap amount

## Flow Breakdown

1. ✅ **Claims working** - RETAKE wallet is claiming LP fees
2. ✅ **MCAP thresholds detected** - MCAP: $32,054, thresholds met
3. ✅ **Amounts calculated** - 7.5% for burn, 7.5% for staking, 85% for treasury
4. ❌ **Swap fails** - Amount too small (0.000013 WETH = ~$0.04)
5. ❌ **Flow stops** - Nothing gets distributed because swap throws error

## Current Behavior

When swap fails:
- Error is thrown: `0x API Failed: {"message":"no Route matched with those values"}`
- Entire `claimAndBurn()` function fails
- WETH stays in RETAKE wallet
- Nothing gets:
  - Burned
  - Distributed to staking
  - Sent to treasury

## Solution Options

1. **Skip swap if amount too small** - Accumulate small amounts, skip burn
2. **Continue flow even if swap fails** - Skip burn portion, still distribute to staking
3. **Minimum threshold** - Only run flow if amounts exceed minimums
4. **Use different swap** - Find alternative DEX aggregator for small amounts

## Impact

- **No distributions happening** - All WETH accumulating in RETAKE wallet
- **Stakers getting nothing** - Can't claim rewards because nothing distributed
- **Burn not happening** - But that's secondary to distribution issue
