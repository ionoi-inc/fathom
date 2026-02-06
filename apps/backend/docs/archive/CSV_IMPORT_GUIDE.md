# CSV Import Scripts Guide

These scripts parse CSV files exported from Basescan (or similar) and import the extracted data into Supabase tables. **They do NOT upload the CSV file itself** - they extract the relevant fields and insert them into the proper database tables.

## Prerequisites

1. Install dependencies:
```powershell
cd backend
npm install
```

2. Ensure your `.env` or `.env.local` has:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SECRET_KEY` (or `SUPABASE_PUBLISHABLE_KEY`)
   - `NEYNAR_API_KEY` (optional, for FID lookups)
   - `BASE_RPC_URL` (optional, for price lookups)

## CSV Import Scripts

### 1. NFT Mints Import

**Usage:**
```powershell
cd backend
npm run import:nft-mints-csv -- <path-to-csv-file>
```

**Example:**
```powershell
npm run import:nft-mints-csv -- ./data/nft-mints.csv
```

**What it does:**
- Reads CSV file with NFT mint transaction data
- Extracts: tx_hash, block_number, minter_address, quantity, fathom_amount, timestamp
- Looks up FID/username for each minter
- Gets FATHOM price (current price as approximation)
- Inserts into `nft_mints` table
- Skips duplicates (based on tx_hash)

**Expected CSV Columns** (flexible - tries common variations):
- `TxHash` or `Transaction Hash` or `tx_hash` or `hash` or `Hash`
- `Block` or `Block Number` or `block_number` or `BlockNumber`
- `From` or `From Address` or `minter` or `minter_address` or `Minter`
- `Quantity` or `quantity` or `Amount` or `amount`
- `FATHOM Amount` or `fathom_amount` or `Amount (FATHOM)` or `Value` or `value`
- `DateTime` or `Timestamp` or `timestamp` or `Time` or `Date`

### 2. Faucet Claims Import

**Usage:**
```powershell
cd backend
npm run import:faucet-csv -- <path-to-csv-file>
```

**Example:**
```powershell
npm run import:faucet-csv -- ./data/faucet-claims.csv
```

**What it does:**
- Reads CSV file with faucet claim transaction data
- Extracts: tx_hash, wallet_address, claim_amount, eth_amount, timestamp
- Looks up FID/username for each claimer
- Inserts into `faucet_claims` table
- Skips duplicates (based on tx_hash)

**Expected CSV Columns** (flexible - tries common variations):
- `TxHash` or `Transaction Hash` or `tx_hash` or `hash` or `Hash`
- `From` or `From Address` or `claimer` or `wallet_address` or `Wallet` or `Address`
- `FATHOM Amount` or `claim_amount` or `Amount` or `amount` or `Token Amount`
- `ETH Amount` or `eth_amount` or `ETH` or `Value` or `value`
- `DateTime` or `Timestamp` or `timestamp` or `Time` or `Date`

### 3. Fee Burns Import

**Usage:**
```powershell
cd backend
npm run import:fee-burns-csv -- <path-to-csv-file>
```

**Example:**
```powershell
npm run import:fee-burns-csv -- ./data/fee-burns.csv
```

**What it does:**
- Reads CSV file with fee burn transaction data
- Extracts: timestamp, weth_claimed, weth_for_burn, fathom_burned, usd_value, claim_tx_hash, swap_tx_hash, burn_tx_hash
- Inserts into `fee_burns` table
- Skips duplicates (based on burn_tx_hash)

**Expected CSV Columns** (flexible - tries common variations):
- `DateTime` or `Timestamp` or `timestamp` or `Time` or `Date`
- `WETH Claimed` or `weth_claimed` or `WETH` or `Claimed`
- `WETH for Burn` or `weth_for_burn` or `WETH Burn` or `To Burn`
- `FATHOM Burned` or `fathom_burned` or `FATHOM` or `Burned`
- `USD Value` or `usd_value` or `Value (USD)` or `USD`
- `Claim Tx Hash` or `claim_tx_hash` or `Claim Hash` or `Claim`
- `Swap Tx Hash` or `swap_tx_hash` or `Swap Hash` or `Swap`
- `Burn Tx Hash` or `burn_tx_hash` or `Burn Hash` or `Burn`

## How to Export CSV from Basescan

1. Go to the contract address on Basescan
2. Click on "Events" or "Transactions" tab
3. Use the export/filter options to get the transactions you need
4. Export as CSV
5. Save the CSV file
6. Run the appropriate import script

## Features

- **Flexible Column Mapping**: Scripts try multiple common column name variations
- **Duplicate Detection**: Automatically skips rows that already exist (based on tx_hash)
- **FID Lookup**: Automatically looks up Farcaster FID/username for addresses (if Neynar API key is set)
- **Batch Processing**: Processes data in batches to avoid rate limits
- **Error Handling**: Continues processing even if some rows fail
- **Progress Tracking**: Shows progress and summary at the end

## Notes

- Scripts parse and extract data from CSV - they do NOT upload the CSV file itself
- Missing optional fields (like FID, price) won't cause failures
- Timestamps are parsed flexibly - supports various date formats
- All amounts are converted from strings to numbers (handles commas, etc.)
- Scripts show detailed progress and skip already-imported transactions
