-- Auto-refresh PostgREST schema cache on DDL changes
-- This ensures PostgREST automatically reloads its schema cache when functions/tables change

-- Create event trigger function to notify PostgREST
CREATE OR REPLACE FUNCTION pgrst_watch() RETURNS event_trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NOTIFY pgrst, 'reload schema';
END;
$$;

-- Drop existing trigger if it exists
DROP EVENT TRIGGER IF EXISTS pgrst_watch;

-- Create event trigger that fires after DDL commands
CREATE EVENT TRIGGER pgrst_watch
ON ddl_command_end
EXECUTE FUNCTION pgrst_watch();

-- Manually trigger a reload now
NOTIFY pgrst, 'reload schema';
