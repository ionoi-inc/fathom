-- Migration: Add user_quest_shares table for tracking Social Pioneer quest progress
-- Tracks which days users have shared casts, records cast hashes to detect deletions

CREATE TABLE IF NOT EXISTS user_quest_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    -- User identification
    fid BIGINT NOT NULL,
    wallet_address TEXT,

    -- Quest tracking
    day_number INT NOT NULL CHECK (day_number >= 1 AND day_number <= 14),
    achievement_type TEXT DEFAULT 'SOCIAL_PIONEER', -- For future quest types

    -- Cast verification
    cast_hash TEXT NOT NULL,          -- Farcaster cast hash (0x...)
    cast_text TEXT,                   -- What they actually posted
    verified_at TIMESTAMPTZ DEFAULT NOW(),

    -- Status tracking
    is_valid BOOLEAN DEFAULT TRUE,    -- Can invalidate if cast deleted later
    invalidated_at TIMESTAMPTZ,
    invalidation_reason TEXT,

    -- Metadata
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Constraints
    UNIQUE(fid, day_number),          -- One share per day per user
    CONSTRAINT valid_day_number CHECK (day_number >= 1 AND day_number <= 14)
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_quest_shares_fid ON user_quest_shares(fid);
CREATE INDEX IF NOT EXISTS idx_quest_shares_wallet ON user_quest_shares(wallet_address) WHERE wallet_address IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_quest_shares_cast_hash ON user_quest_shares(cast_hash);
CREATE INDEX IF NOT EXISTS idx_quest_shares_valid ON user_quest_shares(fid, is_valid) WHERE is_valid = TRUE;

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_quest_shares_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update updated_at
CREATE TRIGGER quest_shares_updated_at
    BEFORE UPDATE ON user_quest_shares
    FOR EACH ROW
    EXECUTE FUNCTION update_quest_shares_updated_at();

-- Function to get user's quest progress
CREATE OR REPLACE FUNCTION get_user_quest_progress(p_fid BIGINT)
RETURNS TABLE (
    total_shares INT,
    consecutive_streak INT,
    days_completed INT[],
    is_eligible BOOLEAN
) AS $$
DECLARE
    v_shares RECORD;
    v_streak INT := 0;
    v_max_streak INT := 0;
    v_prev_day INT := 0;
    v_days INT[] := ARRAY[]::INT[];
BEGIN
    -- Get all valid shares ordered by day
    FOR v_shares IN
        SELECT day_number
        FROM user_quest_shares
        WHERE fid = p_fid
          AND is_valid = TRUE
        ORDER BY day_number
    LOOP
        v_days := array_append(v_days, v_shares.day_number);

        -- Calculate consecutive streak
        IF v_shares.day_number = v_prev_day + 1 THEN
            v_streak := v_streak + 1;
        ELSE
            v_streak := 1;
        END IF;

        IF v_streak > v_max_streak THEN
            v_max_streak := v_streak;
        END IF;

        v_prev_day := v_shares.day_number;
    END LOOP;

    -- Return results
    RETURN QUERY SELECT
        array_length(v_days, 1)::INT AS total_shares,
        v_max_streak AS consecutive_streak,
        v_days AS days_completed,
        (v_max_streak >= 7 OR array_length(v_days, 1) >= 14) AS is_eligible;
END;
$$ LANGUAGE plpgsql;

-- Grant permissions (adjust as needed for your setup)
-- GRANT SELECT, INSERT, UPDATE ON user_quest_shares TO authenticated;
-- GRANT EXECUTE ON FUNCTION get_user_quest_progress TO authenticated;

COMMENT ON TABLE user_quest_shares IS 'Tracks user quest shares for Social Pioneer achievement (7 consecutive days OR 14 total)';
COMMENT ON COLUMN user_quest_shares.cast_hash IS 'Farcaster cast hash - can be verified later to check if cast was deleted';
COMMENT ON COLUMN user_quest_shares.is_valid IS 'Set to false if cast is deleted or invalidated';
COMMENT ON FUNCTION get_user_quest_progress IS 'Returns user quest progress: total shares, streak, days completed, eligibility';
