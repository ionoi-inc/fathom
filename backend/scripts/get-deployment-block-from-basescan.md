# Deployment Block Reference (from Basescan)

## Staking Contract: 0x933D048322066a8d3Bfce85cc23E03Bef3734f72
- **Deployment Block**: 40768793
- **Deployment Date**: Jan 13, 2026 17:55:33 UTC
- **Found via**: Binary search in find-deployment-blocks.cjs script
- **Basescan**: https://basescan.org/address/0x933D048322066a8d3Bfce85cc23E03Bef3734f72

## Clanker Fee Locker: 0xF3622742b1E446D92e45E22923Ef11C2fcD55D68
- **Deployment Block**: 31526701
- **Deployment Date**: Jun 13, 2025 19:25:49 UTC
- **Found via**: Binary search in find-deployment-blocks.cjs script
- **Basescan**: https://basescan.org/address/0xF3622742b1E446D92e45E22923Ef11C2fcD55D68

## RETAKE Wallet: 0x407e95e25c5F8a8d9b5011505c259F640B3c5d89
- **First Transaction Block**: ~22000000 (approximation)
- **Note**: EOA (wallet), not a contract, so no specific deployment block
- **Basescan**: https://basescan.org/address/0x407e95e25c5F8a8d9b5011505c259F640B3c5d89

## Fathom Wallet (Treasury): 0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126
- **First Transaction Block**: ~22000000 (approximation)
- **Note**: EOA (wallet), not a contract, so no specific deployment block
- **Basescan**: https://basescan.org/address/0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126

## Recommended Minimum Block for Backfill

**Use block 40768793** (Staking Contract deployment) as the minimum block for:
- Fee Distributions (FeesDistributedWETH events) - starts when staking contract was deployed
- WETH Transfers related to staking - starts when staking contract was deployed

**For LP Fee Claims** (Collect events):
- These may have started earlier when Clanker Fee Locker was deployed (31526701)
- But since we're tracking fees for the RETAKE wallet, we can use 40768793 as minimum for most purposes

**Efficient Starting Block**: **40768793** (Staking Contract deployment)
- This is when the fee distribution system actually started
- Only need to scan ~124k blocks (40892608 - 40768793) instead of ~19M blocks
