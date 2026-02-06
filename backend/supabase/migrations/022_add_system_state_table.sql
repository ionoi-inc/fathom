-- System state table for persistent key-value storage
-- Used by FarcasterBot and other services to track state across restarts

CREATE TABLE IF NOT EXISTS system_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for quick lookups
CREATE INDEX IF NOT EXISTS idx_system_state_updated_at ON system_state(updated_at);

-- Grant permissions
GRANT SELECT, INSERT, UPDATE ON system_state TO anon, authenticated, service_role;
