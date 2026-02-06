-- Fee Burns Table - Track all fee claim and burn events
CREATE TABLE IF NOT EXISTS fee_burns (
    id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    weth_claimed NUMERIC NOT NULL,
    weth_for_burn NUMERIC NOT NULL,
    fathom_burned NUMERIC NOT NULL,
    usd_value NUMERIC,
    claim_tx_hash TEXT NOT NULL,
    swap_tx_hash TEXT NOT NULL,
    burn_tx_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_fee_burns_timestamp ON fee_burns(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_fee_burns_burn_tx_hash ON fee_burns(burn_tx_hash);
CREATE INDEX IF NOT EXISTS idx_fee_burns_claim_tx_hash ON fee_burns(claim_tx_hash);
