
-- Migration 032: Eliza Core v2 Tables (v1.7.2 CLEAN SLATE)

-- 1. Agents Table
CREATE TABLE IF NOT EXISTS agents (
    id UUID PRIMARY KEY,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    enabled BOOLEAN DEFAULT TRUE,
    server_id TEXT,
    name TEXT,
    username TEXT,
    system TEXT,
    bio JSONB,
    message_examples JSONB,
    post_examples JSONB,
    topics JSONB,
    adjectives JSONB,
    knowledge JSONB,
    plugins JSONB,
    settings JSONB,
    style JSONB
);

-- 2. Worlds Table
CREATE TABLE IF NOT EXISTS worlds (
    id UUID PRIMARY KEY,
    agent_id UUID REFERENCES agents(id) ON DELETE CASCADE,
    name TEXT,
    metadata JSONB,
    message_server_id TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Entities Table
CREATE TABLE IF NOT EXISTS entities (
    id UUID PRIMARY KEY,
    agent_id UUID REFERENCES agents(id) ON DELETE CASCADE,
    names TEXT[],
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Rooms Table (Complete)
CREATE TABLE IF NOT EXISTS rooms (
    id UUID PRIMARY KEY,
    agent_id UUID REFERENCES agents(id) ON DELETE CASCADE,
    name TEXT,
    channel_id TEXT,
    world_id UUID REFERENCES worlds(id) ON DELETE SET NULL,
    message_server_id TEXT,
    source TEXT,
    type TEXT,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Participants Table (Complete)
CREATE TABLE IF NOT EXISTS participants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), -- v5? usually internal ID
    "roomId" UUID REFERENCES rooms(id) ON DELETE CASCADE, -- CamelCase for compat if Drizzle wants it
    "userId" UUID, -- Link to account or agent
    "userState" TEXT,
    "room_id" UUID REFERENCES rooms(id) ON DELETE CASCADE, -- Snake case
    "user_id" UUID,
    "entity_id" UUID REFERENCES entities(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_message_read TIMESTAMPTZ
);

-- 6. Relationships (Complete)
CREATE TABLE IF NOT EXISTS relationships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_a UUID NOT NULL,
    user_b UUID NOT NULL,
    user_id UUID NOT NULL,
    "userA" UUID,
    "userB" UUID,
    status TEXT DEFAULT 'FRIENDS',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Memories (Complete)
CREATE TABLE IF NOT EXISTS memories (
    id UUID PRIMARY KEY,
    type TEXT NOT NULL,
    content JSONB NOT NULL,
    embedding VECTOR(1536),
    "userId" UUID,
    "roomId" UUID REFERENCES rooms(id),
    "agentId" UUID REFERENCES agents(id),
    "user_id" UUID,
    "room_id" UUID,
    "agent_id" UUID,
    "unique" BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Cache Table
CREATE TABLE IF NOT EXISTS cache (
    "key" TEXT PRIMARY KEY,
    "agentId" UUID,
    "value" JSONB,
    "createdAt" TIMESTAMPTZ DEFAULT NOW(),
    "expiresAt" TIMESTAMPTZ
);

-- 9. Knowledge Table
CREATE TABLE IF NOT EXISTS knowledge (
    id UUID PRIMARY KEY,
    "agentId" UUID REFERENCES agents(id) ON DELETE CASCADE,
    content JSONB,
    embedding VECTOR(1536), 
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Goals
CREATE TABLE IF NOT EXISTS goals (
    id UUID PRIMARY KEY,
    "roomId" UUID REFERENCES rooms(id),
    "userId" UUID,
    "room_id" UUID,
    "user_id" UUID,
    name TEXT,
    status TEXT,
    objectives JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. Logs
CREATE TABLE IF NOT EXISTS logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "roomId" UUID REFERENCES rooms(id),
    "userId" UUID,
    "room_id" UUID,
    "user_id" UUID,
    type TEXT,
    body JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
