-- Migration: Add user_staking_quests table for tracking staking quest progress
-- Tracks when users stake tokens and claim staking rewards for quest achievements

CREATE TABLE IF NOT EXISTS user_staking_quests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- User identification
    wallet_address TEXT NOT NULL,
    fid BIGINT, -- Optional Farcaster FID if available

    -- Quest tracking
    quest_type TEXT NOT NULL CHECK (quest_type IN ('STAKE_TOKENS', 'CLAIM_REWARDS')),

    -- Transaction verification
    tx_hash TEXT NOT NULL UNIQUE, -- Ethereum transaction hash
    block_number BIGINT, -- Block number for verification
    tx_timestamp TIMESTAMPTZ, -- Transaction timestamp

    -- Quest-specific data
    stake_amount TEXT, -- Amount staked (for STAKE_TOKENS quest)
    reward_amount TEXT, -- Amount claimed (for CLAIM_REWARDS quest)
    lock_period BIGINT, -- Lock period in seconds (for STAKE_TOKENS quest)

    -- Status tracking
    is_valid BOOLEAN DEFAULT TRUE, -- Can invalidate if transaction reverted
    verified_at TIMESTAMPTZ DEFAULT NOW(),

    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Constraints
    CONSTRAINT valid_quest_type CHECK (quest_type IN ('STAKE_TOKENS', 'CLAIM_REWARDS'))
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_staking_quests_wallet ON user_staking_quests(wallet_address);
CREATE INDEX IF NOT EXISTS idx_staking_quests_fid ON user_staking_quests(fid) WHERE fid IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_staking_quests_type ON user_staking_quests(quest_type);
CREATE INDEX IF NOT EXISTS idx_staking_quests_tx_hash ON user_staking_quests(tx_hash);
CREATE INDEX IF NOT EXISTS idx_staking_quests_valid ON user_staking_quests(wallet_address, quest_type, is_valid) WHERE is_valid = TRUE;

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_staking_quests_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update updated_at
CREATE TRIGGER staking_quests_updated_at
    BEFORE UPDATE ON user_staking_quests
    FOR EACH ROW
    EXECUTE FUNCTION update_staking_quests_updated_at();

-- Function to get user's staking quest progress
CREATE OR REPLACE FUNCTION get_user_staking_quest_progress(p_wallet_address TEXT)
RETURNS TABLE (
    has_staked BOOLEAN,
    has_claimed_rewards BOOLEAN,
    total_stakes INT,
    total_claims INT,
    first_stake_at TIMESTAMPTZ,
    last_claim_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        COUNT(*) FILTER (WHERE quest_type = 'STAKE_TOKENS' AND is_valid = TRUE) > 0 AS has_staked,
        COUNT(*) FILTER (WHERE quest_type = 'CLAIM_REWARDS' AND is_valid = TRUE) > 0 AS has_claimed_rewards,
        COUNT(*) FILTER (WHERE quest_type = 'STAKE_TOKENS' AND is_valid = TRUE)::INT AS total_stakes,
        COUNT(*) FILTER (WHERE quest_type = 'CLAIM_REWARDS' AND is_valid = TRUE)::INT AS total_claims,
        MIN(verified_at) FILTER (WHERE quest_type = 'STAKE_TOKENS' AND is_valid = TRUE) AS first_stake_at,
        MAX(verified_at) FILTER (WHERE quest_type = 'CLAIM_REWARDS' AND is_valid = TRUE) AS last_claim_at
    FROM user_staking_quests
    WHERE wallet_address = p_wallet_address;
END;
$$ LANGUAGE plpgsql;

-- Enable RLS (if needed in the future)
-- ALTER TABLE user_staking_quests ENABLE ROW LEVEL SECURITY;

-- Grant permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE ON user_staking_quests TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_user_staking_quest_progress TO authenticated;

COMMENT ON TABLE user_staking_quests IS 'Tracks user staking quest progress (stake tokens and claim rewards)';
COMMENT ON COLUMN user_staking_quests.quest_type IS 'Type of quest: STAKE_TOKENS or CLAIM_REWARDS';
COMMENT ON COLUMN user_staking_quests.tx_hash IS 'Transaction hash - used to verify on-chain';
COMMENT ON FUNCTION get_user_staking_quest_progress IS 'Returns user staking quest progress: has staked, has claimed, counts, timestamps';
