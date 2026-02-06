-- Add embedding column to memories table
-- This column is expected by the SupabaseDatabaseAdapter but can be NULL
-- It's used for vector similarity search (requires pg_vector extension)
-- For now, we add it as TEXT to store JSON arrays until pg_vector is enabled

DO $$
BEGIN
    -- Add embedding column if it doesn't exist
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'memories' AND column_name = 'embedding'
    ) THEN
        -- Use TEXT to store JSON array string (compatible with Supabase adapter)
        -- When pg_vector is enabled, this can be migrated to vector type
        ALTER TABLE memories ADD COLUMN "embedding" TEXT;

        -- Add comment explaining the column
        COMMENT ON COLUMN memories."embedding" IS 'Vector embedding for semantic search. Stored as JSON array string until pg_vector extension is enabled.';
    END IF;
END $$;

-- Verify column was added
SELECT
    CASE
        WHEN EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_name = 'memories' AND column_name = 'embedding'
        ) THEN 'embedding column exists'
        ELSE 'embedding column NOT found'
    END as status;
