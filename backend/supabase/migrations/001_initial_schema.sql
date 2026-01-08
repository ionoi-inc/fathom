-- Fathom Database Schema for Supabase
-- Run this in Supabase SQL Editor to create all tables

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- TOKEN PRICE CACHE
-- ============================================
CREATE TABLE IF NOT EXISTS token_price_cache (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    token_address TEXT NOT NULL,
    timeframe TEXT NOT NULL, -- '5m', '15m', '1h', '4h', '1d'
    timestamp BIGINT NOT NULL, -- Unix timestamp
    open NUMERIC NOT NULL,
    high NUMERIC NOT NULL,
    low NUMERIC NOT NULL,
    close NUMERIC NOT NULL,
    volume NUMERIC DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Unique constraint to prevent duplicates
    UNIQUE(token_address, timeframe, timestamp)
);

-- Indexes for fast lookups
CREATE INDEX idx_token_price_cache_token_timeframe
    ON token_price_cache(token_address, timeframe);
CREATE INDEX idx_token_price_cache_timestamp
    ON token_price_cache(timestamp DESC);

-- ============================================
-- WALLET TRADES CACHE
-- ============================================
CREATE TABLE IF NOT EXISTS wallet_trades_cache (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wallet_address TEXT NOT NULL,
    token_address TEXT NOT NULL,
    signature TEXT NOT NULL, -- Transaction signature
    type TEXT NOT NULL CHECK (type IN ('buy', 'sell', 'unknown')),
    amount NUMERIC NOT NULL,
    price NUMERIC DEFAULT 0,
    timestamp BIGINT NOT NULL,
    pnl NUMERIC DEFAULT 0, -- Profit/loss for this trade
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    -- Unique constraint
    UNIQUE(wallet_address, token_address, signature)
);

-- Indexes
CREATE INDEX idx_wallet_trades_wallet_token
    ON wallet_trades_cache(wallet_address, token_address);
CREATE INDEX idx_wallet_trades_timestamp
    ON wallet_trades_cache(timestamp DESC);

-- ============================================
-- COPY TRADING TARGETS
-- ============================================
CREATE TABLE IF NOT EXISTS copy_trading_targets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wallet_address TEXT NOT NULL UNIQUE,
    network TEXT DEFAULT 'solana', -- 'solana', 'ethereum', 'base'
    name TEXT,
    score NUMERIC DEFAULT 0, -- Performance score
    total_trades INTEGER DEFAULT 0,
    win_rate NUMERIC DEFAULT 0,
    total_pnl NUMERIC DEFAULT 0,
    sharpe_ratio NUMERIC DEFAULT 0,
    max_drawdown NUMERIC DEFAULT 0,
    active BOOLEAN DEFAULT true,
    tags TEXT[], -- ['degen', 'conservative', 'nft-trader']
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_copy_targets_active_score
    ON copy_trading_targets(active, score DESC);

-- ============================================
-- BACKTEST RESULTS
-- ============================================
CREATE TABLE IF NOT EXISTS backtest_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    token_address TEXT NOT NULL,
    wallet_address TEXT, -- NULL if general backtest
    strategy TEXT NOT NULL, -- 'sma_crossover', 'rsi', 'custom'
    timeframe TEXT, -- '5m', '1h', etc.
    lookback_days INTEGER,
    total_trades INTEGER DEFAULT 0,
    win_rate NUMERIC DEFAULT 0,
    profit NUMERIC DEFAULT 0, -- Percentage
    max_drawdown NUMERIC DEFAULT 0,
    sharpe_ratio NUMERIC DEFAULT 0,
    parameters JSONB, -- Store strategy parameters
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_backtest_token
    ON backtest_results(token_address, created_at DESC);
CREATE INDEX idx_backtest_wallet
    ON backtest_results(wallet_address, created_at DESC);

-- ============================================
-- AGENT TRADING HISTORY
-- ============================================
CREATE TABLE IF NOT EXISTS agent_trading_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agent_name TEXT NOT NULL,
    network TEXT NOT NULL, -- 'solana', 'base', etc.
    token_address TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('buy', 'sell', 'hold')),
    amount NUMERIC,
    price NUMERIC,
    reason TEXT, -- Why the agent made this decision
    confidence NUMERIC, -- 0-1 confidence score
    signature TEXT, -- Transaction signature if executed
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'executed', 'failed', 'cancelled')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    executed_at TIMESTAMPTZ
);

-- Indexes
CREATE INDEX idx_agent_history_agent_time
    ON agent_trading_history(agent_name, created_at DESC);
CREATE INDEX idx_agent_history_token
    ON agent_trading_history(token_address, created_at DESC);

-- ============================================
-- SENTIMENT DATA CACHE
-- ============================================
CREATE TABLE IF NOT EXISTS sentiment_data_cache (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    token_address TEXT NOT NULL,
    source TEXT NOT NULL, -- 'twitter', 'discord', 'farcaster'
    sentiment_score NUMERIC NOT NULL, -- -1 to 1
    volume INTEGER DEFAULT 0, -- Number of mentions
    keywords TEXT[],
    raw_data JSONB, -- Store full response
    timestamp BIGINT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(token_address, source, timestamp)
);

-- Indexes
CREATE INDEX idx_sentiment_token_source
    ON sentiment_data_cache(token_address, source, timestamp DESC);

-- ============================================
-- PARSED TRANSACTIONS CACHE
-- ============================================
CREATE TABLE IF NOT EXISTS parsed_transactions_cache (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    signature TEXT NOT NULL UNIQUE,
    wallet_address TEXT NOT NULL,
    token_address TEXT,
    type TEXT, -- 'swap', 'transfer', 'stake', etc.
    amount_in NUMERIC,
    amount_out NUMERIC,
    token_in TEXT,
    token_out TEXT,
    timestamp BIGINT NOT NULL,
    parsed_data JSONB, -- Full parsed transaction
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_parsed_tx_wallet
    ON parsed_transactions_cache(wallet_address, timestamp DESC);
CREATE INDEX idx_parsed_tx_token
    ON parsed_transactions_cache(token_address, timestamp DESC);

-- ============================================
-- SYSTEM METRICS
-- ============================================
CREATE TABLE IF NOT EXISTS system_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    metric_name TEXT NOT NULL,
    metric_value NUMERIC NOT NULL,
    metadata JSONB,
    timestamp BIGINT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index
CREATE INDEX idx_metrics_name_time
    ON system_metrics(metric_name, timestamp DESC);

-- ============================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS on sensitive tables
ALTER TABLE copy_trading_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE backtest_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_trading_history ENABLE ROW LEVEL SECURITY;

-- Public read access to cached data (price, sentiment)
-- Write access only via service role

-- Allow read for all on cache tables
CREATE POLICY "Public read access on price cache"
    ON token_price_cache FOR SELECT
    USING (true);

CREATE POLICY "Public read access on sentiment cache"
    ON sentiment_data_cache FOR SELECT
    USING (true);

-- Service role can write to cache tables
CREATE POLICY "Service role write on price cache"
    ON token_price_cache FOR ALL
    USING (auth.role() = 'service_role');

CREATE POLICY "Service role write on wallet trades"
    ON wallet_trades_cache FOR ALL
    USING (auth.role() = 'service_role');

CREATE POLICY "Service role write on sentiment"
    ON sentiment_data_cache FOR ALL
    USING (auth.role() = 'service_role');

-- ============================================
-- FUNCTIONS
-- ============================================

-- Function to clean old cache data (run daily via cron)
CREATE OR REPLACE FUNCTION clean_old_cache_data()
RETURNS void AS $$
BEGIN
    -- Delete price data older than 90 days
    DELETE FROM token_price_cache
    WHERE timestamp < EXTRACT(EPOCH FROM NOW() - INTERVAL '90 days');

    -- Delete sentiment data older than 30 days
    DELETE FROM sentiment_data_cache
    WHERE timestamp < EXTRACT(EPOCH FROM NOW() - INTERVAL '30 days');

    -- Delete parsed transactions older than 60 days
    DELETE FROM parsed_transactions_cache
    WHERE timestamp < EXTRACT(EPOCH FROM NOW() - INTERVAL '60 days');
END;
$$ LANGUAGE plpgsql;

-- Function to get latest cached timestamp for a token
CREATE OR REPLACE FUNCTION get_latest_cache_timestamp(
    p_token_address TEXT,
    p_timeframe TEXT
)
RETURNS BIGINT AS $$
DECLARE
    latest_ts BIGINT;
BEGIN
    SELECT MAX(timestamp) INTO latest_ts
    FROM token_price_cache
    WHERE token_address = p_token_address
      AND timeframe = p_timeframe;

    RETURN COALESCE(latest_ts, 0);
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- INITIAL DATA
-- ============================================

-- Insert some example metrics
INSERT INTO system_metrics (metric_name, metric_value, timestamp)
VALUES ('db_initialized', 1, EXTRACT(EPOCH FROM NOW()));

-- ============================================
-- VIEWS
-- ============================================

-- View for top copy trading targets
CREATE OR REPLACE VIEW top_copy_targets AS
SELECT
    wallet_address,
    name,
    score,
    total_trades,
    win_rate,
    total_pnl,
    sharpe_ratio,
    updated_at
FROM copy_trading_targets
WHERE active = true
ORDER BY score DESC
LIMIT 50;

-- View for recent backtest results
CREATE OR REPLACE VIEW recent_backtests AS
SELECT
    token_address,
    strategy,
    win_rate,
    profit,
    sharpe_ratio,
    created_at
FROM backtest_results
ORDER BY created_at DESC
LIMIT 100;

-- ============================================
-- GRANTS
-- ============================================

-- Grant usage to authenticated users
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;

-- Grant all to service role
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO service_role;

COMMENT ON TABLE token_price_cache IS 'Cached OHLCV price data from Birdeye/Helius';
COMMENT ON TABLE wallet_trades_cache IS 'Cached wallet trading activity';
COMMENT ON TABLE copy_trading_targets IS 'Wallets identified for copy trading';
COMMENT ON TABLE backtest_results IS 'Historical backtest results';
COMMENT ON TABLE agent_trading_history IS 'Agent trading decisions and executions';
COMMENT ON TABLE sentiment_data_cache IS 'Social sentiment data';
COMMENT ON TABLE parsed_transactions_cache IS 'Parsed Solana transactions';
