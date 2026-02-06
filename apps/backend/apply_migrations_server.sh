#!/bin/bash
# Apply missing migrations to Supabase

cd /var/www/fathom/backend

# Get Supabase connection details from .env
SUPABASE_URL=$(grep NEXT_PUBLIC_SUPABASE_URL .env | cut -d= -f2 | tr -d '"' | tr -d ' ')
SUPABASE_KEY=$(grep SUPABASE_SECRET_KEY .env | cut -d= -f2 | tr -d '"' | tr -d ' ')

# Extract host from URL
PGHOST=$(echo $SUPABASE_URL | sed 's|https://||' | sed 's|.supabase.co||')

echo "Applying migrations to Supabase..."
echo "Host: ${PGHOST}.supabase.co"

# Apply migrations using psql
PGPASSWORD=$SUPABASE_KEY psql -h ${PGHOST}.supabase.co -p 5432 -U postgres -d postgres << 'SQL'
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

-- Verify
SELECT 'create_room function exists' as status WHERE EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'create_room');
SELECT 'memories table exists' as status WHERE EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'memories');
SQL

echo "Migrations applied!"
