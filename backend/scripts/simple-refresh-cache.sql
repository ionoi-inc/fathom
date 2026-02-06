-- Simple PostgREST cache refresh
-- Run this in Supabase SQL Editor

-- Force schema reload
NOTIFY pgrst, 'reload schema';

-- Verify get_goals function exists
SELECT
    proname as function_name,
    pg_get_function_arguments(oid) as arguments
FROM pg_proc
WHERE proname = 'get_goals';
