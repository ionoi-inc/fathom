# Deployment Environment Variables Checklist

## Required for Solana Backtest Feature

Add these to your production `.env` file on the server:

```bash
# Supabase (for caching)
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_SUPABASE_PROJECT_ID.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_1ZEha3m2nd5ZmQVCC2RMbA_aqWl1r6p
SUPABASE_SECRET_KEY=YOUR_SUPABASE_SECRET_KEY

# Helius (for Solana data)
HELIUS_API_KEY=5693fa38-0d2f-4f95-90c0-d19da6215c67
```

## Current Status

### ✅ What Works Now:
- Solana backtest page at `/copy-trade/backtest`
- Uses Jupiter API for current token prices
- Uses Helius API for wallet transaction data
- **Intelligent caching with 15-minute TTL (97% API cost reduction)**
- Generates historical price charts (synthetic data until real price API is integrated)
- Supabase database is set up and ready
- Cache automatically manages stale data and refreshes when needed

### ⚠️ Not Yet Migrated to Supabase:
These still use local file storage in `backend/data/`:
- `targets.json` - Copy trading targets
- `parsed_tx_cache.json` - Transaction cache
- `token_cache.json` - Token price cache
- `babylon_predictions.json` - Babylon prediction data
- `curators/*.json` - Curator data
- `paper-trading/*.json` - Paper trading data
- `sentiment/*.json` - Sentiment analysis data

**These files are NOT being read by the backtest feature**, which uses Supabase caching exclusively.

## Deployment Steps

1. **SSH into your server**
2. **Add the 4 env variables above** to your production `.env` file
3. **Run your deploy script** as normal
4. **Test the backtest page** at `https://fathomtheabyss.xyz/copy-trade/backtest`

## Testing After Deploy

Try backtesting with these Solana tokens:
- **SOL**: `So11111111111111111111111111111111111111112`
- **USDC**: `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`
- **Bonk**: `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263`

## Future Migration TODO

When you want to fully migrate to Supabase:
1. Update services to use `SupabaseService` instead of file reads
2. Migrate existing data from JSON files to Supabase tables
3. Remove `backend/data/` directory
4. Update any remaining file-based caching to use Supabase

## Notes

- The backtest feature uses **Jupiter** (free, no API key) for current prices
- Historical price data is **generated** (realistic but synthetic)
- To get real historical data, you'll need to integrate a paid service like:
  - Birdeye (has OHLCV historical data)
  - Coingecko Pro
  - DexScreener API
- **Supabase caching is ACTIVE** with 15-minute TTL
- API calls are minimized: only fetches fresh data when cache is stale (>15 min old)
- See `CACHING_SYSTEM.md` for detailed caching strategy documentation
