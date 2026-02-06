-- Quick verification script to check if ElizaOS functions exist
-- Run this in Supabase SQL Editor to verify migrations were applied

-- Check create_room function
SELECT
    proname as function_name,
    pg_get_function_identity_arguments(oid) as signature
FROM pg_proc
WHERE proname = 'create_room';

-- Check get_goals function
SELECT
    proname as function_name,
    pg_get_function_identity_arguments(oid) as signature
FROM pg_proc
WHERE proname = 'get_goals';

-- Check if tables exist
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN ('rooms', 'memories', 'messages', 'goals');

-- Force PostgREST schema cache refresh
-- This sends a notification to PostgREST to reload its schema
NOTIFY pgrst, 'reload schema';
