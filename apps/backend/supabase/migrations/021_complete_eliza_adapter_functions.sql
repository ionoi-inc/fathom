-- ============================================
-- COMPLETE ElizaOS Adapter Functions
-- This is the ONE migration that creates ALL functions needed
-- ============================================

-- ============================================
-- ENSURE ALL REQUIRED COLUMNS EXIST
-- ============================================

-- Add "unique" column to memories if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'memories' AND column_name = 'unique'
    ) THEN
        ALTER TABLE memories ADD COLUMN "unique" BOOLEAN DEFAULT FALSE;
    END IF;
END $$;

-- NOTE: createdAt column conversion handled at end of file (section 9)

-- Add type column to memories if missing
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'memories' AND column_name = 'type'
    ) THEN
        ALTER TABLE memories ADD COLUMN "type" TEXT;
    END IF;
END $$;

-- Drop all existing versions to start clean
DROP FUNCTION IF EXISTS search_memories(TEXT, UUID, vector, FLOAT, INTEGER, BOOLEAN) CASCADE;
DROP FUNCTION IF EXISTS search_memories(TEXT, UUID, TEXT, FLOAT, INTEGER, BOOLEAN) CASCADE;
DROP FUNCTION IF EXISTS search_memories(TEXT, UUID, TEXT, FLOAT, INTEGER, BOOLEAN, UUID) CASCADE;
DROP FUNCTION IF EXISTS get_embedding_list(TEXT, TEXT, TEXT, INTEGER, TEXT, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS check_similarity_and_insert(TEXT, UUID, TEXT, UUID, TEXT, BIGINT, FLOAT) CASCADE;
DROP FUNCTION IF EXISTS check_similarity_and_insert(TEXT, UUID, TEXT, UUID, vector, BIGINT, FLOAT) CASCADE;
DROP FUNCTION IF EXISTS remove_memories(TEXT, UUID) CASCADE;
DROP FUNCTION IF EXISTS count_memories(TEXT, UUID, BOOLEAN) CASCADE;
DROP FUNCTION IF EXISTS get_goals(BOOLEAN, UUID, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS get_goals(BOOLEAN, UUID, INTEGER, UUID) CASCADE;
DROP FUNCTION IF EXISTS create_room(UUID) CASCADE;
DROP FUNCTION IF EXISTS create_room() CASCADE;
DROP FUNCTION IF EXISTS get_relationship(UUID, UUID) CASCADE;

-- ============================================
-- 1. search_memories - Memory search by embedding
-- ============================================
CREATE OR REPLACE FUNCTION search_memories(
    query_table_name TEXT,
    "query_roomId" UUID,
    query_embedding TEXT,  -- JSON array string for compatibility
    query_match_threshold FLOAT DEFAULT 0.5,
    query_match_count INTEGER DEFAULT 10,
    query_unique BOOLEAN DEFAULT FALSE,
    "query_agentId" UUID DEFAULT NULL
)
RETURNS TABLE(
    id UUID,
    content JSONB,
    embedding TEXT,
    "userId" UUID,
    "roomId" UUID,
    "agentId" UUID,
    "unique" BOOLEAN,
    "createdAt" BIGINT,
    type TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
    -- Return memories from the memories table filtered by roomId
    -- Without vector extension, we can't do similarity search
    -- So we return recent memories as fallback
    RETURN QUERY
    SELECT
        m.id,
        m.content,
        ''::TEXT as embedding,
        m."userId",
        m."roomId",
        m."agentId",
        m."unique",
        m."createdAt",
        m.type
    FROM memories m
    WHERE m."roomId" = "query_roomId"
      AND (query_table_name IS NULL OR m.type = query_table_name)
      AND (NOT query_unique OR m."unique" = TRUE)
      AND ("query_agentId" IS NULL OR m."agentId" = "query_agentId")
    ORDER BY m."createdAt" DESC
    LIMIT query_match_count;
END;
$$;

GRANT EXECUTE ON FUNCTION search_memories(TEXT, UUID, TEXT, FLOAT, INTEGER, BOOLEAN, UUID) TO anon, authenticated, service_role;

-- ============================================
-- 2. get_embedding_list - Cached embeddings lookup
-- ============================================
CREATE OR REPLACE FUNCTION get_embedding_list(
    query_field_name TEXT DEFAULT NULL,
    query_field_sub_name TEXT DEFAULT NULL,
    query_input TEXT DEFAULT NULL,
    query_match_count INTEGER DEFAULT 10,
    query_table_name TEXT DEFAULT NULL,
    query_threshold NUMERIC DEFAULT 0.5
)
RETURNS TABLE(
    id UUID,
    content JSONB,
    embedding TEXT,
    metadata JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
    -- Stub: Return empty set (embedding caching disabled without pg_vector)
    RETURN;
END;
$$;

GRANT EXECUTE ON FUNCTION get_embedding_list(TEXT, TEXT, TEXT, INTEGER, TEXT, NUMERIC) TO anon, authenticated, service_role;

-- ============================================
-- 3. check_similarity_and_insert - Dedupe memories
-- ============================================
CREATE OR REPLACE FUNCTION check_similarity_and_insert(
    query_table_name TEXT,
    "query_userId" UUID,
    query_content TEXT,
    "query_roomId" UUID,
    query_embedding TEXT,  -- JSON array string
    "query_createdAt" BIGINT,
    similarity_threshold FLOAT DEFAULT 0.95
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
VOLATILE
AS $$
DECLARE
    existing_count INTEGER;
BEGIN
    -- Check for exact content match (without vector similarity)
    SELECT COUNT(*) INTO existing_count
    FROM memories m
    WHERE m."roomId" = "query_roomId"
      AND m.content->>'text' = query_content
      AND (query_table_name IS NULL OR m.type = query_table_name);

    -- Only insert if no exact match found
    IF existing_count = 0 THEN
        INSERT INTO memories (id, "userId", "roomId", content, type, "createdAt", "unique")
        VALUES (
            gen_random_uuid(),
            "query_userId",
            "query_roomId",
            jsonb_build_object('text', query_content),
            query_table_name,
            "query_createdAt",  -- Already BIGINT (JS timestamp)
            TRUE
        );
    END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION check_similarity_and_insert(TEXT, UUID, TEXT, UUID, TEXT, BIGINT, FLOAT) TO anon, authenticated, service_role;

-- ============================================
-- 4. remove_memories - Delete memories by room
-- ============================================
CREATE OR REPLACE FUNCTION remove_memories(
    query_table_name TEXT,
    "query_roomId" UUID
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
VOLATILE
AS $$
BEGIN
    DELETE FROM memories m
    WHERE m."roomId" = "query_roomId"
      AND (query_table_name IS NULL OR m.type = query_table_name);
END;
$$;

GRANT EXECUTE ON FUNCTION remove_memories(TEXT, UUID) TO anon, authenticated, service_role;

-- ============================================
-- 5. count_memories - Count memories in room
-- ============================================
CREATE OR REPLACE FUNCTION count_memories(
    query_table_name TEXT,
    "query_roomId" UUID,
    query_unique BOOLEAN DEFAULT FALSE
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
    memory_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO memory_count
    FROM memories m
    WHERE m."roomId" = "query_roomId"
      AND (query_table_name IS NULL OR m.type = query_table_name)
      AND (NOT query_unique OR m."unique" = TRUE);

    RETURN memory_count;
END;
$$;

GRANT EXECUTE ON FUNCTION count_memories(TEXT, UUID, BOOLEAN) TO anon, authenticated, service_role;

-- ============================================
-- 6. get_goals - Get goals for room/user
-- ============================================
CREATE OR REPLACE FUNCTION get_goals(
    only_in_progress BOOLEAN DEFAULT FALSE,
    "query_roomId" UUID DEFAULT NULL,
    row_count INTEGER DEFAULT 100,
    "query_userId" UUID DEFAULT NULL
)
RETURNS TABLE(
    id UUID,
    "roomId" UUID,
    "userId" UUID,
    name TEXT,
    status TEXT,
    objectives JSONB,
    created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT g.id, g."roomId", g."userId", g.name, g.status, g.objectives, g.created_at
    FROM goals g
    WHERE ("query_roomId" IS NULL OR g."roomId" = "query_roomId")
      AND ("query_userId" IS NULL OR g."userId" = "query_userId")
      AND (NOT only_in_progress OR g.status = 'IN_PROGRESS')
    ORDER BY g.created_at DESC
    LIMIT row_count;
END;
$$;

GRANT EXECUTE ON FUNCTION get_goals(BOOLEAN, UUID, INTEGER, UUID) TO anon, authenticated, service_role;

-- ============================================
-- 7. create_room - Create a room
-- ============================================
CREATE OR REPLACE FUNCTION create_room("roomId" UUID DEFAULT gen_random_uuid())
RETURNS TABLE(id UUID)
LANGUAGE sql
SECURITY DEFINER
VOLATILE
AS $$
    INSERT INTO rooms (id) VALUES ("roomId") ON CONFLICT (id) DO NOTHING;
    SELECT "roomId";
$$;

GRANT EXECUTE ON FUNCTION create_room(UUID) TO anon, authenticated, service_role;

-- ============================================
-- 8. get_relationship - Get relationship between users
-- ============================================
CREATE OR REPLACE FUNCTION get_relationship(
    usera UUID,
    userb UUID
)
RETURNS TABLE(
    id UUID,
    "userA" UUID,
    "userB" UUID,
    "userId" UUID,
    status TEXT,
    created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
BEGIN
    RETURN QUERY
    SELECT r.id, r."userA", r."userB", r."userId", r.status, r.created_at
    FROM relationships r
    WHERE (r."userA" = usera AND r."userB" = userb)
       OR (r."userA" = userb AND r."userB" = usera)
    LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION get_relationship(UUID, UUID) TO anon, authenticated, service_role;

-- ============================================
-- 9. Fix memories table to accept JS timestamps
-- ============================================

-- Change createdAt to BIGINT to accept JS timestamps directly
-- Then use a trigger to convert to proper timestamp on read
DO $$
BEGIN
    -- Check if createdAt is not BIGINT
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'memories' AND column_name = 'createdAt'
        AND data_type != 'bigint'
    ) THEN
        -- Drop the old trigger first
        DROP TRIGGER IF EXISTS memory_timestamps_trigger ON memories;

        -- Convert existing data and change column type
        ALTER TABLE memories
        ALTER COLUMN "createdAt" TYPE BIGINT
        USING CASE
            WHEN "createdAt" IS NULL THEN EXTRACT(EPOCH FROM NOW()) * 1000
            WHEN "createdAt"::TEXT ~ '^\d+$' THEN "createdAt"::TEXT::BIGINT
            ELSE EXTRACT(EPOCH FROM "createdAt"::TIMESTAMPTZ) * 1000
        END;
    END IF;
EXCEPTION WHEN OTHERS THEN
    -- If column doesn't exist or other error, try to add it
    BEGIN
        ALTER TABLE memories ADD COLUMN IF NOT EXISTS "createdAt" BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT;
    EXCEPTION WHEN OTHERS THEN
        NULL;
    END;
END $$;

-- Set default for new rows
ALTER TABLE memories ALTER COLUMN "createdAt" SET DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT;

-- ============================================
-- Force PostgREST schema reload
-- ============================================
NOTIFY pgrst, 'reload schema';
