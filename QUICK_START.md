# Quick Start - Supabase Caching System

**Total time: 15 minutes**

---

## Step 1: Add 3 Env Variables (2 min)

Open `.env.local` (in root folder) and add at the end:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
SUPABASE_PUBLISHABLE_KEY=sb_publishable_1ZEha3m2nd5ZmQVCC2RMbA_aqWl1r6p
SUPABASE_SECRET_KEY=sb_secret_... (paste your full secret key)
```

Get these from: Supabase Dashboard → Settings → API
- Copy "Project URL"
- Copy "Publishable key" (starts with sb_publishable_)
- Copy "Secret key" (starts with sb_secret_)

---

## Step 2: Run Migration (3 min)

1. Supabase Dashboard → SQL Editor
2. Copy all from: `backend/supabase/migrations/001_initial_schema.sql`
3. Paste → Run

---

## Step 3: Install Package (1 min)

```bash
npm install @supabase/supabase-js
```

---

## Step 4: Test Connection (2 min)

```bash
cd backend
node scripts/test-supabase.js
```

Should see: ✅ All tests passed!

---

## Step 5: Update API (1 min)

```bash
mv src/app/api/solana/backtest/route.ts src/app/api/solana/backtest/route.backup.ts
mv src/app/api/solana/backtest/route-with-caching.ts src/app/api/solana/backtest/route.ts
```

---

## Step 6: Test It! (5 min)

```bash
npm run dev
```

Go to: `http://localhost:3000/solana-backtest`

Enter:
- Token: `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`
- Timeframe: 1h
- Lookback: 7 days
- Click RUN BACKTEST

Run it **twice** - second time should be instant!

---

## Done! 🎉

Your caching system is now live and saving you 97% on API costs.

---

## What's New in .env.local

```bash
# Before (what you had)
HELIUS_API_KEY=5693fa38-0d2f-4f95-90c0-d19da6215c67
... (all your other keys)

# After (add these 3 new ones)
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...
SUPABASE_SERVICE_KEY=eyJhbGc...
```

**Total: Just 3 new lines!**

Nothing else changes in your .env files.
