# WETH Flow Backfill - Status & Resume Guide

## ✅ What's Been Done

1. **Migration 030 applied** - Tables created in Supabase
2. **Deployment blocks found** - Staking contract: Block 40768793 (Jan 13, 2026)
3. **Backfill script running** - Processing ~124k blocks from deployment to now

## 📊 Current Status

The backfill script is running in the background and:
- ✅ Processes 10 blocks at a time (Alchemy free tier compatible)
- ✅ Saves progress to `tracking_state` table after each chunk
- ✅ Can be stopped and resumed safely
- ✅ Checks for duplicates before inserting
- ✅ Generates report when complete

## 🔄 Resume Capability

**The script tracks state in Supabase `tracking_state` table:**
- `lp_fee_claims` - Last processed block for LP fee claims
- `distributions` - Last processed block for fee distributions
- `weth_transfers` - Last processed block for WETH transfers

**To check progress:**
```sql
SELECT * FROM tracking_state ORDER BY source_name;
```

**To resume:**
Just run the script again - it automatically resumes from `last_processed_block + 1`

## 📈 Progress Estimation

- **Total blocks to scan**: ~124,000 (40768793 to 40892608)
- **Chunk size**: 10 blocks
- **Total chunks**: ~12,400 chunks
- **Estimated time**: Several hours (depends on Alchemy rate limits)

**Progress can be monitored:**
- Check `backfill-output.log` for console output
- Check `tracking_state` table in Supabase for last processed blocks
- The script logs progress every 10 chunks

## ⚠️ Alchemy Free Tier Limits

- **eth_getLogs limit**: 10 block range per request
- **Current chunk size**: 10 blocks (at the limit)
- **Rate limiting**: Built-in delays (300ms between chunks)

**If you hit rate limits:**
- Script automatically retries with exponential backoff
- Can be stopped and resumed (progress saved)
- Consider running overnight or over multiple sessions

## 📋 What Gets Backfilled

1. **LP Fee Claims** → `fee_burns` table
   - Collect events from Uniswap Position Manager
   - Filtered by RETAKE wallet as recipient

2. **Fee Distributions** → `fee_distributions` table
   - FeesDistributedWETH events from Staking Contract
   - Breakdown: to_stakers, to_treasury, to_burn

3. **WETH Transfers** → `weth_transfers` table
   - Transfer events involving key addresses
   - Categorized: claim, distribution, burn, transfer

## 📊 Report Generation

When backfill completes, generates:
- `backend/weth-flow-report.json` - Full JSON report
- Console summary with totals

**Report includes:**
- Total WETH claimed
- Total WETH distributed (to stakers/treasury/burn)
- Current balances for all addresses
- Transfer breakdowns by type

## 🔍 Monitoring

**Check if script is still running:**
```bash
# Windows
Get-Process | Where-Object {$_.ProcessName -like "*node*"}

# Or check log file
tail -f backend/backfill-output.log
```

**Check Supabase for progress:**
```sql
SELECT
    source_name,
    last_processed_block,
    total_processed,
    last_updated
FROM tracking_state
ORDER BY source_name;
```

## ✅ Success Indicators

- Script running without errors
- `tracking_state` table updating with progress
- `fee_burns`, `fee_distributions`, `weth_transfers` tables growing
- Console showing "Processed X claims/distributions/transfers..."

When complete, you'll see:
- ✅ "BACKFILL COMPLETE"
- ✅ "Full report saved to: weth-flow-report.json"
