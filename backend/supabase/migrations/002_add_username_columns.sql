-- Migration: Add username/FID support to copy_trading_targets
-- This extends the table to support tracking users by username/FID in addition to wallet addresses
--
-- IMPORTANT: This migration makes wallet_address nullable and changes its unique constraint.
-- This is intentional to support username-based tracking (where wallet_address can be NULL).
-- Existing wallet-based entries will remain valid (they'll have wallet_address set).
-- New username-based entries can have wallet_address = NULL.
--
-- DESTRUCTIVE CHANGES:
-- 1. Makes wallet_address nullable (DESTRUCTIVE but safe - existing data unchanged)
-- 2. Drops unique constraint on wallet_address (replaced with partial unique index)
-- 3. Drops/recreates RLS policies (to update permissions for frontend access)
--
-- If this table already has data, ensure all rows have wallet_address set before running this migration.
-- After migration, you can add rows with username but NULL wallet_address.

-- Add new columns for username-based tracking
ALTER TABLE copy_trading_targets
ADD COLUMN IF NOT EXISTS username TEXT,
ADD COLUMN IF NOT EXISTS fid INTEGER,
ADD COLUMN IF NOT EXISTS label TEXT,
ADD COLUMN IF NOT EXISTS pfp_url TEXT,
ADD COLUMN IF NOT EXISTS max_allocation NUMERIC;

-- Make wallet_address nullable since we can now track by username alone
-- This allows rows with only username (wallet_address = NULL)
ALTER TABLE copy_trading_targets
ALTER COLUMN wallet_address DROP NOT NULL;

-- Drop the existing unique constraint on wallet_address (if it exists)
-- We'll replace it with a partial unique index that only enforces uniqueness when wallet_address is NOT NULL
-- This allows multiple NULLs but keeps wallet_address unique when provided
ALTER TABLE copy_trading_targets
DROP CONSTRAINT IF EXISTS copy_trading_targets_wallet_address_key;

-- Create a partial unique index for wallet_address (only when NOT NULL)
-- This preserves uniqueness for wallet-based entries while allowing username-only entries
CREATE UNIQUE INDEX IF NOT EXISTS idx_copy_targets_wallet_address_unique
ON copy_trading_targets(wallet_address)
WHERE wallet_address IS NOT NULL;

-- Add unique constraint on username (one record per username)
-- This constraint is required for ON CONFLICT to work properly
-- We'll also create a partial index for query performance
ALTER TABLE copy_trading_targets
ADD CONSTRAINT copy_trading_targets_username_unique UNIQUE (username);

-- Add partial index for faster queries on username (even though we have a constraint)
CREATE INDEX IF NOT EXISTS idx_copy_targets_username
ON copy_trading_targets(username)
WHERE username IS NOT NULL;

-- Add index on fid for faster lookups
CREATE INDEX IF NOT EXISTS idx_copy_targets_fid
ON copy_trading_targets(fid)
WHERE fid IS NOT NULL;

-- Add composite index for active username targets
CREATE INDEX IF NOT EXISTS idx_copy_targets_active_username
ON copy_trading_targets(active, username)
WHERE active = true AND username IS NOT NULL;

-- Update the comment to reflect new structure
COMMENT ON TABLE copy_trading_targets IS 'Copy trading targets tracked by username/FID or wallet address';

-- RLS Policies for copy_trading_targets
-- Drop existing policies if they exist, then create new ones
DROP POLICY IF EXISTS "Public read access on copy targets" ON copy_trading_targets;
DROP POLICY IF EXISTS "Public insert access on copy targets" ON copy_trading_targets;
DROP POLICY IF EXISTS "Public update access on copy targets" ON copy_trading_targets;
DROP POLICY IF EXISTS "Public delete access on copy targets" ON copy_trading_targets;

-- Allow public read access for username-based targets (frontend access)
CREATE POLICY "Public read access on copy targets"
    ON copy_trading_targets FOR SELECT
    USING (true);

-- Allow public insert/update for username-based targets (frontend can add targets)
CREATE POLICY "Public insert access on copy targets"
    ON copy_trading_targets FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Public update access on copy targets"
    ON copy_trading_targets FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- Allow public delete access (frontend can remove targets)
CREATE POLICY "Public delete access on copy targets"
    ON copy_trading_targets FOR DELETE
    USING (true);

