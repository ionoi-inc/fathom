# WETH Flow Tracking - Execution Guide

## 🎯 Goal

Backfill all historical WETH flow data and generate comprehensive report showing:
- Where all WETH has gone
- If burns have been effective
- Where money has been distributed

## 📋 Execution Steps

### Step 1: Run Migration (Create Tables)

**Run migration SQL in Supabase:**
```bash
# Apply migration 030
psql -h [your-supabase-host] -U postgres -d postgres -f backend/supabase/migrations/030_add_weth_tracking_tables.sql
```

**OR via Supabase Dashboard:**
1. Go to Supabase Dashboard > SQL Editor
2. Open `backend/supabase/migrations/030_add_weth_tracking_tables.sql`
3. Run the SQL

**Tables Created:**
- `tracking_state` - Resume capability
- `fee_distributions` - FeesDistributedWETH events
- `weth_transfers` - All WETH transfers
- Updated `fee_burns` with new fields

### Step 2: Find Deployment Blocks

**Run script:**
```bash
cd backend
npx hardhat run scripts/find-deployment-blocks.cjs --network base
```

**Output:** `deployment-blocks.json` with actual deployment blocks

**What it does:**
- Finds when Staking Contract was deployed
- Finds first transaction for RETAKE wallet
- Finds first transaction for Fathom wallet
- Calculates minimum block to start from

### Step 3: Run Comprehensive Backfill

**Run script:**
```bash
cd backend
npx hardhat run scripts/backfill-weth-flow.cjs --network base
```

**What it does:**
1. **Backfills LP Fee Claims** (Collect events → fee_burns)
   - Queries Uniswap Position Manager for Collect events
   - Filters by RETAKE wallet as recipient
   - Saves to `fee_burns` table with `source='backfilled'`

2. **Backfills Fee Distributions** (FeesDistributedWETH events → fee_distributions)
   - Queries Staking Contract for distribution events
   - Saves breakdown: to_stakers, to_treasury, to_burn

3. **Backfills WETH Transfers** (Transfer events → weth_transfers)
   - Queries WETH contract for transfers
   - Filters by key addresses (RETAKE, Fathom, Staking, Burn)
   - Categorizes: claim, distribution, burn, transfer

4. **Updates Tracking State**
   - Saves last processed block per source
   - Enables resume capability

5. **Generates Report**
   - Creates `weth-flow-report.json`
   - Includes totals, balances, summaries

### Step 4: Review Report

**Check output:**
- `backend/weth-flow-report.json` - Full JSON report
- Console output - Summary statistics

**Report Contains:**
- Total WETH claimed (from LP fees)
- Total WETH distributed (to stakers/treasury/burn)
- Total WETH burned
- Current balances for all key addresses
- Transfer breakdowns by type
- Tracking state (last processed blocks)

## 🔄 Resume Capability

If script is interrupted:
- Check `tracking_state` table for last processed blocks
- Script automatically resumes from `last_processed_block + 1`
- Can safely re-run (duplicates are checked)

## 💰 Cost Management

- Uses deployment blocks to avoid scanning from genesis
- Chunks queries (2000 blocks at a time)
- Checks for duplicates before inserting
- Rate limiting built-in

## 📊 Expected Output

**Console Summary:**
```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
✅ REPORT SUMMARY
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Fee Claims: X records, Y.YYYYYY WETH
Distributions: X records, Y.YYYYYY WETH distributed
   → To Stakers: Y.YYYYYY WETH
   → To Treasury: Y.YYYYYY WETH
   → BURNED: Y.YYYYYY WETH
WETH Transfers: X records

Current Balances:
   RETAKE: X.XXXXXX WETH
   Fathom: X.XXXXXX WETH
   Staking: X.XXXXXX WETH
   BURN: X.XXXXXX WETH
```

**JSON Report:** `weth-flow-report.json`

## 🚨 Troubleshooting

**If migration fails:**
- Check Supabase connection
- Verify table doesn't already exist
- Check migration SQL syntax

**If backfill is slow:**
- Normal - processing thousands of blocks
- Check Alchemy rate limits
- Script handles retries automatically

**If duplicates found:**
- Normal - script checks for duplicates
- Safe to re-run (skips existing records)

## ✅ Success Criteria

- All tables created in Supabase
- `deployment-blocks.json` generated
- `weth-flow-report.json` generated
- Console shows summary statistics
- No critical errors in output

---

**Ready to execute?** Start with Step 1!
