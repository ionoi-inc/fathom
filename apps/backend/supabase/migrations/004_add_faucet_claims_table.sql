-- Migration: Add faucet claims table
-- This table tracks faucet claims for FID-wallet relationship tracking
--
-- SAFE OPERATIONS:
-- - Creates a NEW table (doesn't modify existing tables)
-- - Uses IF NOT EXISTS to prevent errors if table already exists
-- - Only drops policies that we create (uses IF EXISTS, won't affect other policies)
-- - No data deletion or modification of existing tables

CREATE TABLE IF NOT EXISTS faucet_claims (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wallet_address TEXT NOT NULL,
    fid INTEGER,
    username TEXT,
    claim_amount NUMERIC NOT NULL,
    tx_hash TEXT NOT NULL UNIQUE,
    claimed_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_faucet_claims_wallet ON faucet_claims(wallet_address);
CREATE INDEX IF NOT EXISTS idx_faucet_claims_fid ON faucet_claims(fid) WHERE fid IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_faucet_claims_tx_hash ON faucet_claims(tx_hash);
CREATE INDEX IF NOT EXISTS idx_faucet_claims_claimed_at ON faucet_claims(claimed_at DESC);

-- RLS Policies - Allow public read access (frontend can check claims)
-- SAFE: DROP IF EXISTS only drops policies we're about to recreate (if they exist)
-- This ensures our policies are correct without affecting any other policies
DROP POLICY IF EXISTS "Public read access on faucet claims" ON faucet_claims;
DROP POLICY IF EXISTS "Public insert access on faucet claims" ON faucet_claims;
DROP POLICY IF EXISTS "Public update access on faucet claims" ON faucet_claims;

CREATE POLICY "Public read access on faucet claims"
    ON faucet_claims FOR SELECT
    USING (true);

-- Allow backend to insert/update (using service role key)
CREATE POLICY "Public insert access on faucet claims"
    ON faucet_claims FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Public update access on faucet claims"
    ON faucet_claims FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- Add comment
COMMENT ON TABLE faucet_claims IS 'Faucet claims tracking for FID-wallet relationship monitoring';

