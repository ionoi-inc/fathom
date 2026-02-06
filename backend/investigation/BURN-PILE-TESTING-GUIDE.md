# Burn Pile Testing Guide

## Testing Strategy Overview

The burn pile implementation can be tested in multiple phases, with different levels of real-money requirements. This guide explains HOW to test, not when to start.

## Test Categories

### 1. Unit Tests (No Money Required)
**Purpose**: Test individual functions and logic in isolation
**Requires**: Mock dependencies (provider, wallets, contracts)
**Tools**: Jest or similar testing framework

**What to Test:**
- `loadBurnPile()` - File loading logic
- `saveBurnPile()` - File persistence
- `addToBurnPile()` - Accumulation logic
- `clearBurnPile()` - Pile clearing
- `checkBurnPileThreshold()` - Threshold checking (USD and WETH)
- `processBurnPile()` - Processing logic (with mocked swaps)

**How to Test:**
```typescript
// Example unit test structure
describe('Burn Pile Logic', () => {
  it('should add to burn pile correctly', () => {
    // Mock file system
    // Create FeeClaimBurner instance
    // Call addToBurnPile()
    // Verify pile amount increased
    // Verify file was saved
  });

  it('should check USD threshold correctly', async () => {
    // Mock fetchEthPrice() to return known price
    // Set burn pile to known amount
    // Call checkBurnPileThreshold()
    // Verify returns true/false based on USD value
  });

  it('should process burn pile when threshold met', async () => {
    // Mock swapWETHToFathom() to succeed
    // Mock burnFathom() to succeed
    // Set burn pile above threshold
    // Call processBurnPile()
    // Verify swap called, burn called, pile cleared
  });
});
```

### 2. Integration Tests (No Money Required)
**Purpose**: Test component interactions with mocked external services
**Requires**: Mocked 0x API, mocked blockchain RPC, mocked contracts
**Tools**: Jest with custom mocks

**What to Test:**
- Full `claimAndBurn()` flow with mocked swaps
- Error handling when swap fails (staking should still work)
- Burn pile accumulation across multiple claims
- Threshold checking with real price API (but mocked swaps)

**How to Test:**
```typescript
// Mock external dependencies
const mockProvider = {
  getTransactionCount: jest.fn(),
  // ... other methods
};

const mock0xAPI = {
  fetch: jest.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({ /* swap data */ })
  })
};

// Test full flow
describe('FeeClaimBurner Integration', () => {
  it('should add to burn pile and process when threshold met', async () => {
    // Set up mocks
    // Create FeeClaimBurner instance
    // Call claimAndBurn() with small amount
    // Verify amount added to pile
    // Call claimAndBurn() again until threshold met
    // Verify swap/burn executed
  });

  it('should continue staking distribution if swap fails', async () => {
    // Mock swap to fail
    // Call claimAndBurn()
    // Verify staking distribution still executed
  });
});
```

### 3. Local File System Tests (No Money Required)
**Purpose**: Verify file persistence works correctly
**Requires**: Temporary test directory
**Tools**: Jest with file system mocks or temp directories

**What to Test:**
- Burn pile file creation
- Burn pile file loading on initialization
- Burn pile file updates after additions
- Burn pile file clearing after processing

**How to Test:**
```typescript
import * as fs from 'fs';
import * as path from 'path';
import { tmpdir } from 'os';

describe('Burn Pile File Persistence', () => {
  let testDataDir: string;

  beforeEach(() => {
    testDataDir = path.join(tmpdir(), 'fathom-test-burn-pile');
    // Set process.cwd() or modify FeeClaimBurner to use test dir
  });

  afterEach(() => {
    // Clean up test files
    fs.rmSync(testDataDir, { recursive: true, force: true });
  });

  it('should create burn pile file if it does not exist', () => {
    // Create FeeClaimBurner instance
    // Verify file created with initial value (0)
  });

  it('should load existing burn pile from file', () => {
    // Create file with known amount
    // Create FeeClaimBurner instance
    // Verify pile loaded correctly
  });
});
```

### 4. Environment Configuration Tests (No Money Required)
**Purpose**: Verify environment variables are read correctly
**Requires**: Test environment setup
**Tools**: Jest with environment variable manipulation

**What to Test:**
- Default threshold values (when env vars not set)
- Custom threshold values (when env vars set)
- Invalid threshold values handling

**How to Test:**
```typescript
describe('Burn Pile Configuration', () => {
  const originalEnv = process.env;

  afterEach(() => {
    process.env = originalEnv;
  });

  it('should use default thresholds when env vars not set', () => {
    delete process.env.MIN_BURN_PILE_USD;
    delete process.env.MIN_BURN_PILE_WETH;
    // Create instance, verify defaults used
  });

  it('should use custom thresholds from env vars', () => {
    process.env.MIN_BURN_PILE_USD = '20';
    process.env.MIN_BURN_PILE_WETH = '0.002';
    // Create instance, verify custom values used
  });
});
```

### 5. End-to-End Tests with Real Money (Requires Funding)
**Purpose**: Test actual blockchain interactions
**Requires**: Funded RETAKE wallet, real RPC connection, real contracts
**Tools**: Hardhat scripts or integration test setup

**What to Test:**
- Actual WETH accumulation in RETAKE wallet
- Actual 0x API swap execution (when threshold met)
- Actual burn transaction
- Staking distribution continues even if swap fails
- Multiple claims accumulating in burn pile
- Threshold crossing triggers swap/burn

**How to Test:**
```typescript
// E2E test script structure
async function testBurnPileE2E() {
  // 1. Check initial burn pile (should be 0 or empty)
  // 2. Make small LP fee claim (e.g., 0.0001 WETH)
  // 3. Verify amount added to burn pile file
  // 4. Make multiple claims until threshold met
  // 5. Verify swap executed when threshold crossed
  // 6. Verify burn transaction executed
  // 7. Verify burn pile cleared after successful burn
  // 8. Verify staking distribution happened (separate from burn)
}
```

**Test Scenario:**
1. **Small Amount Test**: Claim 0.0001 WETH → Add to pile → Pile below threshold → No swap
2. **Threshold Crossing**: Make multiple claims until pile >= $10 USD → Swap executed → Burn executed
3. **Swap Failure Handling**: If swap fails (e.g., amount still too small) → Staking should still work
4. **Staking Independence**: Verify staking distribution happens regardless of burn success/failure

## Testing Approach Breakdown

### Phase 1: Unit Tests (Can Start Immediately)
**No money required**

1. **Create test file**: `backend/tests/FeeClaimBurner.test.ts`
2. **Mock dependencies**: Provider, wallets, contracts, file system
3. **Test individual methods**: Each burn pile method in isolation
4. **Verify logic**: Threshold calculations, file operations, accumulation

### Phase 2: Integration Tests (Can Start Immediately)
**No money required**

1. **Mock external APIs**: 0x API, CoinGecko (for price), blockchain RPC
2. **Test component interactions**: Full flow with mocked dependencies
3. **Test error paths**: Swap failures, network errors, etc.
4. **Verify error handling**: Staking continues even if burn fails

### Phase 3: Manual Testing with Local Backend (Can Start Immediately)
**No money required (but needs backend running)**

1. **Start backend locally**: `npm run dev` or similar
2. **Monitor logs**: Check burn pile file creation/updates
3. **Simulate claims**: Use API endpoints or scripts to trigger claims
4. **Verify file operations**: Check `data/burn-pile.json` is created/updated correctly
5. **Check threshold logic**: Verify threshold checking works (even without real swaps)

### Phase 4: Real Money Testing (Requires Funding)
**Money required for RETAKE wallet**

1. **Fund RETAKE wallet**: Add small amounts (0.001-0.01 WETH total)
2. **Make small claims**: Trigger LP fee claims (small amounts)
3. **Monitor accumulation**: Watch burn pile file grow
4. **Wait for threshold**: Make claims until threshold met
5. **Verify swap/burn**: Check transactions on Basescan
6. **Verify staking**: Check staking distribution happened
7. **Test failure scenarios**: Try with amounts that might fail swap

## Test Data Files

### Burn Pile File Location
- **Path**: `backend/data/burn-pile.json`
- **Format**: `{ "amount": "0", "lastUpdated": 1234567890 }`
- **Initial State**: Should not exist (created on first use)
- **Default Value**: `0n` (0 in BigInt)

### Test Scenarios Data

**Scenario 1: Small Amount (Below Threshold)**
```json
{
  "amount": "100000000000000",  // 0.0001 WETH (below threshold)
  "lastUpdated": 1234567890
}
```
**Expected**: No swap, stays in pile

**Scenario 2: Above WETH Threshold**
```json
{
  "amount": "1000000000000000",  // 0.001 WETH (at threshold)
  "lastUpdated": 1234567890
}
```
**Expected**: Swap executed (WETH threshold met)

**Scenario 3: Above USD Threshold**
```json
{
  "amount": "2500000000000000",  // 0.0025 WETH (~$7.50 at $3000/ETH)
  "lastUpdated": 1234567890
}
```
**Expected**: If ETH price is $3000, USD value = $7.50 (below $10 threshold)
**Expected**: If ETH price is $4000, USD value = $10 (at threshold, swap executed)

## Verification Points

### Without Real Money (Can Test Now)
- ✅ File creation/loading works
- ✅ Accumulation logic correct
- ✅ Threshold calculations correct
- ✅ Error handling works (mocked)
- ✅ Staking flow continues on burn failure (mocked)

### With Real Money (Requires Funding)
- ⚠️ Actual swap execution
- ⚠️ Actual burn transaction
- ⚠️ Actual staking distribution
- ⚠️ Real 0x API integration
- ⚠️ Real blockchain interactions

## Recommended Testing Order

1. **Unit Tests** (No money) - Test individual methods
2. **Integration Tests** (No money) - Test component interactions
3. **Manual File Testing** (No money) - Verify file operations
4. **Environment Testing** (No money) - Verify configuration
5. **Real Money Testing** (Requires funding) - Full end-to-end

## Test Coverage Goals

- **Unit Tests**: 80%+ coverage of burn pile methods
- **Integration Tests**: Full flow coverage with mocked dependencies
- **E2E Tests**: Critical paths with real money (when funded)
