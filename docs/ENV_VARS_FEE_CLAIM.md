# Environment Variables for Fee Claim & Distribution

This document lists all environment variables required for the automated fee claim, burn, and staking distribution system.

## Required Variables

### Fee Distribution Percentages

These control how claimed LP fees are split:

```bash
# Percentage of claimed fees to burn (default: 33)
FEE_CLAIM_BURN_PERCENTAGE=33

# Percentage of claimed fees to distribute to stakers (default: 33)
FEE_CLAIM_STAKING_PERCENTAGE=33

# Percentage of claimed fees to keep in treasury (default: 34)
# Note: This should equal 100 - (BURN_PERCENTAGE + STAKING_PERCENTAGE)
FEE_CLAIM_TREASURY_PERCENTAGE=34
```

**Important**: These percentages must add up to 100. The system uses:
- 1/3 (33%) for burn
- 1/3 (33%) for staking
- Remaining (34%) for treasury

### Wallet Configuration

```bash
# Private key for RETAKE wallet (used to claim LP fees from Uniswap)
# This wallet receives the WETH from LP fees
RETAKE_PRIVATE_KEY=0x...

# Private key for FATHOM wallet (used to interact with staking contract)
# This wallet transfers WETH to staking contract for distribution
FATHOM_EVM_PRIVATE_KEY=0x...
```

### Contract Addresses

```bash
# Staking contract address (where WETH rewards are distributed)
STAKING_CONTRACT_ADDRESS=0x...

# WETH token address on Base
WETH_ADDRESS=0x4200000000000000000000000000000000000006

# Uniswap V3 Position Manager address
UNISWAP_V3_POSITION_MANAGER=0x0000000000000000000000000000000000000000

# LP Position Token ID (the NFT token ID representing your LP position)
# Find this by running: node scripts/find-uniswap-positions.cjs
CLANKER_POSITION_TOKEN_ID=0
```

### Network Configuration

```bash
# Base RPC URL
BASE_RPC_URL=https://mainnet.base.org
# OR
RPC_URL=https://mainnet.base.org
```

### Optional: 0x API for Swaps

```bash
# 0x API key for WETH → FATHOM swaps (optional, but recommended)
OX_API_KEY=your_0x_api_key_here
```

## Example .env Configuration

```bash
# Fee Distribution (must add up to 100)
FEE_CLAIM_BURN_PERCENTAGE=33
FEE_CLAIM_STAKING_PERCENTAGE=33
FEE_CLAIM_TREASURY_PERCENTAGE=34

# Wallets
RETAKE_PRIVATE_KEY=0x1234567890abcdef...
FATHOM_EVM_PRIVATE_KEY=0xabcdef1234567890...

# Contracts
STAKING_CONTRACT_ADDRESS=0x...
WETH_ADDRESS=0x4200000000000000000000000000000000000006
UNISWAP_V3_POSITION_MANAGER=0x0000000000000000000000000000000000000000
CLANKER_POSITION_TOKEN_ID=123

# Network
BASE_RPC_URL=https://mainnet.base.org

# Optional
OX_API_KEY=your_key_here
```

## How It Works

1. **Claim Phase**: RETAKE wallet claims WETH fees from Uniswap V3 LP position
2. **MCAP Check**: System checks if MCAP thresholds are met ($25k+)
3. **If Thresholds Met**:
   - 33% WETH → Swapped to FATHOM → Burned
   - 33% WETH → Sent to staking contract → Distributed to stakers
   - 34% WETH → Kept in treasury
4. **If Thresholds NOT Met**:
   - 100% WETH → Kept in treasury (no burn, no staking distribution)

## Finding Your LP Position Token ID

To find your Uniswap V3 LP position token ID:

```bash
# Option 1: Use the find script
node scripts/find-uniswap-positions.cjs

# Option 2: Use the transaction hash script
node scripts/get-position-from-tx.cjs <transaction_hash>
```

Then set `CLANKER_POSITION_TOKEN_ID` to the returned token ID.
