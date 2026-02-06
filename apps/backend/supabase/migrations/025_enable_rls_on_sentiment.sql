-- Migration: Enable RLS on user_sentiment_insights table
-- This is REQUIRED for RLS policies to work!
-- Without this, the policies exist but don't apply

-- Enable RLS (this makes the policies actually work)
ALTER TABLE user_sentiment_insights ENABLE ROW LEVEL SECURITY;

-- Verify policies exist (they should from migration 003)
-- If they don't exist, create them
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'user_sentiment_insights'
        AND policyname = 'Public read access on user sentiment'
    ) THEN
        CREATE POLICY "Public read access on user sentiment"
            ON user_sentiment_insights FOR SELECT
            USING (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'user_sentiment_insights'
        AND policyname = 'Public insert access on user sentiment'
    ) THEN
        CREATE POLICY "Public insert access on user sentiment"
            ON user_sentiment_insights FOR INSERT
            WITH CHECK (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE tablename = 'user_sentiment_insights'
        AND policyname = 'Public update access on user sentiment'
    ) THEN
        CREATE POLICY "Public update access on user sentiment"
            ON user_sentiment_insights FOR UPDATE
            USING (true)
            WITH CHECK (true);
    END IF;
END $$;
