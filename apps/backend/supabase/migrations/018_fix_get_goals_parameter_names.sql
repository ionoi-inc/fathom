-- Fix get_goals parameter names to match Eliza adapter expectations
-- PostgreSQL lowercases unquoted identifiers, but PostgREST needs exact case match
-- This recreates the function with quoted parameter names to preserve camelCase

-- Drop all existing get_goals functions
DROP FUNCTION IF EXISTS get_goals(BOOLEAN, UUID, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS get_goals(BOOLEAN, UUID, INTEGER, UUID) CASCADE;
DROP FUNCTION IF EXISTS get_goals(BOOLEAN, UUID, INTEGER, UUID, UUID) CASCADE;

-- Recreate with quoted parameter names (preserves camelCase)
CREATE FUNCTION get_goals(
    only_in_progress BOOLEAN DEFAULT FALSE,
    "query_roomId" UUID DEFAULT NULL,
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
      AND (NOT only_in_progress OR g.status = 'IN_PROGRESS')
    ORDER BY g.created_at DESC
    LIMIT row_count;
END;
$$;

-- Create overload with query_userId (also quoted)
CREATE FUNCTION get_goals(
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

-- Grant permissions
GRANT EXECUTE ON FUNCTION get_goals(BOOLEAN, UUID, INTEGER) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_goals(BOOLEAN, UUID, INTEGER, UUID) TO anon, authenticated, service_role;

-- Force PostgREST schema reload
NOTIFY pgrst, 'reload schema';
