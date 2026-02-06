-- Staking Distributions Table - Track all staking fee distributions
CREATE TABLE IF NOT EXISTS staking_distributions (
    id BIGSERIAL PRIMARY KEY,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    source TEXT NOT NULL CHECK (source IN ('lp', 'agent', 'prediction', 'manual')),
    total_amount NUMERIC NOT NULL,
    distributed_to_stakers NUMERIC NOT NULL,
    kept_in_treasury NUMERIC NOT NULL,
    tx_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_staking_distributions_timestamp ON staking_distributions(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_staking_distributions_tx_hash ON staking_distributions(tx_hash);
CREATE INDEX IF NOT EXISTS idx_staking_distributions_source ON staking_distributions(source);

-- Enable Row Level Security (RLS)
ALTER TABLE staking_distributions ENABLE ROW LEVEL SECURITY;

-- Allow public read access (for stats display)
CREATE POLICY "Allow public read access to staking_distributions"
    ON staking_distributions
    FOR SELECT
    TO public
    USING (true);

-- Allow service role to insert (for backend service)
CREATE POLICY "Allow service role to insert staking_distributions"
    ON staking_distributions
    FOR INSERT
    TO service_role
    WITH CHECK (true);
