# How to Apply Supabase Migrations

You have a complete set of migrations in `supabase/migrations/`. Here's how to apply them.

## Quick Fix for Current Error

The error you're seeing is: `Could not find the function public.get_goals(only_in_progress, query_roomId, row_count)`

**Quick solution:** Apply migration `017_verify_and_fix_functions.sql` which creates this function.

## Method 1: Supabase Dashboard (Recommended)

1. Go to your Supabase Dashboard:
   - https://supabase.com/dashboard/project/YOUR_SUPABASE_PROJECT_ID/sql/new

2. Apply migrations in this order:
   - `001_initial_schema.sql` - Base tables
   - `002_add_username_columns.sql` - Username support
   - `003_add_user_sentiment_table.sql` - Sentiment tracking
   - `004_add_faucet_claims_table.sql` - Faucet system
   - `005_add_eth_amount_to_faucet_claims.sql` - ETH amounts
   - `006_add_seller_status_to_faucet_claims.sql` - Seller tracking
   - `007_add_fee_burns_table.sql` - Fee burns
   - `008_add_nft_mints_table.sql` - NFT mints
   - `009_add_elizaos_tables.sql` - **ElizaOS core tables (accounts, rooms, participants, goals)**
   - `010_create_room_function.sql` - Room creation function
   - `011_add_memories_table.sql` - Memories table
   - `012_add_messages_table_and_get_goals.sql` - Messages and get_goals function
   - `014_ensure_functions_exposed.sql` - Function exposure fixes
   - `015_fix_postgrest_exposure.sql` - PostgREST fixes
   - `016_auto_refresh_postgrest_cache.sql` - Cache refresh
   - `017_verify_and_fix_functions.sql` - **Final function verification (fixes your current error)**

3. For each migration:
   - Copy the entire file content
   - Paste into SQL Editor
   - Click "Run"
   - Wait for success message

## Method 2: Using PowerShell Scripts

### Check Migration Status
```powershell
cd backend
.\scripts\check-migrations-status.ps1
```

### Apply All Migrations (Dry Run)
```powershell
cd backend
.\scripts\apply-all-migrations.ps1 -DryRun
```

### Apply All Migrations
```powershell
cd backend
.\scripts\apply-all-migrations.ps1
```

### Apply Single Migration
```powershell
cd backend
.\scripts\apply-all-migrations.ps1 -MigrationNumber "017"
```

## Method 3: Direct SQL Connection (if you have psql)

If you have PostgreSQL client installed and direct database access:

```powershell
cd backend
Get-Content supabase/migrations/017_verify_and_fix_functions.sql | psql "postgresql://postgres:[YOUR-PASSWORD]@db.YOUR_SUPABASE_PROJECT_ID.supabase.co:5432/postgres"
```

## What Each Migration Does

| Migration | Purpose |
|-----------|---------|
| 001 | Base schema (token_price_cache, accounts, etc.) |
| 002 | Username columns for accounts |
| 003 | User sentiment tracking |
| 004-006 | Faucet system tables |
| 007-008 | Fee burns and NFT mints |
| **009** | **ElizaOS tables (accounts, rooms, participants, goals)** |
| **010** | **create_room() function** |
| **011** | **Memories table** |
| **012** | **Messages table and get_goals() function** |
| 014-015 | Function exposure fixes for PostgREST |
| 016 | Auto-refresh PostgREST cache |
| **017** | **Final verification and fixes (solves your error!)** |

## Critical Migrations for Eliza

These are the ones that fix your current error:

- `009_add_elizaos_tables.sql` - Creates goals table
- `012_add_messages_table_and_get_goals.sql` - Creates get_goals function
- `017_verify_and_fix_functions.sql` - Ensures get_goals is properly exposed

## After Applying Migrations

1. **Restart your backend server** - The new schema will be available
2. **Test the Telegram bot** - It should now work without the get_goals error
3. **Verify in Supabase Dashboard** - Check that tables and functions exist

## Troubleshooting

### "Function already exists" errors
- These are safe to ignore (migrations use `IF NOT EXISTS` or `DROP IF EXISTS`)

### "Permission denied" errors
- Make sure you're using the service_role key or have admin access

### "Table does not exist" errors
- Apply migrations in order, starting from 001

### PostgREST cache issues
- Migration 016 and 017 handle this automatically
- You can also manually refresh: `NOTIFY pgrst, 'reload schema';`

## Quick Reference

**Your Supabase Project:** YOUR_SUPABASE_PROJECT_ID
**Dashboard URL:** https://supabase.com/dashboard/project/YOUR_SUPABASE_PROJECT_ID
**SQL Editor:** https://supabase.com/dashboard/project/YOUR_SUPABASE_PROJECT_ID/sql/new
