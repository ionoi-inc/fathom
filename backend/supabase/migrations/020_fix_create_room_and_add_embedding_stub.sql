-- Fix create_room ambiguous column error and add stub for get_embedding_list
-- This prevents errors from crashing the Telegram service

-- ============================================
-- Fix create_room: Remove ambiguous column reference
-- ============================================
DROP FUNCTION IF EXISTS create_room(UUID) CASCADE;
DROP FUNCTION IF EXISTS create_room() CASCADE;

CREATE FUNCTION create_room("roomId" UUID DEFAULT gen_random_uuid())
RETURNS TABLE(id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
VOLATILE
AS $$
BEGIN
    INSERT INTO rooms (id) VALUES ("roomId") ON CONFLICT (id) DO NOTHING;
    -- Return as a single row with explicit column alias matching the return table
    RETURN QUERY SELECT "roomId"::UUID AS id;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION create_room(UUID) TO anon, authenticated, service_role;

-- ============================================
-- Add stub for get_embedding_list (prevents crashes)
-- ============================================
DROP FUNCTION IF EXISTS get_embedding_list(TEXT, TEXT, TEXT, INTEGER, TEXT, NUMERIC) CASCADE;

CREATE FUNCTION get_embedding_list(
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
    -- Return empty result set (stub function to prevent crashes)
    -- This allows Eliza to work without embedding caching
    -- Using TEXT instead of VECTOR to avoid extension requirements
    RETURN;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION get_embedding_list(TEXT, TEXT, TEXT, INTEGER, TEXT, NUMERIC) TO anon, authenticated, service_role;

-- Force PostgREST schema reload
NOTIFY pgrst, 'reload schema';
