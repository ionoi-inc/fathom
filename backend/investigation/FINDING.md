# CRITICAL FINDING

## Problem

**Fathom wallet (`0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`) has received NO WETH transfers.**

## What Should Happen (FeeClaimBurner flow):

1. **RETAKE wallet** claims LP fees → receives WETH
2. **FeeClaimBurner.claimAndBurn()** checks MCAP thresholds
3. **If thresholds met:**
   - Swap WETH → FATHOM (burn portion)
   - Burn FATHOM
   - **Transfer WETH from RETAKE to Fathom wallet** (`distributeToStaking()`)
   - Fathom wallet calls `distributeFeesWETH()` on staking contract
4. **If thresholds NOT met:**
   - Keep 100% WETH in RETAKE wallet

## What's Actually Happening:

- Fathom wallet: **NO WETH received** ❌
- This means `distributeToStaking()` is NOT running
- Either:
  1. `FeeClaimBurner.claimAndBurn()` isn't being called at all
  2. MCAP thresholds NOT met (keeping WETH in RETAKE)
  3. Flow is failing before `distributeToStaking()` is called

## Next Steps:

1. Check **RETAKE wallet** transactions - is it claiming fees?
2. Check backend logs - is FeeClaimBurner running?
3. Check MCAP thresholds - are they being met?
4. Check if `claimAndBurn()` is being called by scheduler
