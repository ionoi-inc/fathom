-- Migration: Add pfp_url column to user_sentiment_insights
-- This allows storing profile picture URLs so they're available publicly without requiring connection

ALTER TABLE user_sentiment_insights
ADD COLUMN IF NOT EXISTS pfp_url TEXT;

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_user_sentiment_pfp ON user_sentiment_insights(pfp_url) WHERE pfp_url IS NOT NULL;

-- Add comment
COMMENT ON COLUMN user_sentiment_insights.pfp_url IS 'Profile picture URL from Farcaster/Neynar';
