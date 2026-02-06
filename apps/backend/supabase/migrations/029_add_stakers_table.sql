-- Migration: Add stakers table to track currently staked users
-- This table tracks active stakers (one record per wallet address)
-- Similar to user_sentiment_insights, with PFP caching from Neynar
--
-- SAFE OPERATIONS:
-- - Creates a NEW table (doesn't modify existing tables)
-- - Uses IF NOT EXISTS to prevent errors if table already exists
-- - No data deletion or modification of existing tables

CREATE TABLE IF NOT EXISTS stakers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wallet_address TEXT NOT NULL UNIQUE,
    fid INTEGER,
    username TEXT,
    pfp_url TEXT,
    total_staked NUMERIC NOT NULL DEFAULT 0,
    total_weighted_stake NUMERIC NOT NULL DEFAULT 0,
    position_count INTEGER NOT NULL DEFAULT 0,
    first_staked_at TIMESTAMPTZ,
    last_staked_at TIMESTAMPTZ,
    last_unstaked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_stakers_wallet_address ON stakers(wallet_address);
CREATE INDEX IF NOT EXISTS idx_stakers_fid ON stakers(fid) WHERE fid IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_stakers_total_staked ON stakers(total_staked DESC);
CREATE INDEX IF NOT EXISTS idx_stakers_total_weighted_stake ON stakers(total_weighted_stake DESC);
CREATE INDEX IF NOT EXISTS idx_stakers_last_staked_at ON stakers(last_staked_at DESC);
CREATE INDEX IF NOT EXISTS idx_stakers_pfp_url ON stakers(pfp_url) WHERE pfp_url IS NOT NULL;

-- Enable RLS (REQUIRED for policies to work!)
ALTER TABLE stakers ENABLE ROW LEVEL SECURITY;

-- RLS Policies - Allow public read access (for OGs display)
DROP POLICY IF EXISTS "Public read access on stakers" ON stakers;
DROP POLICY IF EXISTS "Public insert access on stakers" ON stakers;
DROP POLICY IF EXISTS "Public update access on stakers" ON stakers;

CREATE POLICY "Public read access on stakers"
    ON stakers FOR SELECT
    USING (true);

-- Allow backend to insert/update (using service role key)
CREATE POLICY "Public insert access on stakers"
    ON stakers FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Public update access on stakers"
    ON stakers FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- Add comments
COMMENT ON TABLE stakers IS 'Active stakers tracking - one record per wallet address with current stake totals and cached profile info from Neynar';
COMMENT ON COLUMN stakers.wallet_address IS 'Wallet address of the staker (unique)';
COMMENT ON COLUMN stakers.fid IS 'Farcaster ID (cached from Neynar via IdentityService.resolveWalletToUser)';
COMMENT ON COLUMN stakers.username IS 'Farcaster username (cached from Neynar)';
COMMENT ON COLUMN stakers.pfp_url IS 'Profile picture URL (cached from Neynar/Farcaster)';
COMMENT ON COLUMN stakers.total_staked IS 'Current total FATHOM staked (sum of all active positions)';
COMMENT ON COLUMN stakers.total_weighted_stake IS 'Current total weighted stake (for reward calculations)';
COMMENT ON COLUMN stakers.position_count IS 'Number of active staking positions';
COMMENT ON COLUMN stakers.first_staked_at IS 'Timestamp of first stake';
COMMENT ON COLUMN stakers.last_staked_at IS 'Timestamp of most recent stake';
COMMENT ON COLUMN stakers.last_unstaked_at IS 'Timestamp of most recent unstake (if all positions are unstaked, this helps track)';
