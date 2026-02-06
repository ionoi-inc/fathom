// Token Addresses
export const FATHOM_TOKEN_ADDRESS = '0x945320509683cFC75190684A8D258e8711353B07';

// Contract Addresses
export const PARIMUTUEL_CONTRACT_ADDRESS = process.env.PARIMUTUEL_CONTRACT_ADDRESS || '';

// Base Network
export const BASE_CHAIN_ID = 8453;
export const BASE_RPC_URL = process.env.BASE_RPC_URL || 'https://mainnet.base.org';

// DEX Addresses (Base)
export const UNISWAP_V3_FACTORY_BASE = '0x33128a8fC17869897dcE68Ed026d694621f6FDfD';
export const AERODROME_ROUTER_BASE = '0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43';

// Paper Trading Configuration
export const PAPER_TRADING_CONFIG = {
    // Starting capital for each agent
    STARTING_CAPITAL_USD: 1000,

    // Position sizing limits
    MAX_POSITION_USD: 100, // Max $100 per trade
    MAX_POSITION_PERCENT: 0.10, // Max 10% of portfolio per trade

    // Trading limits
    MAX_DAILY_TRADES: 5, // Max 5 trades per agent per day
    MIN_TIME_BETWEEN_TRADES_MS: 15 * 60 * 1000, // 15 minutes

    // Risk management
    TAKE_PROFIT_PERCENT: 10, // Take profit at +10%
    STOP_LOSS_PERCENT: 5, // Stop loss at -5%

    // Time-based exits
    FATHOM_MAX_HOLD_HOURS: 7 * 24, // 7 days for Fathom
    ABYSS_MAX_HOLD_HOURS: 24, // 24 hours for Abyss

    // Strategy parameters
    FATHOM_MIN_CONFIDENCE: 0.70, // 70% confidence required
    ABYSS_MIN_CONFIDENCE: 0.55, // 55% confidence required

    // Position sizing multipliers
    FATHOM_SIZE_MULTIPLIER: 2.0, // 2x Abyss's size
    ABYSS_SIZE_MULTIPLIER: 1.0, // Base size
};

// Prediction Market Configuration
export const PREDICTION_TRADING_CONFIG = {
    // Enable/disable prediction market paper trading
    ENABLED: process.env.PREDICTION_PAPER_TRADING_ENABLED === 'true',

    // Starting capital for each agent
    STARTING_CAPITAL_USD: Number(process.env.PREDICTION_STARTING_CAPITAL_USD) || 1000,

    // Position sizing limits
    MAX_BET_USD: 100, // Max $100 per bet
    MAX_BET_PERCENT: 0.10, // Max 10% of portfolio per bet

    // Trading limits
    MAX_OPEN_POSITIONS: 5, // Max 5 open bets at once
    MAX_DAILY_BETS: 3, // Max 3 bets per agent per day

    // Market filtering
    MIN_LIQUIDITY_USD: 10000, // Don't bet on markets with <$10k liquidity
    MIN_EDGE_THRESHOLD: 0.05, // Minimum 5% perceived edge to bet
    MIN_TIME_TO_CLOSE_HOURS: 2, // Don't bet on markets closing in <2 hours

    // Risk management
    MAX_CATEGORY_EXPOSURE: 0.30, // Max 30% of portfolio in one category
};

// Data storage paths
export const DATA_PATHS = {
    PAPER_TRADING_ROOT: './data/paper-trading',
    PORTFOLIO: './data/paper-trading/portfolio.json',
    TRADES: './data/paper-trading/trades',
    PREDICTION_TRADING_ROOT: './data/prediction-trading',
    PREDICTION_PORTFOLIO: './data/prediction-trading/portfolio.json',
    PREDICTION_BETS: './data/prediction-trading/bets',
    HISTORICAL: './data/historical',
};
