-- Create the create_room function
DROP FUNCTION IF EXISTS create_room(uuid);
DROP FUNCTION IF EXISTS create_room();
CREATE OR REPLACE FUNCTION create_room(roomId UUID DEFAULT gen_random_uuid())
RETURNS TABLE(id UUID) AS $$
BEGIN
    INSERT INTO rooms (id) VALUES (roomId) ON CONFLICT (id) DO NOTHING;
    RETURN QUERY SELECT roomId AS id;
END;
$$ LANGUAGE plpgsql;

-- Create memories table
CREATE TABLE IF NOT EXISTS memories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId" UUID REFERENCES accounts(id) ON DELETE SET NULL,
    "roomId" UUID REFERENCES rooms(id) ON DELETE SET NULL,
    content JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_memories_userId ON memories("userId");
CREATE INDEX IF NOT EXISTS idx_memories_roomId ON memories("roomId");
CREATE INDEX IF NOT EXISTS idx_memories_created_at ON memories(created_at);
