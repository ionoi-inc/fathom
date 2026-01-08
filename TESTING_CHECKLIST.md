# Testing Checklist - Supabase + Solana Backtest

Run these tests in order after adding your Supabase credentials.

---

## ✅ Pre-Flight Check

Make sure you have:
- [ ] Created Supabase project
- [ ] Copied 3 env vars to `.env.local`
- [ ] Run migration SQL in Supabase SQL Editor
- [ ] Installed: `npm install @supabase/supabase-js`

---

## Test 1: Environment Variables

```bash
# Check .env.local has the new variables
cat .env.local | grep SUPABASE
```

**Expected output:**
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...
SUPABASE_SERVICE_KEY=eyJhbGc...
```

**If missing:** Add them! See `ENV_VARIABLES_NEEDED.md`

---

## Test 2: Database Connection

```bash
cd backend
node scripts/test-supabase.js
```

**Expected output:**
```
🧪 Testing Supabase Connection

✅ Environment variables found
✅ Connected to Supabase!

2️⃣  Checking database tables...
   ✅ Table 'token_price_cache' exists
   ✅ Table 'wallet_trades_cache' exists
   ✅ Table 'copy_trading_targets' exists
   ... (8 total tables)

3️⃣  Testing write access...
   ✅ Write successful!

🎉 All tests passed!
```

**If failed:**
- Check migration SQL was run
- Check API keys are correct
- Check database isn't paused

---

## Test 3: API Route Update

**Backup old route:**
```bash
cd ../..  # Back to root
mv src/app/api/solana/backtest/route.ts src/app/api/solana/backtest/route.backup.ts
```

**Use new cached version:**
```bash
mv src/app/api/solana/backtest/route-with-caching.ts src/app/api/solana/backtest/route.ts
```

**Verify file exists:**
```bash
ls -la src/app/api/solana/backtest/route.ts
```

Should see the file with recent timestamp.

---

## Test 4: Frontend Works

```bash
npm run dev
```

**Open browser:**
```
http://localhost:3000/solana-backtest
```

**Should see:**
- Input fields for token/wallet
- Timeframe selector
- "RUN BACKTEST" button
- Empty chart placeholder

**If page doesn't load:**
- Check console for errors
- Make sure dev server started successfully

---

## Test 5: First Backtest (Fresh Data)

**In browser, enter:**
- **Token Address:** `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` (USDC)
- **Timeframe:** 1h
- **Lookback Days:** 7

**Click "RUN BACKTEST"**

**Watch terminal output:**
```
[Backtest] Token: EPj..., Timeframe: 1h, Lookback: 7d
[Backtest] Cache outdated or missing, fetching fresh data...
[Backtest] Fetched 168 new candles, caching...
```

**In browser, should see:**
- Chart with candlesticks ✅
- Backtest results (win rate, profit, etc.) ✅
- Loading states worked ✅

**Time:** ~5-10 seconds (fetching from Birdeye)

---

## Test 6: Second Backtest (Cached Data)

**Run EXACT SAME backtest again:**
- Same token
- Same timeframe
- Same lookback

**Click "RUN BACKTEST"**

**Watch terminal output:**
```
[Backtest] Token: EPj..., Timeframe: 1h, Lookback: 7d
[Backtest] Using 168 cached candles (fresh)
```

**Notice:**
- Much faster! (~1 second) ✅
- No "fetching fresh data" message ✅
- Same chart appears ✅

**This means caching works!** 🎉

---

## Test 7: Verify Data in Supabase

**Go to Supabase Dashboard:**
1. Table Editor
2. Click `token_price_cache` table
3. Should see rows!

**Each row should have:**
- token_address: `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`
- timeframe: `1h`
- timestamp: Unix timestamps
- open, high, low, close: Price values
- updated_at: Recent timestamp

**If you see data:** Caching is working! ✅

---

## Test 8: Incremental Update

**Wait 1 hour, then run backtest again**

**Terminal should show:**
```
[Backtest] Cache outdated or missing, fetching fresh data...
[Backtest] Fetched 1 new candles, caching...
[Backtest] Using 169 cached candles (fresh)
```

**Notice:**
- Only fetched 1 NEW candle ✅
- Merged with 168 cached = 169 total ✅
- Saved 167 API calls! ✅

---

## Test 9: Different Token

**Try a different token:**
- **Token:** `So11111111111111111111111111111111111111112` (Wrapped SOL)
- **Timeframe:** 1h
- **Lookback:** 7 days

**Should:**
- Fetch fresh data (no cache yet)
- Cache it
- Second request uses cache

---

## Test 10: Wallet Analysis (Optional)

**Add a wallet address:**
- **Token:** Same USDC
- **Wallet:** `7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU`

**Run backtest**

**Should see:**
- Wallet Analysis section appears ✅
- Shows trades, holdings, P&L ✅

---

## Expected Behavior Summary

| Test | First Run | Second Run | Third Run (1hr later) |
|------|-----------|------------|----------------------|
| API Calls | 168 (full fetch) | 0 (cached) | 1 (incremental) |
| Speed | ~5 sec | ~1 sec | ~2 sec |
| Candles | 168 | 168 | 169 |

---

## Common Issues

### "Missing Supabase env vars"
- Add to .env.local
- Restart dev server

### "Connection failed"
- Check migration SQL was run
- Check API keys are correct
- Wake database if paused

### "No data in cache"
- Normal for first run!
- Second run should use cache

### "Failed to fetch data"
- Birdeye API limit reached? (free tier: 100/day)
- Will use Jupiter fallback automatically

---

## Success Criteria

✅ Test 2: Database connection works
✅ Test 5: First backtest fetches and caches data
✅ Test 6: Second backtest is instant (uses cache)
✅ Test 7: Data visible in Supabase table

**If all 4 pass: System is working perfectly!** 🎉

---

## Performance Metrics

After running 10 backtests on same token:

**Without caching:**
- API calls: 10 × 168 = 1,680 calls
- Cost: ~$5 (if over free tier)

**With caching:**
- API calls: 168 (first) + 9 × 0 (cached) = 168 calls
- Cost: $0 (under free tier)

**Savings: 90% fewer API calls!** 🚀

---

## Next Steps

Once all tests pass:

1. Try different tokens
2. Try different timeframes (5m, 15m, 4h, 1d)
3. Add wallet tracking
4. Check Supabase dashboard to see cache growing

---

You're all set! The intelligent caching system is live.
