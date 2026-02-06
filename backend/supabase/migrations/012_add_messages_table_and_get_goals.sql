-- Messages table - stores chat messages for ElizaOS
-- This table is used by the adapter when tableName is "messages"
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "agentId" UUID,
    "userId" UUID REFERENCES accounts(id) ON DELETE SET NULL,
    "roomId" UUID REFERENCES rooms(id) ON DELETE SET NULL,
    content JSONB NOT NULL,
    "createdAt" TEXT,  -- Use TEXT to accept JS timestamps, trigger will convert
    "updatedAt" TEXT,  -- Use TEXT to accept JS timestamps, trigger will convert
    type TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for messages table
CREATE INDEX IF NOT EXISTS idx_messages_agentId ON messages("agentId");
CREATE INDEX IF NOT EXISTS idx_messages_userId ON messages("userId");
CREATE INDEX IF NOT EXISTS idx_messages_roomId ON messages("roomId");
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at);

-- Apply same timestamp trigger to messages table (reuse the function from migration 011)
-- Note: This assumes fix_memory_timestamps() function exists from migration 011
DROP TRIGGER IF EXISTS messages_timestamps_trigger ON messages;
CREATE TRIGGER messages_timestamps_trigger
    BEFORE INSERT OR UPDATE ON messages
    FOR EACH ROW
    EXECUTE FUNCTION fix_memory_timestamps();

-- get_goals function - used by ElizaOS adapter to retrieve goals
-- NOTE: Parameter order must match what Supabase sees: only_in_progress, query_roomId, row_count
-- query_userId is optional and may not always be passed
CREATE OR REPLACE FUNCTION get_goals(
    only_in_progress BOOLEAN DEFAULT FALSE,
    query_roomId UUID DEFAULT NULL,
    row_count INTEGER DEFAULT 100
)
RETURNS TABLE(
    id UUID,
    "roomId" UUID,
    "userId" UUID,
    name TEXT,
    status TEXT,
    objectives JSONB,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT g.id, g."roomId", g."userId", g.name, g.status, g.objectives, g.created_at
    FROM goals g
    WHERE (query_roomId IS NULL OR g."roomId" = query_roomId)
      AND (query_userId IS NULL OR g."userId" = query_userId)
      AND (NOT only_in_progress OR g.status = 'IN_PROGRESS')
    ORDER BY g.created_at DESC
    LIMIT row_count;
END;
$$ LANGUAGE plpgsql;
