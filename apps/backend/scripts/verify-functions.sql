-- Verify current function state in database
-- Run this in Supabase SQL Editor to see what's actually there

-- Check get_goals functions
SELECT
    proname as function_name,
    pg_get_function_arguments(oid) as arguments,
    oid
FROM pg_proc
WHERE proname = 'get_goals'
ORDER BY oid;

-- Check create_room functions
SELECT
    proname as function_name,
    pg_get_function_arguments(oid) as arguments,
    oid
FROM pg_proc
WHERE proname = 'create_room'
ORDER BY oid;
