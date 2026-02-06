-- ElizaOS Tables - Required for AgentRuntime with SupabaseDatabaseAdapter
-- This migration creates the core tables needed for ElizaOS to function

-- Accounts table - stores user/entity information
-- Note: Column names are quoted to preserve case for adapter compatibility
CREATE TABLE IF NOT EXISTS accounts (
    id UUID PRIMARY KEY,
    name TEXT,
    username TEXT,
    email TEXT,
    "avatarUrl" TEXT,
    details JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Rooms table - stores interaction spaces (channels, conversations, threads)
CREATE TABLE IF NOT EXISTS rooms (
    id UUID PRIMARY KEY,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Participants table - links users to rooms
-- Note: Column names are quoted to preserve case for adapter compatibility
CREATE TABLE IF NOT EXISTS participants (
    "roomId" UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    "userId" UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    "userState" TEXT CHECK ("userState" IN ('FOLLOWED', 'MUTED')) DEFAULT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY ("roomId", "userId")
);

-- Relationships table - stores relationships between users
-- Note: Column names are quoted to preserve case for adapter compatibility
CREATE TABLE IF NOT EXISTS relationships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userA" UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    "userB" UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    "userId" UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'FRIENDS',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE("userA", "userB")
);

-- Goals table - stores agent goals
-- Note: Column names are quoted to preserve case for adapter compatibility
CREATE TABLE IF NOT EXISTS goals (
    id UUID PRIMARY KEY,
    "roomId" UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    "userId" UUID REFERENCES accounts(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('IN_PROGRESS', 'DONE', 'FAILED')),
    objectives JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Logs table - stores system logs
-- Note: Column names are quoted to preserve case for adapter compatibility
CREATE TABLE IF NOT EXISTS logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "userId" UUID REFERENCES accounts(id) ON DELETE SET NULL,
    "roomId" UUID REFERENCES rooms(id) ON DELETE SET NULL,
    type TEXT NOT NULL,
    body JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
-- Note: Quoted column names to match table definitions
CREATE INDEX IF NOT EXISTS idx_accounts_username ON accounts(username);
CREATE INDEX IF NOT EXISTS idx_accounts_email ON accounts(email);
CREATE INDEX IF NOT EXISTS idx_participants_userId ON participants("userId");
CREATE INDEX IF NOT EXISTS idx_participants_roomId ON participants("roomId");
CREATE INDEX IF NOT EXISTS idx_relationships_userA ON relationships("userA");
CREATE INDEX IF NOT EXISTS idx_relationships_userB ON relationships("userB");
CREATE INDEX IF NOT EXISTS idx_goals_roomId ON goals("roomId");
CREATE INDEX IF NOT EXISTS idx_goals_userId ON goals("userId");
CREATE INDEX IF NOT EXISTS idx_goals_status ON goals(status);
CREATE INDEX IF NOT EXISTS idx_logs_userId ON logs("userId");
CREATE INDEX IF NOT EXISTS idx_logs_roomId ON logs("roomId");
CREATE INDEX IF NOT EXISTS idx_logs_type ON logs(type);

-- RPC function for creating rooms (used by adapter)
-- The adapter calls it with parameter name 'roomId' (camelCase)
-- Note: If function already exists with different parameter name, drop it first
DROP FUNCTION IF EXISTS create_room(uuid);
DROP FUNCTION IF EXISTS create_room();

CREATE OR REPLACE FUNCTION create_room(roomId UUID DEFAULT gen_random_uuid())
RETURNS TABLE(id UUID) AS $$
BEGIN
    INSERT INTO rooms (id) VALUES (roomId) ON CONFLICT (id) DO NOTHING;
    RETURN QUERY SELECT roomId AS id;
END;
$$ LANGUAGE plpgsql;

-- RPC function for getting relationships (used by adapter)
-- Note: Parameter names must match adapter call (usera, userb lowercase)
-- Column names are quoted to avoid conflicts
CREATE OR REPLACE FUNCTION get_relationship(usera UUID, userb UUID)
RETURNS TABLE(
    id UUID,
    "userA" UUID,
    "userB" UUID,
    "userId" UUID,
    status TEXT,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT r.id, r."userA", r."userB", r."userId", r.status, r.created_at
    FROM relationships r
    WHERE (r."userA" = get_relationship.usera AND r."userB" = get_relationship.userb)
       OR (r."userA" = get_relationship.userb AND r."userB" = get_relationship.usera)
    LIMIT 1;
END;
$$ LANGUAGE plpgsql;
