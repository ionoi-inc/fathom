# How to Apply Database Migrations

## What Are Migrations?

Migrations are SQL files that define your database schema (tables, functions, indexes). They need to be run **ONCE on Supabase** (the database), not on your server.

## Where to Run Them

**Run migrations directly in Supabase:**
1. Go to your Supabase dashboard: https://supabase.com/dashboard
2. Select your project
3. Go to SQL Editor
4. Copy/paste each migration file content
5. Run it

**OR use psql from your local machine:**
```powershell
# From backend directory
cd backend
$SUPABASE_URL = "https://YOUR_SUPABASE_PROJECT_ID.supabase.co"
$SUPABASE_KEY = "YOUR_SUPABASE_SECRET_KEY"
$PGHOST = "YOUR_SUPABASE_PROJECT_ID"

# Apply a single migration
Get-Content supabase/migrations/011_add_memories_table.sql | psql -h ${PGHOST}.supabase.co -p 5432 -U postgres -d postgres -W
```

## Migration Files (in order)

1. `001_initial_schema.sql` - Base schema
2. `002_add_username_columns.sql` - Username columns
3. `003_add_user_sentiment_table.sql` - Sentiment tracking
4. `004_add_faucet_claims_table.sql` - Faucet claims table
5. `005_add_eth_amount_to_faucet_claims.sql` - ETH amount column
6. `006_add_seller_status_to_faucet_claims.sql` - Seller tracking
7. `007_add_fee_burns_table.sql` - Fee burns table
8. `008_add_nft_mints_table.sql` - NFT mints table
9. `009_add_elizaos_tables.sql` - ElizaOS core tables (accounts, rooms, participants, etc.)
10. `010_create_room_function.sql` - create_room() function
11. `011_add_memories_table.sql` - Memories table with agentId column

## Important Notes

- **Migrations are NOT run by the server** - they're run once on Supabase
- **The server code expects the schema to exist** - if migrations aren't applied, you'll get errors
- **Run migrations in order** - they build on each other
- **Migrations are idempotent** - using `IF NOT EXISTS` so running them twice is safe

## Why Not in Deploy Script?

The deploy script deploys **code** to the server. Migrations are **database schema changes** that need to be applied to **Supabase** (a separate service). They're two different things:

- **Deploy script**: Deploys code → Server
- **Migrations**: Applies schema → Supabase Database

You can run migrations manually in Supabase dashboard, or create a separate script to apply them via psql.
