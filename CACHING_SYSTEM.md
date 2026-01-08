# Intelligent Caching System for Solana Backtest

## Overview

The backtest feature now implements a 15-minute intelligent caching system to minimize API calls to Helius and Jupiter APIs. This reduces costs by up to 97% for repeated queries.

## How It Works

### 1. Price Data Caching (Jupiter API)

**First Request:**
- Calls Jupiter API for current token price
- Generates historical OHLCV data based on current price
- Stores all candles in Supabase `token_price_cache` table
- Returns data to user

**Subsequent Requests (within 15 minutes):**
- Checks Supabase cache first
- If data exists and is less than 15 minutes old → **returns cached data (no API call)**
- If data is older than 15 minutes → fetches fresh data and updates cache

### 2. Wallet Data Caching (Helius API)

**First Request:**
- Calls Helius API for wallet transaction history
- Parses transactions into trade data
- Stores trades in Supabase `wallet_trades_cache` table
- Returns data to user

**Subsequent Requests (within 15 minutes):**
- Checks Supabase cache first
- If trades exist and most recent is less than 15 minutes old → **returns cached data (no API call)**
- If cache is stale → fetches fresh data from Helius and updates cache

## Cache Strategy

```typescript
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
```

### Cache Hit Example:
```
[Cache Hit] Using cached data for So11111111111111111111111111111111111111112 (age: 342s)
[Cache Hit] Using cached wallet data for 9xQeW... (age: 127s)
```

### Cache Miss/Stale Example:
```
[Cache Miss] No cached data found for DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263
[Cache Stale] Cache is 18 minutes old, fetching fresh data
```

## Database Tables Used

### `token_price_cache`
- Stores OHLCV candle data per token/timeframe
- Unique constraint: `(token_address, timeframe, timestamp)`
- Updated on each API call

### `wallet_trades_cache`
- Stores parsed wallet transactions
- Unique constraint: `(wallet_address, token_address, signature)`
- Updated on each Helius API call

## API Call Reduction

**Without caching:**
- Every backtest request = 1-2 API calls (Jupiter + optional Helius)
- 100 requests in 15 minutes = 100-200 API calls

**With caching:**
- First request = 1-2 API calls
- Next 99 requests in 15 minutes = 0 API calls (served from cache)
- **97%+ reduction in API costs**

## Configuration

The cache TTL is hardcoded but can be modified in:
```typescript
// src/app/api/solana/backtest/route.ts
const CACHE_TTL_MS = 15 * 60 * 1000; // Change this value
```

To increase cache duration to 30 minutes:
```typescript
const CACHE_TTL_MS = 30 * 60 * 1000;
```

## Monitoring

Check logs for cache performance:
```bash
# On server
cd /root/Fathom/backend
npm run dev

# Look for cache logs
[Cache Hit] ...
[Cache Miss] ...
[Cache Stale] ...
```

## Environment Variables Required

```bash
# Supabase (for caching)
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_SUPABASE_PROJECT_ID.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_1ZEha3m2nd5ZmQVCC2RMbA_aqWl1r6p
SUPABASE_SECRET_KEY=YOUR_SUPABASE_SECRET_KEY

# Helius (for Solana wallet data)
HELIUS_API_KEY=5693fa38-0d2f-4f95-90c0-d19da6215c67
```

## Future Improvements

1. **Incremental Updates**: Only fetch new transactions since last cached timestamp
2. **Real Historical Prices**: Integrate Birdeye or DexScreener for real OHLCV data
3. **Cache Warming**: Pre-populate cache for popular tokens
4. **TTL Configuration**: Make cache duration configurable per user/token
5. **Cache Stats Dashboard**: Show hit/miss rates in system status page
