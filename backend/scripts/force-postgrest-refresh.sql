-- Force PostgREST schema cache refresh
-- Run this in Supabase SQL Editor after creating get_goals function

-- Send reload notification
NOTIFY pgrst, 'reload schema';

-- Also try pg_notify
SELECT pg_notify('pgrst', 'reload schema');

-- Verify function exists
SELECT
    'get_goals function exists: ' || COUNT(*)::text as status
FROM pg_proc
WHERE proname = 'get_goals'
  AND pg_get_function_arguments(oid) LIKE '%only_in_progress%query_roomId%row_count%';
