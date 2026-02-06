-- Migration: Add NFT mints table
-- This table tracks NFT mint events with FID/wallet tracking and FATHOM amounts
--
-- SAFE OPERATIONS:
-- - Creates a NEW table (doesn't modify existing tables)
-- - Uses IF NOT EXISTS to prevent errors if table already exists
-- - No data deletion or modification of existing tables

CREATE TABLE IF NOT EXISTS nft_mints (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tx_hash TEXT NOT NULL UNIQUE,
    block_number BIGINT NOT NULL,
    minter_address TEXT NOT NULL,
    minter_fid INTEGER,
    minter_username TEXT,
    quantity BIGINT NOT NULL,
    fathom_amount NUMERIC NOT NULL,
    fathom_price_usd NUMERIC,
    usd_value NUMERIC,
    timestamp TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_nft_mints_tx_hash ON nft_mints(tx_hash);
CREATE INDEX IF NOT EXISTS idx_nft_mints_minter_address ON nft_mints(minter_address);
CREATE INDEX IF NOT EXISTS idx_nft_mints_minter_fid ON nft_mints(minter_fid) WHERE minter_fid IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_nft_mints_block_number ON nft_mints(block_number);
CREATE INDEX IF NOT EXISTS idx_nft_mints_timestamp ON nft_mints(timestamp DESC);

-- RLS Policies - Allow public read access
DROP POLICY IF EXISTS "Public read access on nft mints" ON nft_mints;
DROP POLICY IF EXISTS "Public insert access on nft mints" ON nft_mints;
DROP POLICY IF EXISTS "Public update access on nft mints" ON nft_mints;

CREATE POLICY "Public read access on nft mints"
    ON nft_mints FOR SELECT
    USING (true);

CREATE POLICY "Public insert access on nft mints"
    ON nft_mints FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Public update access on nft mints"
    ON nft_mints FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- Add comments
COMMENT ON TABLE nft_mints IS 'NFT mint events tracking with FID/wallet relationship and FATHOM amounts';
COMMENT ON COLUMN nft_mints.fathom_amount IS 'Amount of FATHOM tokens transferred to treasury (in FATHOM, not wei)';
COMMENT ON COLUMN nft_mints.fathom_price_usd IS 'FATHOM price in USD at time of mint';
COMMENT ON COLUMN nft_mints.usd_value IS 'Total USD value of FATHOM transferred to treasury';
