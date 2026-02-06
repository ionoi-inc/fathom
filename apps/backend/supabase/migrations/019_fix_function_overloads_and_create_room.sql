-- Fix get_goals function overload ambiguity and create_room parameter name
-- PostgREST can't choose between overloads, so we'll keep only the 4-param version
-- Also fix create_room to use quoted parameter name

-- ============================================
-- Fix get_goals: Remove ambiguity by keeping only 4-param version
-- ============================================
-- Drop all existing get_goals functions
DROP FUNCTION IF EXISTS get_goals(BOOLEAN, UUID, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS get_goals(BOOLEAN, UUID, INTEGER, UUID) CASCADE;

-- Create single 4-param version that handles both cases
-- When query_userId is NULL, it just doesn't filter by userId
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
GRANT EXECUTE ON FUNCTION get_goals(BOOLEAN, UUID, INTEGER, UUID) TO anon, authenticated, service_role;

-- ============================================
-- Fix create_room: Use quoted parameter name
-- ============================================
DROP FUNCTION IF EXISTS create_room(UUID) CASCADE;
DROP FUNCTION IF EXISTS create_room() CASCADE;

CREATE FUNCTION create_room("roomId" UUID DEFAULT gen_random_uuid())
RETURNS TABLE(id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
VOLATILE
AS $$
DECLARE
    result_id UUID;
BEGIN
    INSERT INTO rooms (id) VALUES ("roomId") ON CONFLICT (id) DO NOTHING;
    -- Get the room ID (either the one we inserted or the existing one)
    SELECT r.id INTO result_id FROM rooms r WHERE r.id = "roomId";
    -- Return as a single row with explicit column name
    RETURN QUERY SELECT result_id AS id;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION create_room(UUID) TO anon, authenticated, service_role;

-- Force PostgREST schema reload
NOTIFY pgrst, 'reload schema';
