# Burn Pile Implementation Plan

## Problem Statement
- 0x API swap fails on tiny amounts (e.g., 0.000013 WETH = ~$0.04)
- Entire flow stops when swap fails
- Staking distribution doesn't happen if burn fails
- Inefficient: trying to swap every tiny claim

## Solution: Burn Pile + Minimum Thresholds

### Architecture
1. **Burn Pile**: Accumulate WETH for burning instead of swapping immediately
2. **Minimum Thresholds**: Only swap/burn when pile reaches minimum ($10 USD or 0.001 WETH)
3. **Separated Flows**: Swap failure should not stop staking distribution
4. **Persistence**: Track burn pile in `data/burn-pile.json` and optionally Supabase

### Implementation Steps

#### Phase 1: Core Logic (No Real Money)
1. Add burn pile tracking to `FeeClaimBurner`
2. Add minimum threshold checks
3. Modify `claimAndBurn()` to add to pile instead of swapping immediately
4. Add method to check and process burn pile when threshold met
5. Make swap optional - continue flow even if swap fails

#### Phase 2: Tests (No Real Money)
1. Unit tests for burn pile accumulation
2. Unit tests for threshold checking
3. Unit tests for swap failure handling
4. Integration tests (mocked swaps)

#### Phase 3: Database (No Real Money)
1. Check if Supabase migrations needed
2. Add burn pile tracking to database (if desired)
3. Verify data persistence

#### Phase 4: Real Money Testing (Requires Funding)
1. Fund RETAKE wallet with small amounts (e.g., 0.001 WETH total)
2. Test burn pile accumulation
3. Test swap when threshold met
4. Test staking distribution continues even if swap fails

## Configuration

```env
MIN_BURN_PILE_USD=10           # Minimum $10 USD before burning
MIN_BURN_PILE_WETH=0.001       # Minimum 0.001 WETH for swap (fallback)
BURN_PILE_CHECK_INTERVAL=3600  # Check pile every hour (optional)
```

## Test Requirements

### Phase 1-3 (No Money Required)
- ✅ Burn pile file creation/persistence
- ✅ Threshold calculations
- ✅ Logic flow (add to pile vs swap immediately)
- ✅ Error handling (swap fails, continue flow)
- ✅ Supabase schema verification

### Phase 4 (Requires Real Money)
- ⚠️ Actual WETH accumulation in RETAKE wallet
- ⚠️ Actual 0x API swap when threshold met
- ⚠️ Actual burn transaction
- ⚠️ Staking distribution with real WETH

## Migration Requirements

### Supabase
- **No new migrations needed** for burn pile system
- Burn pile is tracked in local file: `backend/data/burn-pile.json`
- Existing `fee_burns` table schema is sufficient (records are still saved as before)
- **Note**: The `fee_burns` table schema (007_add_fee_burns_table.sql) doesn't match all columns the code tries to insert (weth_for_staking, weth_for_treasury, staking_tx_hash, mcap_threshold_met, mcap_at_time). This is a pre-existing issue, not related to burn pile implementation.

## Implementation Status

### ✅ Completed
1. **Burn pile tracking** - File-based persistence (`data/burn-pile.json`)
2. **Minimum thresholds** - USD ($10) and WETH (0.001) minimums
3. **Modified claimAndBurn()** - Adds to burn pile instead of swapping immediately
4. **Optional swap processing** - Processes burn pile if threshold met, continues flow if it fails
5. **Separated flows** - Staking distribution always happens, separate from burn

### 📋 Testing Requirements

#### Phase 1-3: No Money Required (Testing Infrastructure)
- ✅ Burn pile file creation/persistence
- ✅ Threshold calculations (USD and WETH)
- ✅ Logic flow (add to pile vs swap immediately)
- ✅ Error handling (swap fails, continue flow)
- ⚠️ Supabase schema verification (pre-existing mismatch with fee_burns table)

#### Phase 4: Requires Real Money (End-to-End Testing)
- ⚠️ Actual WETH accumulation in RETAKE wallet
- ⚠️ Actual 0x API swap when threshold met
- ⚠️ Actual burn transaction
- ⚠️ Staking distribution with real WETH

## When Real Money Testing is Needed

**You will need to fund wallets when:**
1. Testing actual WETH accumulation and burn pile processing
2. Testing 0x API swap execution (when burn pile reaches threshold)
3. Testing actual burn transaction
4. Testing staking distribution continues even if burn fails

**Recommended test amounts:**
- RETAKE wallet: 0.001-0.01 WETH total (for multiple small claims to accumulate in burn pile)
- Each claim: ~0.0001 WETH (simulate small LP fees)
- Burn threshold: $10 USD = ~0.003 WETH at current prices (~$3,000/ETH)
- **Goal**: Test that small amounts accumulate in burn pile, then swap/burn when threshold met

## Configuration

Add to `.env`:
```env
MIN_BURN_PILE_USD=10           # Minimum $10 USD before burning
MIN_BURN_PILE_WETH=0.001       # Minimum 0.001 WETH for swap (fallback)
```

## Known Issues

1. **Supabase Schema Mismatch**: The `fee_burns` table schema (007_add_fee_burns_table.sql) doesn't match all columns the code tries to insert. This is a pre-existing issue, not related to burn pile implementation. The code will log errors but won't fail the flow.
