-- Create the create_room function that the ElizaOS adapter expects
-- This function is called by the SupabaseDatabaseAdapter
-- The adapter calls it with parameter name 'roomId' (camelCase)
-- DROP existing function first to allow parameter name change

DROP FUNCTION IF EXISTS create_room(uuid);
DROP FUNCTION IF EXISTS create_room();

CREATE OR REPLACE FUNCTION create_room(roomId UUID DEFAULT gen_random_uuid())
RETURNS TABLE(id UUID) AS $$
BEGIN
    INSERT INTO rooms (id) VALUES (roomId) ON CONFLICT (id) DO NOTHING;
    RETURN QUERY SELECT roomId AS id;
END;
$$ LANGUAGE plpgsql;
