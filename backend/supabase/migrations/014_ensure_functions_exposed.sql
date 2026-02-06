-- Ensure functions are properly exposed to PostgREST
-- This migration ensures functions exist and are accessible

-- Recreate get_goals with explicit security settings
-- Version 1: 3 parameters (matches the exact call signature from error)
DROP FUNCTION IF EXISTS get_goals(BOOLEAN, UUID, INTEGER);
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
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    RETURN QUERY
    SELECT g.id, g."roomId", g."userId", g.name, g.status, g.objectives, g.created_at
    FROM goals g
    WHERE (query_roomId IS NULL OR g."roomId" = query_roomId)
      AND (NOT only_in_progress OR g.status = 'IN_PROGRESS')
    ORDER BY g.created_at DESC
    LIMIT row_count;
END;
$$;

-- Version 2: 4 parameters
DROP FUNCTION IF EXISTS get_goals(BOOLEAN, UUID, INTEGER, UUID);
CREATE OR REPLACE FUNCTION get_goals(
    only_in_progress BOOLEAN DEFAULT FALSE,
    query_roomId UUID DEFAULT NULL,
    row_count INTEGER DEFAULT 100,
    query_userId UUID DEFAULT NULL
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
SET search_path = public
AS $$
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
$$;

-- Recreate create_room with explicit security settings
DROP FUNCTION IF EXISTS create_room(UUID);
CREATE OR REPLACE FUNCTION create_room(roomId UUID DEFAULT gen_random_uuid())
RETURNS TABLE(id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO rooms (id) VALUES (roomId) ON CONFLICT (id) DO NOTHING;
    RETURN QUERY SELECT roomId AS id;
END;
$$;

-- Grant execute permissions to authenticated and anon roles (required for PostgREST)
GRANT EXECUTE ON FUNCTION get_goals(BOOLEAN, UUID, INTEGER) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION get_goals(BOOLEAN, UUID, INTEGER, UUID) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION create_room(UUID) TO authenticated, anon;

-- Try to notify PostgREST to reload schema (may not work in managed Supabase)
DO $$
BEGIN
    PERFORM pg_notify('pgrst', 'reload schema');
EXCEPTION WHEN OTHERS THEN
    -- Ignore if notification fails
    NULL;
END $$;
