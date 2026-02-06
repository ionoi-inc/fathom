-- Migration: Add user_quest_shares table for tracking social quest progress
-- This table stores cast hashes to verify users actually posted and detect deletions

CREATE TABLE IF NOT EXISTS user_quest_shares (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fid BIGINT NOT NULL,
    wallet_address TEXT,
    day_number INT NOT NULL CHECK (day_number >= 1 AND day_number <= 14),
    cast_hash TEXT NOT NULL,
    cast_text TEXT,
    verified_at TIMESTAMPTZ DEFAULT NOW(),
    is_valid BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),

    -- Each user can only share once per day number
    UNIQUE(fid, day_number)
);

-- Indexes for efficient lookups
CREATE INDEX IF NOT EXISTS idx_quest_shares_fid ON user_quest_shares(fid);
CREATE INDEX IF NOT EXISTS idx_quest_shares_wallet ON user_quest_shares(wallet_address);
CREATE INDEX IF NOT EXISTS idx_quest_shares_cast_hash ON user_quest_shares(cast_hash);
CREATE INDEX IF NOT EXISTS idx_quest_shares_is_valid ON user_quest_shares(is_valid);

-- Enable RLS
ALTER TABLE user_quest_shares ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can read quest shares (for leaderboards)
CREATE POLICY "Allow public read access" ON user_quest_shares
    FOR SELECT USING (true);

-- Policy: Service role can insert/update
CREATE POLICY "Allow service insert" ON user_quest_shares
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow service update" ON user_quest_shares
    FOR UPDATE USING (true);

-- Function to get user's quest progress
CREATE OR REPLACE FUNCTION get_quest_progress(p_fid BIGINT)
RETURNS TABLE (
    total_shares INT,
    current_streak INT,
    days_completed INT[],
    last_share_date DATE
) AS $$
DECLARE
    v_streak INT := 0;
    v_last_date DATE;
    v_current_date DATE;
    v_days INT[];
BEGIN
    -- Get all valid share days
    SELECT ARRAY_AGG(day_number ORDER BY day_number)
    INTO v_days
    FROM user_quest_shares
    WHERE fid = p_fid AND is_valid = true;

    -- Get last share date
    SELECT DATE(verified_at)
    INTO v_last_date
    FROM user_quest_shares
    WHERE fid = p_fid AND is_valid = true
    ORDER BY verified_at DESC
    LIMIT 1;

    -- Calculate streak (consecutive days from today backwards)
    v_current_date := CURRENT_DATE;
    IF v_last_date IS NOT NULL THEN
        -- If last share was today or yesterday, count streak
        IF v_last_date >= v_current_date - INTERVAL '1 day' THEN
            WITH RECURSIVE streak_calc AS (
                SELECT v_last_date AS check_date, 1 AS streak_count
                UNION ALL
                SELECT check_date - INTERVAL '1 day', streak_count + 1
                FROM streak_calc
                WHERE EXISTS (
                    SELECT 1 FROM user_quest_shares
                    WHERE fid = p_fid
                    AND is_valid = true
                    AND DATE(verified_at) = check_date - INTERVAL '1 day'
                )
                AND streak_count < 14
            )
            SELECT MAX(streak_count) INTO v_streak FROM streak_calc;
        END IF;
    END IF;

    RETURN QUERY SELECT
        COALESCE(ARRAY_LENGTH(v_days, 1), 0)::INT,
        COALESCE(v_streak, 0)::INT,
        COALESCE(v_days, ARRAY[]::INT[]),
        v_last_date;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Expose function to PostgREST
GRANT EXECUTE ON FUNCTION get_quest_progress(BIGINT) TO anon, authenticated, service_role;
