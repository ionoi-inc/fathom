# WETH Flow Investigation

**Date:** $(date)

## Key Addresses

- **RETAKE Wallet:** `0x407e95e25c5F8a8d9b5011505c259F640B3c5d89`
- **Fathom Wallet:** `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`
- **Staking Contract:** `0x933D048322066a8d3Bfce85cc23E03Bef3734f72`
- **Burn Address:** `0x000000000000000000000000000000000000dEaD`
- **WETH:** `0x4200000000000000000000000000000000000006`

## Current State (from last check)

- RETAKE Wallet: **0.016 WETH**
- Fathom Wallet: **0.0015 WETH**
- Staking Contract: **~0 WETH** (almost nothing)
- Burn Address: **3.597 WETH**

## Investigation Links

### Start Here: RETAKE Wallet Transactions
https://basescan.org/address/0x407e95e25c5F8a8d9b5011505c259F640B3c5d89#tokentxns

### Staking Contract Internal Transactions (shows WETH sent to burn address)
https://basescan.org/address/0x933D048322066a8d3Bfce85cc23E03Bef3734f72#internaltx

### Staking Contract Events (shows FeesDistributedWETH events)
https://basescan.org/address/0x933D048322066a8d3Bfce85cc23E03Bef3734f72#events

### Fathom Wallet Transactions (check if it received WETH from RETAKE)
https://basescan.org/address/0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126#tokentxns

## Flow to Check

1. RETAKE wallet claims LP fees → receives WETH
2. RETAKE wallet should send WETH to Fathom wallet
3. Fathom wallet should call `distributeFeesWETH()` on staking contract
4. Staking contract splits: 60% stakers, 25% treasury, 15% burn

## Issue

- Contract has 15% burn percentage set
- StakingFeeDistributor calls distributeFeesWETH() without setting burn to 0 first
- This causes 15% of each distribution to be burned as WETH
