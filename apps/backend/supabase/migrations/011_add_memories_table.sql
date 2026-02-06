-- Memories table - stores agent memories for ElizaOS
-- This table is required by the SupabaseDatabaseAdapter for memory storage

-- Create table if it doesn't exist
CREATE TABLE IF NOT EXISTS memories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "agentId" UUID,
    "userId" UUID REFERENCES accounts(id) ON DELETE SET NULL,
    "roomId" UUID REFERENCES rooms(id) ON DELETE SET NULL,
    content JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add agentId column if table exists but column is missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'memories' AND column_name = 'agentId'
    ) THEN
        ALTER TABLE memories ADD COLUMN "agentId" UUID;
    END IF;
END $$;

-- Add createdAt column if missing (ElizaOS expects camelCase)
-- Start as TEXT to accept JS timestamps, trigger will convert to TIMESTAMPTZ
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'memories' AND column_name = 'createdAt'
    ) THEN
        ALTER TABLE memories ADD COLUMN "createdAt" TEXT;
    ELSIF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'memories' AND column_name = 'createdAt'
        AND data_type != 'text'
    ) THEN
        -- Convert existing TIMESTAMPTZ to TEXT temporarily
        ALTER TABLE memories ALTER COLUMN "createdAt" TYPE TEXT USING "createdAt"::TEXT;
    END IF;
END $$;

-- Add updatedAt column if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'memories' AND column_name = 'updatedAt'
    ) THEN
        ALTER TABLE memories ADD COLUMN "updatedAt" TEXT;
    ELSIF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'memories' AND column_name = 'updatedAt'
        AND data_type != 'text'
    ) THEN
        ALTER TABLE memories ALTER COLUMN "updatedAt" TYPE TEXT USING "updatedAt"::TEXT;
    END IF;
END $$;

-- Add type column if missing (ElizaOS adapter expects this)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'memories' AND column_name = 'type'
    ) THEN
        ALTER TABLE memories ADD COLUMN "type" TEXT;
    END IF;
END $$;

-- Function to convert JavaScript timestamp (ms) to PostgreSQL timestamp
CREATE OR REPLACE FUNCTION convert_js_timestamp(js_ts BIGINT)
RETURNS TIMESTAMPTZ AS $$
BEGIN
    -- If it's a millisecond timestamp (> year 2000 in seconds), convert to seconds
    IF js_ts > 946684800000 THEN
        RETURN to_timestamp(js_ts / 1000.0);
    ELSE
        -- Already in seconds
        RETURN to_timestamp(js_ts);
    END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Trigger to convert createdAt/updatedAt from JS timestamp (string/number) to ISO timestamp string
CREATE OR REPLACE FUNCTION fix_memory_timestamps()
RETURNS TRIGGER AS $$
DECLARE
    created_at_val BIGINT;
    updated_at_val BIGINT;
BEGIN
    -- Handle createdAt - convert JS timestamp to ISO string
    IF NEW."createdAt" IS NOT NULL AND NEW."createdAt" != '' THEN
        BEGIN
            created_at_val := NEW."createdAt"::BIGINT;
            -- Convert millisecond timestamp to ISO string
            IF created_at_val > 946684800000 THEN
                NEW."createdAt" := to_timestamp(created_at_val / 1000.0)::TEXT;
            ELSE
                NEW."createdAt" := to_timestamp(created_at_val)::TEXT;
            END IF;
        EXCEPTION WHEN OTHERS THEN
            -- If already a valid timestamp string, keep it
            IF NEW."createdAt" ~ '^\d{4}-\d{2}-\d{2}' THEN
                -- Already ISO format, keep it
                NULL;
            ELSE
                NEW."createdAt" := NOW()::TEXT;
            END IF;
        END;
    ELSE
        NEW."createdAt" := NOW()::TEXT;
    END IF;

    -- Handle updatedAt - same logic
    IF NEW."updatedAt" IS NOT NULL AND NEW."updatedAt" != '' THEN
        BEGIN
            updated_at_val := NEW."updatedAt"::BIGINT;
            IF updated_at_val > 946684800000 THEN
                NEW."updatedAt" := to_timestamp(updated_at_val / 1000.0)::TEXT;
            ELSE
                NEW."updatedAt" := to_timestamp(updated_at_val)::TEXT;
            END IF;
        EXCEPTION WHEN OTHERS THEN
            IF NEW."updatedAt" ~ '^\d{4}-\d{2}-\d{2}' THEN
                NULL;
            ELSE
                NEW."updatedAt" := NOW()::TEXT;
            END IF;
        END;
    ELSE
        NEW."updatedAt" := NOW()::TEXT;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Drop trigger if exists and recreate
DROP TRIGGER IF EXISTS memory_timestamps_trigger ON memories;
CREATE TRIGGER memory_timestamps_trigger
    BEFORE INSERT OR UPDATE ON memories
    FOR EACH ROW
    EXECUTE FUNCTION fix_memory_timestamps();

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_memories_agentId ON memories("agentId");
CREATE INDEX IF NOT EXISTS idx_memories_userId ON memories("userId");
CREATE INDEX IF NOT EXISTS idx_memories_roomId ON memories("roomId");
CREATE INDEX IF NOT EXISTS idx_memories_created_at ON memories(created_at);
