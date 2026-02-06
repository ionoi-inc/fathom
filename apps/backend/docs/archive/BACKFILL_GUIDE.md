# Backfill Scripts Guide

## Contract Addresses

### 1. NFT MINT Contract
- **Address**: `0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E`
- **Event**: `Minted(address indexed minter, uint256 quantity, uint256 totalPrice)`
- **Deployment Date**: 2026-01-05
- **Find Deployment Block**: https://basescan.org/address/0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E
  - Click on "Contract Creation" transaction
  - Note the block number

### 2. FAUCET Contract
- **Address**: `0x0E7Bb36b5E846344451c74662480A5083625Ea18`
- **Event**: `Claimed(address indexed claimer, uint256 amount, uint256 ethAmount, uint256 timestamp)`
- **Deployment Date**: 2026-01-08
- **Find Deployment Block**: https://basescan.org/address/0x0E7Bb36b5E846344451c74662480A5083625Ea18
  - Click on "Contract Creation" transaction
  - Note the block number

### 3. LP Fees (Uniswap Position Manager)
- **Address**: `0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1`
- **Event**: `Collect(uint256 indexed tokenId, address recipient, uint256 amount0, uint256 amount1)`
- **Note**: This is the Uniswap V3 Position Manager contract (not deployed by us)
- **Find Starting Block**: Use the block when you first created your LP position

## How to Run Backfill Scripts

### Prerequisites
1. Make sure you're in the `backend` directory
2. Ensure `.env.local` or `.env` has:
   - `BASE_RPC_URL` (or it defaults to mainnet.base.org)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SECRET_KEY` (or `SUPABASE_PUBLISHABLE_KEY`)
   - `NEYNAR_API_KEY` (optional, for FID lookups)

### Running the Scripts

#### 1. NFT Mints Backfill
```powershell
cd backend
npm run backfill:nft-mints
```
- When prompted, enter the deployment block number (or press Enter for latest - 10000)
- Script will query all `Minted` events and save to `nft_mints` table

#### 2. Faucet Claims Backfill
```powershell
cd backend
npm run backfill:faucet-claims
```
- When prompted, enter the deployment block number (or press Enter for latest - 10000)
- Script will query all `Claimed` events and save to `faucet_claims` table

#### 3. LP Fees Backfill
```powershell
cd backend
npm run backfill:lp-fees
```
- When prompted:
  1. Enter starting block number (or press Enter for latest - 10000)
  2. Enter `CLANKER_POSITION_TOKEN_ID` (your Uniswap position NFT token ID)
- Script will query all `Collect` events for your position and save to `fee_burns` table

## Finding Deployment Blocks on Basescan

1. Go to the contract address on Basescan
2. Scroll down to "Contract Creation" section
3. Click on the transaction hash
4. Note the "Block" number
5. Use this as your starting block when running the backfill

## Notes

- Scripts skip events that already exist in the database (based on `tx_hash`)
- Scripts process events in batches to avoid rate limits
- FID lookups are done in bulk when possible (requires `NEYNAR_API_KEY`)
- All scripts show progress and summary at the end
