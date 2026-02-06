-- Migration 030: Add WETH Tracking Tables
-- Adds tables for comprehensive WETH flow tracking:
-- - tracking_state: Tracks last processed block per data source for resume capability
-- - fee_distributions: Tracks FeesDistributedWETH events from staking contract
-- - weth_transfers: Tracks all WETH transfers between key addresses
-- - Updates fee_burns table with additional fields

-- ============================================================================
-- 1. TRACKING STATE TABLE
-- ============================================================================
-- Tracks last processed block per data source for resume capability
CREATE TABLE IF NOT EXISTS tracking_state (
    id SERIAL PRIMARY KEY,
    source_name TEXT UNIQUE NOT NULL,
    last_processed_block BIGINT NOT NULL,
    last_processed_timestamp TIMESTAMPTZ,
    total_processed INTEGER DEFAULT 0,
    last_updated TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tracking_state_source ON tracking_state(source_name);
CREATE INDEX IF NOT EXISTS idx_tracking_state_updated ON tracking_state(last_updated DESC);

COMMENT ON TABLE tracking_state IS 'Tracks last processed block per data source for resume capability';
COMMENT ON COLUMN tracking_state.source_name IS 'Data source name: lp_fee_claims, distributions, weth_transfers_retake, weth_transfers_fathom';
COMMENT ON COLUMN tracking_state.last_processed_block IS 'Last block number successfully processed';

-- ============================================================================
-- 2. FEE DISTRIBUTIONS TABLE
-- ============================================================================
-- Tracks FeesDistributedWETH events from staking contract
CREATE TABLE IF NOT EXISTS fee_distributions (
    id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL,
    block_number BIGINT NOT NULL,
    tx_hash TEXT UNIQUE NOT NULL,
    total_fees NUMERIC NOT NULL,        -- Total WETH distributed
    to_stakers NUMERIC NOT NULL,        -- WETH to stakers
    to_treasury NUMERIC NOT NULL,       -- WETH to treasury
    to_burn NUMERIC NOT NULL,           -- WETH to burn
    staker_percent INTEGER,             -- Percentage at time of distribution
    treasury_percent INTEGER,
    burn_percent INTEGER,
    claim_tx_hash TEXT,                 -- Link to fee_burns if known
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fee_distributions_block ON fee_distributions(block_number);
CREATE INDEX IF NOT EXISTS idx_fee_distributions_timestamp ON fee_distributions(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_fee_distributions_claim_tx ON fee_distributions(claim_tx_hash);
CREATE INDEX IF NOT EXISTS idx_fee_distributions_tx_hash ON fee_distributions(tx_hash);

COMMENT ON TABLE fee_distributions IS 'Tracks FeesDistributedWETH events from staking contract';
COMMENT ON COLUMN fee_distributions.claim_tx_hash IS 'Link to fee_burns.claim_tx_hash if this distribution is from a fee claim';

-- ============================================================================
-- 3. WETH TRANSFERS TABLE
-- ============================================================================
-- Tracks all WETH transfers between key addresses
CREATE TABLE IF NOT EXISTS weth_transfers (
    id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL,
    block_number BIGINT NOT NULL,
    tx_hash TEXT NOT NULL,
    from_address TEXT NOT NULL,
    to_address TEXT NOT NULL,
    amount NUMERIC NOT NULL,
    transfer_type TEXT,  -- 'claim', 'transfer', 'distribution', 'burn'
    related_tx_hash TEXT,  -- Link to related fee_burns or fee_distributions
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weth_transfers_from ON weth_transfers(from_address, block_number);
CREATE INDEX IF NOT EXISTS idx_weth_transfers_to ON weth_transfers(to_address, block_number);
CREATE INDEX IF NOT EXISTS idx_weth_transfers_block ON weth_transfers(block_number);
CREATE INDEX IF NOT EXISTS idx_weth_transfers_type ON weth_transfers(transfer_type);
CREATE INDEX IF NOT EXISTS idx_weth_transfers_related ON weth_transfers(related_tx_hash);

COMMENT ON TABLE weth_transfers IS 'Tracks all WETH transfers between key addresses (RETAKE, Fathom, Staking, Burn)';
COMMENT ON COLUMN weth_transfers.transfer_type IS 'Type: claim (from fee locker), transfer (between wallets), distribution (to staking), burn (to burn address)';
COMMENT ON COLUMN weth_transfers.related_tx_hash IS 'Link to fee_burns.claim_tx_hash or fee_distributions.tx_hash';

-- ============================================================================
-- 4. UPDATE FEE_BURNS TABLE
-- ============================================================================
-- Add additional fields to fee_burns for better tracking

-- Add source column (if not exists)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'fee_burns' AND column_name = 'source'
    ) THEN
        ALTER TABLE fee_burns ADD COLUMN source TEXT DEFAULT 'automatic' CHECK (source IN ('automatic', 'backfilled', 'manual'));
    END IF;
END $$;

-- Add distribution_tx_hash column (if not exists)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'fee_burns' AND column_name = 'distribution_tx_hash'
    ) THEN
        ALTER TABLE fee_burns ADD COLUMN distribution_tx_hash TEXT;
    END IF;
END $$;

-- Add block_number column (if not exists)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'fee_burns' AND column_name = 'block_number'
    ) THEN
        ALTER TABLE fee_burns ADD COLUMN block_number BIGINT;
    END IF;
END $$;

-- Add index on distribution_tx_hash
CREATE INDEX IF NOT EXISTS idx_fee_burns_distribution_tx ON fee_burns(distribution_tx_hash);
CREATE INDEX IF NOT EXISTS idx_fee_burns_block_number ON fee_burns(block_number);
CREATE INDEX IF NOT EXISTS idx_fee_burns_source ON fee_burns(source);

-- ============================================================================
-- 5. ENABLE RLS (Optional - for future)
-- ============================================================================
-- Allow public read access (for stats display)
ALTER TABLE tracking_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_distributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE weth_transfers ENABLE ROW LEVEL SECURITY;

-- Public read access
CREATE POLICY "Allow public read access to tracking_state" ON tracking_state FOR SELECT TO public USING (true);
CREATE POLICY "Allow public read access to fee_distributions" ON fee_distributions FOR SELECT TO public USING (true);
CREATE POLICY "Allow public read access to weth_transfers" ON weth_transfers FOR SELECT TO public USING (true);

-- Service role can insert/update
CREATE POLICY "Allow service role to modify tracking_state" ON tracking_state FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Allow service role to modify fee_distributions" ON fee_distributions FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Allow service role to modify weth_transfers" ON weth_transfers FOR ALL TO service_role USING (true) WITH CHECK (true);
