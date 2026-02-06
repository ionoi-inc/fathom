# Retake Launch Scanner

TDD-based implementation of a Retake TV launchpad scanner for the Fathom dashboard.

## Overview

This scanner monitors Retake TV launches by querying the Clanker Fee Locker contract for tokens that have accrued fees for the RETAKE wallet. This identifies tokens that were launched through Retake.

## Architecture

### Components

1. **RetakeLaunchScanner Service** (`RetakeLaunchScanner.ts`)
   - Queries Clanker Fee Locker for tokens with fees for RETAKE wallet
   - Enriches token data with metadata (name, symbol, decimals)
   - Finds creator wallets from deployment transactions
   - Integrates with Neynar for Farcaster profile lookup
   - Caching system for performance

2. **Tests** (`RetakeLaunchScanner.test.ts`)
   - Unit tests for all core functionality
   - Mocked dependencies for isolated testing

3. **Integration Test** (`integration-test.cjs`)
   - Tests against real Base network
   - Validates contract interactions
   - Useful for debugging

## How It Works

### Strategy

1. **Token Discovery:**
   - Option A: Query fee locker logs to find token addresses
   - Option B: Use known token addresses (from Clanker API, etc.)
   - For each token, check `feesToClaim(RETAKE_WALLET, tokenAddress)`
   - Only include tokens with non-zero fees

2. **Data Enrichment:**
   - Get token metadata (name, symbol, decimals) via ERC20 calls
   - Find contract creation transaction to determine launch time
   - Extract creator wallet from deployment transaction
   - Lookup Farcaster profile via Neynar reverse lookup

3. **Caching:**
   - Cache results for 1 hour
   - Reduces RPC calls and improves performance

### Key Constants

```typescript
const CLANKER_FEE_LOCKER = '0xF3622742b1E446D92e45E22923Ef11C2fcD55D68';
const RETAKE_WALLET = '0x407e95e25c5F8a8d9b5011505c259F640B3c5d89';
const WETH_ADDRESS = '0x4200000000000000000000000000000000000006';
```

## Usage

### Basic Usage

```typescript
import { RetakeLaunchScanner } from './services/retake-scanner/RetakeLaunchScanner';

const scanner = new RetakeLaunchScanner();

// Scan for launched tokens
const launches = await scanner.scanLaunchedTokens();
console.log(`Found ${launches.length} launches`);

// Get latest launches (cached or fresh)
const latest = await scanner.getLatestLaunches(10); // Get top 10

// Enrich with Farcaster profiles
const enriched = await scanner.getLatestLaunches(10, true); // enrich=true
```

### With Known Token Addresses

```typescript
// If you have token addresses from Clanker API or other sources
const knownTokens = [
  '0x1111111111111111111111111111111111111111',
  '0x2222222222222222222222222222222222222222',
];

const launches = await scanner.scanLaunchedTokens(knownTokens);
```

### API Integration

```typescript
// GET /api/retake/launches
app.get('/api/retake/launches', async (req, res) => {
  const scanner = new RetakeLaunchScanner();
  const limit = parseInt(req.query.limit) || 20;
  const enrich = req.query.enrich === 'true';

  const launches = await scanner.getLatestLaunches(limit, enrich);
  res.json({ launches, total: launches.length });
});
```

## Data Structure

### LaunchedToken Interface

```typescript
interface LaunchedToken {
  tokenAddress: string;
  tokenName?: string;
  tokenSymbol?: string;
  tokenDecimals?: number;
  creatorWallet?: string;
  creator?: {
    wallet: string;
    farcaster?: {
      fid: number;
      username: string;
      pfp_url?: string;
    };
  };
  launchedAt?: number;
  feesAccrued: string; // WETH amount
  firstSeenBlock?: number;
  transactionHash?: string;
  lastUpdated: number;
}
```

## Testing

### Run Unit Tests

```bash
npm test -- retake-scanner
```

### Run Integration Test

```bash
node backend/tests/retake-scanner/integration-test.cjs
```

## Limitations & Future Improvements

### Current Limitations

1. **Token Discovery:** Requires either known token addresses or parsing fee locker logs (heuristic-based)
2. **Factory Events:** If we find the Retake factory address, we can monitor `TokenCreated` events directly (real-time)
3. **Creator Detection:** Finding creator wallet requires parsing deployment transactions (can be slow)

### Future Improvements

1. **Factory Monitoring:** Once we find the Retake factory contract:
   - Monitor `TokenCreated` events in real-time
   - Instant launch detection
   - No need to query fee locker

2. **Better Token Discovery:**
   - Integrate with Clanker API to get all tokens
   - Filter by those with fees for RETAKE wallet
   - More comprehensive coverage

3. **Performance:**
   - Batch RPC calls
   - Parallel token queries
   - Indexed database for historical data

4. **Data Enrichment:**
   - Market data from DEX aggregators
   - Volume, liquidity metrics
   - Price history

## Environment Variables

```env
BASE_RPC_URL=https://mainnet.base.org
NEYNAR_API_KEY=your_neynar_api_key  # For Farcaster profile lookup
```

## File Structure

```
backend/src/services/retake-scanner/
├── RetakeLaunchScanner.ts     # Main service implementation
└── README.md                   # This file

backend/tests/retake-scanner/
├── RetakeLaunchScanner.test.ts # Unit tests
└── integration-test.cjs        # Integration test script

data/cache/
└── retakeLaunches.json         # Cached launch data
```

## Next Steps

1. ✅ Create scanner service with fee locker query
2. ✅ Add token metadata enrichment
3. ✅ Add Farcaster profile lookup
4. ⏳ Create API endpoints
5. ⏳ Build dashboard UI component
6. ⏳ Find Retake factory for real-time monitoring
7. ⏳ Add database persistence
