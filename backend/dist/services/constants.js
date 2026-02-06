"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DATA_PATHS = exports.PAPER_TRADING_CONFIG = exports.AERODROME_ROUTER_BASE = exports.UNISWAP_V3_FACTORY_BASE = exports.BASE_RPC_URL = exports.BASE_CHAIN_ID = exports.PARIMUTUEL_CONTRACT_ADDRESS = exports.FATHOM_TOKEN_ADDRESS = void 0;
// Token Addresses
exports.FATHOM_TOKEN_ADDRESS = '0x945320509683cFC75190684A8D258e8711353B07';
// Contract Addresses
exports.PARIMUTUEL_CONTRACT_ADDRESS = process.env.PARIMUTUEL_CONTRACT_ADDRESS || '';
// Base Network
exports.BASE_CHAIN_ID = 8453;
exports.BASE_RPC_URL = process.env.BASE_RPC_URL || 'https://mainnet.base.org';
// DEX Addresses (Base)
exports.UNISWAP_V3_FACTORY_BASE = '0x33128a8fC17869897dcE68Ed026d694621f6FDfD';
exports.AERODROME_ROUTER_BASE = '0xcF77a3Ba9A5CA399B7c97c74d54e5b1Beb874E43';
// Paper Trading Configuration
exports.PAPER_TRADING_CONFIG = {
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
// Data storage paths
exports.DATA_PATHS = {
    PAPER_TRADING_ROOT: './data/paper-trading',
    PORTFOLIO: './data/paper-trading/portfolio.json',
    TRADES: './data/paper-trading/trades',
    HISTORICAL: './data/historical',
};
