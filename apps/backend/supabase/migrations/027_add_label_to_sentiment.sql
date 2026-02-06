-- Migration: Add label column to user_sentiment_insights
-- This allows storing display names from Farcaster/Neynar so they're available publicly
--
-- SAFE OPERATIONS:
-- - Adds a new column (doesn't modify existing columns)
-- - Uses IF NOT EXISTS to prevent errors if column already exists
-- - No data deletion or modification of existing data

-- Add label column if it doesn't exist
ALTER TABLE user_sentiment_insights
ADD COLUMN IF NOT EXISTS label TEXT;

-- Add index for faster queries
CREATE INDEX IF NOT EXISTS idx_user_sentiment_label ON user_sentiment_insights(label) WHERE label IS NOT NULL;

-- Add commentam w
COMMENT ON COLUMN user_sentiment_insights.label IS 'Display name from Farcaster/Neynar';
