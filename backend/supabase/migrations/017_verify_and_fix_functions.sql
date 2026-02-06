-- Final fix: Verify functions exist and ensure PostgREST can see them
-- This migration checks if functions exist, recreates them if needed, and forces a refresh

-- First, check what functions exist
DO $$
DECLARE
    func_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO func_count
    FROM pg_proc
    WHERE proname = 'get_goals';

    RAISE NOTICE 'get_goals functions found: %', func_count;

    SELECT COUNT(*) INTO func_count
    FROM pg_proc
    WHERE proname = 'create_room';

    RAISE NOTICE 'create_room functions found: %', func_count;
END $$;

-- Force drop and recreate get_goals (3 params)
DROP FUNCTION IF EXISTS get_goals(BOOLEAN, UUID, INTEGER) CASCADE;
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
STABLE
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

-- Force drop and recreate create_room
DROP FUNCTION IF EXISTS create_room(UUID) CASCADE;
CREATE FUNCTION create_room(roomId UUID DEFAULT gen_random_uuid())
RETURNS TABLE(id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
VOLATILE
AS $$
BEGIN
    INSERT INTO rooms (id) VALUES (roomId) ON CONFLICT (id) DO NOTHING;
    RETURN QUERY SELECT roomId AS id;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION get_goals(BOOLEAN, UUID, INTEGER) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION create_room(UUID) TO anon, authenticated, service_role;

-- Force schema reload via multiple methods
NOTIFY pgrst, 'reload schema';

-- Also try the event trigger approach
-- Create the function first
CREATE OR REPLACE FUNCTION pgrst_watch() RETURNS event_trigger
LANGUAGE plpgsql AS $$
BEGIN
    NOTIFY pgrst, 'reload schema';
END;
$$;

-- Drop trigger if exists, then create it
DROP EVENT TRIGGER IF EXISTS pgrst_watch;
CREATE EVENT TRIGGER pgrst_watch
ON ddl_command_end
EXECUTE FUNCTION pgrst_watch();
