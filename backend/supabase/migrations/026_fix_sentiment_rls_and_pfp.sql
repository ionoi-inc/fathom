-- Migration: Fix RLS and add pfp_url to user_sentiment_insights
-- Run this in Supabase SQL Editor to fix public viewing issues

-- Add pfp_url column if it doesn't exist
ALTER TABLE user_sentiment_insights
ADD COLUMN IF NOT EXISTS pfp_url TEXT;

-- Enable RLS (CRITICAL - policies don't work without this!)
ALTER TABLE user_sentiment_insights ENABLE ROW LEVEL SECURITY;

-- Drop and recreate policies to ensure they're correct
DROP POLICY IF EXISTS "Public read access on user sentiment" ON user_sentiment_insights;
DROP POLICY IF EXISTS "Public insert access on user sentiment" ON user_sentiment_insights;
DROP POLICY IF EXISTS "Public update access on user sentiment" ON user_sentiment_insights;

-- Public read access (anyone can view sentiment data)
CREATE POLICY "Public read access on user sentiment"
    ON user_sentiment_insights FOR SELECT
    USING (true);

-- Allow backend to insert (using service role key)
CREATE POLICY "Public insert access on user sentiment"
    ON user_sentiment_insights FOR INSERT
    WITH CHECK (true);

-- Allow backend to update (using service role key)
CREATE POLICY "Public update access on user sentiment"
    ON user_sentiment_insights FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- Add index for pfp_url
CREATE INDEX IF NOT EXISTS idx_user_sentiment_pfp ON user_sentiment_insights(pfp_url) WHERE pfp_url IS NOT NULL;

-- Add comment
COMMENT ON COLUMN user_sentiment_insights.pfp_url IS 'Profile picture URL from Farcaster/Neynar';
