-- Fix PostgREST function exposure
-- PostgREST matches functions by parameter names when called via RPC
-- We need to ensure the functions are properly exposed

-- Drop all existing get_goals functions first
DROP FUNCTION IF EXISTS get_goals(BOOLEAN, UUID, INTEGER);
DROP FUNCTION IF EXISTS get_goals(BOOLEAN, UUID, INTEGER, UUID);
DROP FUNCTION IF EXISTS get_goals();

-- Create get_goals with exact parameter names PostgREST expects
CREATE FUNCTION get_goals(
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

-- Create overload with query_userId
CREATE FUNCTION get_goals(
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

-- Drop and recreate create_room
DROP FUNCTION IF EXISTS create_room(UUID);
DROP FUNCTION IF EXISTS create_room();

CREATE FUNCTION create_room(roomId UUID DEFAULT gen_random_uuid())
RETURNS TABLE(id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    INSERT INTO rooms (id) VALUES (roomId) ON CONFLICT (id) DO NOTHING;
    RETURN QUERY SELECT roomId AS id;
END;
$$;

-- Grant execute to anon and authenticated (required for PostgREST)
GRANT EXECUTE ON FUNCTION get_goals(BOOLEAN, UUID, INTEGER) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION get_goals(BOOLEAN, UUID, INTEGER, UUID) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION create_room(UUID) TO anon, authenticated;
