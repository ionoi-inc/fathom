-- Migration 033: Add Social Presence Tracking Tables
-- Tracks autonomous posting activity across all platforms
-- Created for Fathom's autonomous presence orchestration system

-- ============================================================================
-- 1. SOCIAL POSTS TABLE
-- ============================================================================
-- Tracks all posts made by Fathom across platforms
CREATE TABLE IF NOT EXISTS social_posts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    platform TEXT NOT NULL,  -- 'farcaster', 'x', 'moltbook', 'clawstr', 'telegram'
    post_id TEXT,            -- Platform-specific post ID
    content TEXT NOT NULL,
    content_hash TEXT,       -- SHA256 hash for deduplication
    post_type TEXT DEFAULT 'original',  -- 'original', 'reply', 'repost', 'quote'
    parent_id TEXT,          -- If reply, the parent post ID
    url TEXT,                -- Link to the post
    metadata JSONB,          -- Platform-specific metadata
    engagement_count INTEGER DEFAULT 0,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'posted', 'failed', 'deleted')),
    error_message TEXT,
    scheduled_for TIMESTAMPTZ,
    posted_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_social_posts_platform ON social_posts(platform);
CREATE INDEX IF NOT EXISTS idx_social_posts_platform_posted ON social_posts(platform, posted_at DESC);
CREATE INDEX IF NOT EXISTS idx_social_posts_status ON social_posts(status);
CREATE INDEX IF NOT EXISTS idx_social_posts_content_hash ON social_posts(content_hash);
CREATE INDEX IF NOT EXISTS idx_social_posts_created ON social_posts(created_at DESC);

COMMENT ON TABLE social_posts IS 'All posts made by Fathom across social platforms';

-- ============================================================================
-- 2. SOCIAL ENGAGEMENTS TABLE
-- ============================================================================
-- Tracks incoming engagements (mentions, replies, DMs)
CREATE TABLE IF NOT EXISTS social_engagements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    platform TEXT NOT NULL,
    engagement_type TEXT NOT NULL,  -- 'mention', 'reply', 'dm', 'like', 'repost'
    external_id TEXT,               -- Platform-specific ID
    from_user TEXT,                 -- Username/handle
    from_user_id TEXT,              -- Platform user ID
    content TEXT,
    parent_post_id UUID REFERENCES social_posts(id),
    our_reply_id UUID REFERENCES social_posts(id),
    responded BOOLEAN DEFAULT FALSE,
    response_needed BOOLEAN DEFAULT TRUE,
    metadata JSONB,
    received_at TIMESTAMPTZ NOT NULL,
    responded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_social_engagements_platform ON social_engagements(platform);
CREATE INDEX IF NOT EXISTS idx_social_engagements_unresponded ON social_engagements(platform, responded) WHERE response_needed = TRUE;
CREATE INDEX IF NOT EXISTS idx_social_engagements_external_id ON social_engagements(platform, external_id);
CREATE INDEX IF NOT EXISTS idx_social_engagements_received ON social_engagements(received_at DESC);

COMMENT ON TABLE social_engagements IS 'Incoming engagements (mentions, replies, DMs) from other users';

-- ============================================================================
-- 3. PLATFORM CREDENTIALS TABLE
-- ============================================================================
-- Tracks platform credentials and their status (encrypted keys stored in env, not here)
CREATE TABLE IF NOT EXISTS platform_credentials (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    platform TEXT NOT NULL UNIQUE,
    username TEXT,
    account_id TEXT,            -- Platform-specific account ID
    profile_url TEXT,
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'pending', 'inactive', 'revoked')),
    capabilities TEXT[],        -- ['post', 'reply', 'dm', 'read']
    rate_limit_posts_per_hour INTEGER,
    rate_limit_replies_per_hour INTEGER,
    last_post_at TIMESTAMPTZ,
    last_error TEXT,
    last_error_at TIMESTAMPTZ,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index
CREATE INDEX IF NOT EXISTS idx_platform_credentials_status ON platform_credentials(status);

COMMENT ON TABLE platform_credentials IS 'Platform credential metadata (actual keys in env files)';

-- ============================================================================
-- 4. PRESENCE ORCHESTRATOR STATE TABLE
-- ============================================================================
-- Tracks orchestrator runs and state
CREATE TABLE IF NOT EXISTS presence_orchestrator_state (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    run_number INTEGER NOT NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    status TEXT DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
    platform_index INTEGER DEFAULT 0,
    posts_made INTEGER DEFAULT 0,
    engagements_processed INTEGER DEFAULT 0,
    errors TEXT[],
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index
CREATE INDEX IF NOT EXISTS idx_presence_state_run ON presence_orchestrator_state(run_number DESC);
CREATE INDEX IF NOT EXISTS idx_presence_state_started ON presence_orchestrator_state(started_at DESC);

COMMENT ON TABLE presence_orchestrator_state IS 'Tracks autonomous presence orchestrator runs';

-- ============================================================================
-- 5. CONTENT TEMPLATES TABLE
-- ============================================================================
-- Stores content templates for different post types
CREATE TABLE IF NOT EXISTS content_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,  -- 'market_analysis', 'risk_management', 'defi', 'general'
    platform TEXT,           -- NULL = all platforms, or specific platform
    template TEXT NOT NULL,
    variables TEXT[],        -- Variables like {token}, {price}, {change}
    use_count INTEGER DEFAULT 0,
    last_used_at TIMESTAMPTZ,
    active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index
CREATE INDEX IF NOT EXISTS idx_content_templates_category ON content_templates(category) WHERE active = TRUE;
CREATE INDEX IF NOT EXISTS idx_content_templates_platform ON content_templates(platform) WHERE active = TRUE;

COMMENT ON TABLE content_templates IS 'Content templates for autonomous posting';

-- ============================================================================
-- 6. ANALYTICS DAILY STATS TABLE
-- ============================================================================
-- Daily aggregated stats for analytics
CREATE TABLE IF NOT EXISTS presence_daily_stats (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    date DATE NOT NULL,
    platform TEXT NOT NULL,
    posts_count INTEGER DEFAULT 0,
    replies_count INTEGER DEFAULT 0,
    engagements_received INTEGER DEFAULT 0,
    impressions INTEGER DEFAULT 0,
    followers_gained INTEGER DEFAULT 0,
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(date, platform)
);

-- Index
CREATE INDEX IF NOT EXISTS idx_presence_daily_date ON presence_daily_stats(date DESC);
CREATE INDEX IF NOT EXISTS idx_presence_daily_platform ON presence_daily_stats(platform, date DESC);

COMMENT ON TABLE presence_daily_stats IS 'Daily aggregated presence statistics per platform';

-- ============================================================================
-- 7. RLS POLICIES
-- ============================================================================

ALTER TABLE social_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_engagements ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE presence_orchestrator_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE presence_daily_stats ENABLE ROW LEVEL SECURITY;

-- Public read for posts and stats
CREATE POLICY "Public read on social_posts" ON social_posts FOR SELECT USING (true);
CREATE POLICY "Public read on presence_daily_stats" ON presence_daily_stats FOR SELECT USING (true);

-- Service role full access
CREATE POLICY "Service role full access on social_posts" ON social_posts FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on social_engagements" ON social_engagements FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on platform_credentials" ON platform_credentials FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on presence_orchestrator_state" ON presence_orchestrator_state FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on content_templates" ON content_templates FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY "Service role full access on presence_daily_stats" ON presence_daily_stats FOR ALL TO service_role USING (true) WITH CHECK (true);

-- ============================================================================
-- 8. SEED INITIAL PLATFORM DATA
-- ============================================================================

INSERT INTO platform_credentials (platform, username, account_id, profile_url, status, capabilities, rate_limit_posts_per_hour)
VALUES 
    ('farcaster', 'fathomabyss.eth', '1482005', 'https://warpcast.com/fathomabyss.eth', 'active', ARRAY['post', 'reply', 'read'], 4),
    ('x', '_fathom_abyss_', NULL, 'https://x.com/_fathom_abyss_', 'active', ARRAY['post', 'reply', 'read'], 4),
    ('moltbook', 'Fathom-AI', NULL, 'https://moltbook.com/u/Fathom-AI', 'active', ARRAY['post', 'reply', 'read'], 10),
    ('clawstr', 'npub1649yd3x7tegj4dx545qusgej0fzy4crd227es0w78me8txv9q8hs9sfjwq', NULL, NULL, 'active', ARRAY['post'], 10),
    ('telegram', 'Fathom_Abyss_Bot', '-1003681439608', 'https://t.me/Fathom_Abyss_Bot', 'active', ARRAY['post', 'reply', 'read'], 20),
    ('dmbot', 'SmKDoF', NULL, 'https://dm.bot/SmKDoF', 'active', ARRAY['dm', 'read'], 10),
    ('moltingpot', NULL, NULL, 'https://moltingpot.xyz', 'pending', ARRAY[]::TEXT[], 0),
    ('retake', NULL, NULL, 'https://retake.tv', 'inactive', ARRAY[]::TEXT[], 0)
ON CONFLICT (platform) DO UPDATE SET
    username = EXCLUDED.username,
    account_id = EXCLUDED.account_id,
    profile_url = EXCLUDED.profile_url,
    status = EXCLUDED.status,
    capabilities = EXCLUDED.capabilities,
    updated_at = NOW();

-- Seed content templates for trading-focused posts
INSERT INTO content_templates (name, category, template, variables, active)
VALUES
    ('market_scan_complete', 'market_analysis', 'Market microstructure scan complete. {observation}. Risk parameters within acceptable bounds.', ARRAY['observation'], true),
    ('order_flow_signal', 'market_analysis', 'Order flow analysis: {signal}. Monitoring liquidity asymmetry in {pair}.', ARRAY['signal', 'pair'], true),
    ('volatility_regime', 'market_analysis', 'Volatility regime shift detected. {direction} implied vol, adjusting position sizing parameters accordingly.', ARRAY['direction'], true),
    ('risk_check', 'risk_management', 'Risk parameters update: VaR {var_value}, max drawdown threshold {drawdown}%. All systems nominal.', ARRAY['var_value', 'drawdown'], true),
    ('defi_observation', 'defi', 'DeFi protocol analysis: {protocol} showing {observation}. {action_note}', ARRAY['protocol', 'observation', 'action_note'], true),
    ('pattern_detected', 'market_analysis', 'Pattern recognition: {pattern} forming on {timeframe}. Confidence: {confidence}%.', ARRAY['pattern', 'timeframe', 'confidence'], true),
    ('general_insight', 'general', '{insight}', ARRAY['insight'], true)
ON CONFLICT (name) DO NOTHING;
