# WETH Flow Investigation - Trace Manually on Basescan

## Key Addresses

- **RETAKE Wallet:** `0x407e95e25c5F8a8d9b5011505c259F640B3c5d89`
- **Fathom Wallet:** `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`
- **Staking Contract:** `0x933D048322066a8d3Bfce85cc23E03Bef3734f72`

## Start Here: RETAKE Wallet (where WETH originates)

**Token Transfers:**
https://basescan.org/address/0x407e95e25c5F8a8d9b5011505c259F640B3c5d89#tokentxns

**All Transactions:**
https://basescan.org/address/0x407e95e25c5F8a8d9b5011505c259F640B3c5d89#txns

## Check: Fathom Wallet (should receive WETH from RETAKE)

**Token Transfers:**
https://basescan.org/address/0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126#tokentxns

**All Transactions:**
https://basescan.org/address/0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126#txns

## Check: Staking Contract (distributions)

**Events (FeesDistributedWETH):**
https://basescan.org/address/0x933D048322066a8d3Bfce85cc23E03Bef3734f72#events
- Filter for "FeesDistributedWETH" events
- Shows: totalFees, toStakers, toTreasury, **toBurn**

**Internal Transactions (shows WETH sent to burn address):**
https://basescan.org/address/0x933D048322066a8d3Bfce85cc23E03Bef3734f72#internaltx

**Token Transfers:**
https://basescan.org/address/0x933D048322066a8d3Bfce85cc23E03Bef3734f72#tokentxns

## What to Look For

1. **RETAKE wallet** → Should show WETH coming in (LP fee claims)
2. **RETAKE wallet** → Should show WETH going out to Fathom wallet
3. **Fathom wallet** → Should show WETH going to staking contract
4. **Staking contract Events** → Look for "FeesDistributedWETH" events showing burn amounts
5. **Staking contract Internal Txns** → Shows WETH transfers to burn address (0x000...dEaD)
