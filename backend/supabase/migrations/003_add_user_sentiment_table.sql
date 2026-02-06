-- Migration: Add user sentiment insights table
-- This table stores sentiment analysis data for individual users
--
-- SAFE OPERATIONS:
-- - Creates a NEW table (doesn't modify existing tables)
-- - Uses IF NOT EXISTS to prevent errors if table already exists
-- - Only drops policies that we create (uses IF EXISTS, won't affect other policies)
-- - No data deletion or modification of existing tables

CREATE TABLE IF NOT EXISTS user_sentiment_insights (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username TEXT NOT NULL UNIQUE,
    fid INTEGER,
    last_fetched TIMESTAMPTZ,
    last_analyzed TIMESTAMPTZ,
    trading_style TEXT,
    token_preferences TEXT[],
    token_mentions JSONB, -- Store Record<string, TokenMention> as JSON
    sentiment_trend_overall TEXT CHECK (sentiment_trend_overall IN ('BULLISH', 'BEARISH', 'NEUTRAL')),
    sentiment_trend_score NUMERIC, -- -1 to 1
    sentiment_trend_recent_change NUMERIC, -- -1 to 1
    posting_frequency_avg_per_day NUMERIC,
    posting_frequency_most_active_days TEXT[],
    posting_frequency_pattern TEXT,
    risk_tolerance TEXT CHECK (risk_tolerance IN ('LOW', 'MEDIUM', 'HIGH')),
    market_timing_pattern TEXT,
    market_timing_typical_hold_time TEXT,
    community_engagement_style TEXT,
    community_engagement_interaction_level TEXT CHECK (community_engagement_interaction_level IN ('LOW', 'MEDIUM', 'HIGH')),
    key_themes TEXT[],
    summary TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_user_sentiment_username ON user_sentiment_insights(username);
CREATE INDEX IF NOT EXISTS idx_user_sentiment_fid ON user_sentiment_insights(fid) WHERE fid IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_user_sentiment_updated_at ON user_sentiment_insights(updated_at DESC);

-- Enable RLS (REQUIRED for policies to work!)
ALTER TABLE user_sentiment_insights ENABLE ROW LEVEL SECURITY;

-- RLS Policies - Allow public read access (frontend can read sentiment data)
-- SAFE: DROP IF EXISTS only drops policies we're about to recreate (if they exist)
-- This ensures our policies are correct without affecting any other policies
DROP POLICY IF EXISTS "Public read access on user sentiment" ON user_sentiment_insights;
DROP POLICY IF EXISTS "Public insert access on user sentiment" ON user_sentiment_insights;
DROP POLICY IF EXISTS "Public update access on user sentiment" ON user_sentiment_insights;

CREATE POLICY "Public read access on user sentiment"
    ON user_sentiment_insights FOR SELECT
    USING (true);

-- Allow backend to insert/update (using service role key)
CREATE POLICY "Public insert access on user sentiment"
    ON user_sentiment_insights FOR INSERT
    WITH CHECK (true);

CREATE POLICY "Public update access on user sentiment"
    ON user_sentiment_insights FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- Add comment
COMMENT ON TABLE user_sentiment_insights IS 'User sentiment analysis insights from Farcaster casts';

