# WETH Flow Tracking System Design

## 🎯 Objective

Track all WETH flow from LP fee claims through distribution to burns, staking, and treasury. Build a complete audit trail that:
- ✅ Backfills all historical data efficiently (minimize Alchemy costs)
- ✅ Tracks incremental updates going forward
- ✅ Maintains state for resume capability
- ✅ Connects all pieces of the flow chain

---

## 📍 Key Addresses & Deployment Blocks

### Addresses
- **RETAKE Wallet**: `0x407e95e25c5F8a8d9b5011505c259F640B3c5d89`
- **Fathom Wallet (Treasury)**: `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`
- **Staking Contract**: `0x933D048322066a8d3Bfce85cc23E03Bef3734f72`
- **Burn Address**: `0x000000000000000000000000000000000000dEaD`
- **WETH**: `0x4200000000000000000000000000000000000006`
- **Clanker Fee Locker**: `0xF3622742b1E446D92e45E22923Ef11C2fcD55D68`

### Deployment Blocks (TO FIND)
We need actual deployment blocks to avoid scanning from genesis:

1. **Staking Contract Deployment Block** (approximate: 22000000)
   - Find via: https://basescan.org/address/0x933D048322066a8d3Bfce85cc23E03Bef3734f72
   - Look for "Contract Creation" transaction

2. **RETAKE Wallet First Transaction Block**
   - Find via: https://basescan.org/address/0x407e95e25c5F8a8d9b5011505c259F640B3c5d89
   - First transaction timestamp

3. **Uniswap Position Token ID Creation Block**
   - Needed for LP fee tracking (Collect events)

**Action**: Create script to find deployment blocks automatically from Basescan

---

## 🔄 WETH Flow Chain

```
1. LP Fees Accumulate in Clanker Fee Locker
   ↓
2. FeeClaimBurner.claimLPFees() → RETAKE wallet receives WETH
   ↓
3. RETAKE wallet → Fathom wallet (optional transfer)
   ↓
4. Fathom wallet → Staking Contract (distributeFeesWETH)
   ↓
5. Staking Contract splits:
   - Stakers (60%) → unclaimedFees pool
   - Treasury (25%) → Fathom wallet
   - Burn (15%) → 0x000...dEaD (if burn % > 0)
```

---

## 📊 Current Tracking State

### Supabase Tables

**`fee_burns` table** (existing):
- `weth_claimed`: WETH claimed from fee locker
- `weth_for_burn`: WETH portion for burning
- `weth_for_staking`: WETH portion for staking
- `weth_for_treasury`: WETH portion for treasury
- `fathom_burned`: FATHOM tokens burned
- `claim_tx_hash`: Transaction that claimed fees
- `swap_tx_hash`: Transaction that swapped WETH→FATHOM for burn
- `burn_tx_hash`: Transaction that burned FATHOM
- `staking_tx_hash`: Transaction that distributed to staking
- `timestamp`: When event occurred
- `usd_value`: USD value of fees

**Populated by**: `FeeClaimBurner` service when it runs

### Missing Data
1. **Historical claims**: Only tracks when `FeeClaimBurner` runs, not all historical Collect events
2. **Distribution events**: `FeesDistributedWETH` events not fully tracked
3. **WETH transfers**: RETAKE → Fathom → Staking not tracked
4. **Staking distributions**: Individual staker claims not tracked (separate table)
5. **State tracking**: No `lastProcessedBlock` per data source

---

## 🏗️ System Design

### Phase 1: Find Deployment Blocks (One-Time Setup)

**Script**: `backend/scripts/find-deployment-blocks.cjs`

```javascript
// Query Basescan API or trace deployment transactions
// Output: deployment-blocks.json with:
// - stakingContractDeploymentBlock
// - retakeWalletFirstTxBlock
// - uniswapPositionCreationBlock
```

### Phase 2: State Tracking Table

**New Supabase Table**: `tracking_state`

```sql
CREATE TABLE tracking_state (
    id SERIAL PRIMARY KEY,
    source_name TEXT UNIQUE NOT NULL,  -- 'lp_fee_claims', 'distributions', 'weth_transfers'
    last_processed_block BIGINT NOT NULL,
    last_processed_timestamp TIMESTAMPTZ,
    total_processed INTEGER DEFAULT 0,
    last_updated TIMESTAMPTZ DEFAULT NOW()
);

-- Sources:
-- 'lp_fee_claims': Collect events from Uniswap
-- 'distributions': FeesDistributedWETH events from staking
-- 'weth_transfers_retake': WETH transfers from RETAKE wallet
-- 'weth_transfers_fathom': WETH transfers from Fathom wallet
```

### Phase 3: Enhanced Tracking Tables

**Update `fee_burns` table**:
- Add `source` enum: 'automatic' (FeeClaimBurner) | 'backfilled' (historical) | 'manual'
- Add `distribution_tx_hash`: Link to FeesDistributedWETH event
- Add `block_number`: Block where claim occurred

**New Table**: `fee_distributions`

```sql
CREATE TABLE fee_distributions (
    id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL,
    block_number BIGINT NOT NULL,
    tx_hash TEXT UNIQUE NOT NULL,
    total_fees NUMERIC NOT NULL,        -- Total WETH distributed
    to_stakers NUMERIC NOT NULL,        -- WETH to stakers
    to_treasury NUMERIC NOT NULL,       -- WETH to treasury
    to_burn NUMERIC NOT NULL,           -- WETH to burn
    staker_percent INTEGER,             -- Percentage at time of distribution
    treasury_percent INTEGER,
    burn_percent INTEGER,
    claim_tx_hash TEXT,                 -- Link to fee_burns if known
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_fee_distributions_block ON fee_distributions(block_number);
CREATE INDEX idx_fee_distributions_timestamp ON fee_distributions(timestamp DESC);
CREATE INDEX idx_fee_distributions_claim_tx ON fee_distributions(claim_tx_hash);
```

**New Table**: `weth_transfers`

```sql
CREATE TABLE weth_transfers (
    id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL,
    block_number BIGINT NOT NULL,
    tx_hash TEXT NOT NULL,
    from_address TEXT NOT NULL,
    to_address TEXT NOT NULL,
    amount NUMERIC NOT NULL,
    transfer_type TEXT,  -- 'claim', 'transfer', 'distribution', 'burn'
    related_tx_hash TEXT,  -- Link to related fee_burns or fee_distributions
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_weth_transfers_from ON weth_transfers(from_address, block_number);
CREATE INDEX idx_weth_transfers_to ON weth_transfers(to_address, block_number);
CREATE INDEX idx_weth_transfers_block ON weth_transfers(block_number);
```

---

## 🚀 Implementation Strategy

### Step 1: Backfill Script (One-Time Historical Load)

**Script**: `backend/scripts/backfill-weth-flow.cjs`

**Purpose**: Populate all tables from deployment blocks to now

**Process**:

1. **Load deployment blocks** (from Phase 1)
2. **Backfill LP Fee Claims**:
   - Query `Collect` events from Uniswap Position Manager
   - Filter by RETAKE wallet as recipient
   - Save to `fee_burns` with `source='backfilled'`
   - Update `tracking_state.last_processed_block`

3. **Backfill Distributions**:
   - Query `FeesDistributedWETH` events from Staking Contract
   - Save to `fee_distributions`
   - Link to `fee_burns` by tx_hash if possible
   - Update `tracking_state.last_processed_block`

4. **Backfill WETH Transfers**:
   - Query WETH `Transfer` events for:
     - FROM RETAKE wallet
     - FROM Fathom wallet
     - TO Staking Contract
     - TO Burn Address
   - Save to `weth_transfers`
   - Link to related transactions
   - Update `tracking_state.last_processed_block`

**Chunking Strategy** (like existing backfills):
- Process 2000 blocks at a time
- Retry with exponential backoff
- Check for duplicates before insert
- Progress logging every 10 chunks

**Resume Capability**:
- Check `tracking_state` before starting
- Resume from `last_processed_block + 1`
- Skip already-processed blocks

### Step 2: Live Tracking Service

**Service**: `backend/src/services/WETHTrackingService.ts`

**Purpose**: Incrementally track new events going forward

**Process**:
- Poll every 12 seconds (Base block time ~2s)
- Check `tracking_state.last_processed_block` per source
- Query only NEW blocks since last processed
- Save new events to tables
- Update `tracking_state.last_processed_block`

**Sources to Track**:
1. **LP Fee Claims**: New `Collect` events
2. **Distributions**: New `FeesDistributedWETH` events
3. **WETH Transfers**: New `Transfer` events for key addresses

**State Management**:
- Use Supabase `tracking_state` table (persistent across restarts)
- Resume from last processed block on startup
- No need for in-memory state

### Step 3: Reconciliation Script

**Script**: `backend/scripts/reconcile-weth-flow.cjs`

**Purpose**: Verify completeness and identify gaps

**Process**:
1. Compare `fee_burns` vs actual blockchain events
2. Compare `fee_distributions` vs actual events
3. Trace WETH flow end-to-end for each claim
4. Identify missing links (claims without distributions, etc.)
5. Generate reconciliation report

---

## 💰 Cost Optimization

### Alchemy API Limits
- **Free tier**: ~330M compute units/month
- **Event queries**: ~10K-50K CU per query
- **Block range queries**: More expensive for large ranges

### Strategies:
1. **Use Deployment Blocks**: Start from actual deployment, not block 0
2. **Chunk Small**: 2000 blocks at a time (tested pattern)
3. **Check State First**: Resume from last processed block
4. **Dedupe Before Query**: Check Supabase before querying chain
5. **Batch Inserts**: Insert multiple rows per Supabase call

### Estimated Costs:
- **Full backfill** (if starting from deployment ~22M blocks):
  - ~11,000 chunks × 50K CU = ~550M CU (needs paid tier if done quickly)
  - **BUT**: We can run slowly over days, or do it incrementally

- **Incremental tracking** (12s polling):
  - ~1 chunk per poll = 50K CU per 12s
  - ~360K CU/hour = ~8.6M CU/day = **Free tier viable**

---

## 📋 Action Plan

### Immediate (Before Backfill):
1. ✅ Create `find-deployment-blocks.cjs` script
2. ✅ Create `tracking_state` table migration
3. ✅ Create `fee_distributions` table migration
4. ✅ Create `weth_transfers` table migration
5. ✅ Update `fee_burns` table schema (add fields)

### Phase 1 (Backfill):
1. Run `find-deployment-blocks.cjs` to get actual deployment blocks
2. Run `backfill-weth-flow.cjs` to populate all historical data
3. Monitor progress and Alchemy usage
4. Verify data completeness

### Phase 2 (Live Tracking):
1. Implement `WETHTrackingService.ts`
2. Start service on backend
3. Verify incremental updates work
4. Monitor state updates

### Phase 3 (Reconciliation):
1. Run `reconcile-weth-flow.cjs` periodically
2. Fix any gaps identified
3. Generate audit reports

---

## 🔍 Questions to Answer

1. **Where did all the WETH go?**
   - ✅ Track all transfers: RETAKE → Fathom → Staking → Stakers/Treasury/Burn
   - ✅ Link distributions to original claims
   - ✅ Verify burn address balance matches tracked burns

2. **Were burns effective?**
   - ✅ Track WETH → FATHOM swaps
   - ✅ Track FATHOM burns
   - ✅ Verify burn address FATHOM balance

3. **Where was money distributed?**
   - ✅ Track staking distributions (FeesDistributedWETH events)
   - ✅ Track treasury transfers
   - ✅ Track individual staker claims (separate table if needed)

---

## 📝 Next Steps

1. **Create migration files** for new tables
2. **Create `find-deployment-blocks.cjs`** script
3. **Create `backfill-weth-flow.cjs`** script (comprehensive backfill)
4. **Test with small block range first** (last 1000 blocks)
5. **Then run full backfill** (deployment to now)
6. **Create `WETHTrackingService.ts`** for live tracking

Would you like me to start implementing any of these components?
