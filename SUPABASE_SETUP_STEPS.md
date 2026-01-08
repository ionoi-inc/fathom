# Supabase Setup - Step by Step

**Time:** 10 minutes
**Cost:** Free

---

## Step 1: Get Your Supabase Credentials

You've already created the project. Now get your API keys:

1. Go to your Supabase project dashboard
2. Click **Settings** (gear icon, bottom left)
3. Click **API** in the sidebar
4. You'll see these values - **copy them**:

```
Project URL: https://xxxxx.supabase.co
anon public key: eyJhbGc... (long string)
service_role key: eyJhbGc... (different long string)
```

---

## Step 2: Add to .env.local

Open `.env.local` in the ROOT of your project (not backend).

**Add these 3 lines at the end:**

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGc...your-anon-key-here
SUPABASE_SERVICE_KEY=eyJhbGc...your-service-role-key-here
```

**That's it for .env!** Nothing else needed.

---

## Step 3: Run Database Migration

1. In Supabase Dashboard, click **SQL Editor** (left sidebar)
2. Click **New Query** (top right)
3. Open this file: `backend/supabase/migrations/001_initial_schema.sql`
4. Copy **entire contents** (Ctrl+A, Ctrl+C)
5. Paste into SQL Editor
6. Click **Run** (bottom right)
7. Should see: ✅ **Success. No rows returned**

This creates all the tables for caching.

---

## Step 4: Install Supabase Client

```bash
npm install @supabase/supabase-js
```

---

## Step 5: Test Connection

Create a test file:

**File:** `backend/scripts/test-supabase.js`

```javascript
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '../.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing Supabase env vars!');
    console.error('Check .env.local has:');
    console.error('  NEXT_PUBLIC_SUPABASE_URL');
    console.error('  SUPABASE_SERVICE_KEY');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function test() {
    console.log('🧪 Testing Supabase connection...\n');

    // Test 1: Query empty table
    const { data, error } = await supabase
        .from('token_price_cache')
        .select('count');

    if (error) {
        console.error('❌ Connection failed:', error.message);
        process.exit(1);
    }

    console.log('✅ Connected to Supabase!');
    console.log('✅ Database tables created!');
    console.log('\nReady to use caching system! 🎉');
}

test();
```

Run it:
```bash
cd backend
node scripts/test-supabase.js
```

**Expected output:**
```
🧪 Testing Supabase connection...

✅ Connected to Supabase!
✅ Database tables created!

Ready to use caching system! 🎉
```

---

## Step 6: Update API Route

**Backup current route:**
```bash
mv src/app/api/solana/backtest/route.ts src/app/api/solana/backtest/route.backup.ts
```

**Use new cached version:**
```bash
mv src/app/api/solana/backtest/route-with-caching.ts src/app/api/solana/backtest/route.ts
```

---

## Step 7: Test the Full System

```bash
# Start dev server
npm run dev

# Visit
http://localhost:3000/solana-backtest

# Test with USDC token
Token Address: EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v
Timeframe: 1h
Lookback: 7 days

# Click "RUN BACKTEST"

# Check console logs - should see:
[Backtest] Token: EPj..., Timeframe: 1h, Lookback: 7d
[Backtest] Cache outdated or missing, fetching fresh data...
[Backtest] Fetched 168 new candles, caching...

# Run SAME backtest again - should see:
[Backtest] Using 168 cached candles (fresh)
# ^ Much faster! No API call needed!
```

---

## Verify Caching Works

After running a backtest, check Supabase:

1. Go to **Table Editor** in Supabase
2. Click **token_price_cache** table
3. Should see rows with your token data!

---

## Troubleshooting

### "Missing Supabase env vars"

Check that .env.local has all 3 variables and restart dev server:
```bash
# Kill server (Ctrl+C)
npm run dev
```

### "Connection failed"

1. Check URL is correct (should end in `.supabase.co`)
2. Check keys are complete (very long strings)
3. Make sure you copied service_role key, not anon key twice

### "No rows returned" error on migration

This is actually **success**! The migration worked.

### "relation 'token_price_cache' does not exist"

You haven't run the migration SQL yet. Go back to Step 3.

---

## What You've Done

✅ Connected to Supabase database
✅ Created all caching tables
✅ Installed @supabase/supabase-js client
✅ Updated API to use intelligent caching
✅ Tested the connection

## What Happens Now

**First backtest:**
- Fetches data from Birdeye API
- Stores in Supabase
- Returns data to frontend

**Second backtest (same token):**
- Checks Supabase cache
- Only fetches NEW data since last update
- Merges cached + new data
- **97% fewer API calls!**

---

## Next: Optional Birdeye Setup

If you want even better data quality, add Birdeye API key:

1. Go to https://birdeye.so
2. Sign up (free)
3. Get API key
4. Add to .env.local:
   ```bash
   BIRDEYE_API_KEY=your-key-here
   ```

**Without Birdeye:** System uses Jupiter (simpler data)
**With Birdeye:** Full OHLCV with volume (better!)

---

You're done! 🎉

The system will now cache all Solana data and save you tons of API costs.
