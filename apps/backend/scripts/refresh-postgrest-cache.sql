-- Force PostgREST to reload its schema cache
-- Run this in Supabase SQL Editor if get_goals function still not found

-- Method 1: Direct notification
NOTIFY pgrst, 'reload schema';

-- Method 2: Check if function exists
SELECT
    proname as function_name,
    pg_get_function_arguments(oid) as arguments,
    pg_get_function_result(oid) as returns
FROM pg_proc
WHERE proname = 'get_goals'
ORDER BY proname, oid;

-- Method 3: Verify function exists and check basic info
SELECT
    proname as function_name,
    pg_get_function_arguments(oid) as arguments,
    proowner::regrole as owner,
    CASE
        WHEN has_function_privilege('anon', oid, 'EXECUTE') THEN 'anon: ✅'
        ELSE 'anon: ❌'
    END as anon_permission,
    CASE
        WHEN has_function_privilege('authenticated', oid, 'EXECUTE') THEN 'authenticated: ✅'
        ELSE 'authenticated: ❌'
    END as authenticated_permission
FROM pg_proc
WHERE proname = 'get_goals';

-- Method 4: Force schema reload via event trigger (if it exists)
DO $$
BEGIN
    PERFORM pg_notify('pgrst', 'reload schema');
    RAISE NOTICE 'Schema reload notification sent';
END $$;
