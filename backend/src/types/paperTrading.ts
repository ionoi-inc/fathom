import { FactorResult } from '../services/QuantFactorService';

/**
 * Agent types for dual persona system
 */
export type AgentType = 'ARCHITECT' | 'HUNTER';

/**
 * Trade actions
 */
export type TradeAction = 'BUY' | 'SELL' | 'HOLD';

/**
 * Position size categories
 */
export type PositionSize = 'SMALL' | 'MEDIUM' | 'LARGE';

/**
 * Trade signal from strategy
 */
export interface TradeSignal {
    action: TradeAction;
    confidence: number; // 0-1
    size: PositionSize | null;
    reason: string;
    factors?: FactorResult;
}

/**
 * Paper trade record
 */
export interface PaperTrade {
    id: string;
    timestamp: number;
    agent: AgentType;
    action: 'BUY' | 'SELL';

    // Entry details
    entryPrice: number;
    amount: number; // FATHOM amount
    usdValue: number;

    // Decision context
    reason: string;
    confidence: number;
    factors: FactorResult;

    // Exit details (null if position still open)
    outcome?: {
        exitPrice: number;
        exitTimestamp: number;
        exitReason: string;
        pnl: number;
        pnlPercent: number;
        holdTimeHours: number;
    };
}

/**
 * Portfolio state for an agent
 */
export interface AgentPortfolio {
    agent: AgentType;

    // Current holdings
    fathomBalance: number;
    usdBalance: number;
    totalValue: number;

    // Open positions
    openTrades: PaperTrade[];

    // Historical performance
    closedTrades: PaperTrade[];

    // Performance metrics
    metrics: PerformanceMetrics;

    // Last update
    lastUpdated: number;
}

/**
 * Performance metrics for an agent
 */
export interface PerformanceMetrics {
    // Trading statistics
    totalTrades: number;
    winningTrades: number;
    losingTrades: number;
    winRate: number; // percentage

    // Financial metrics
    totalPnl: number;
    totalPnlPercent: number;
    avgProfit: number;
    avgLoss: number;
    avgWin: number;
    largestWin: number;
    largestLoss: number;

    // Risk metrics
    sharpeRatio: number;
    maxDrawdown: number;
    maxDrawdownPercent: number;
    currentDrawdown: number;

    // Trading behavior
    avgHoldTimeHours: number;
    avgPositionSize: number;
    totalVolume: number;

    // Comparison
    vsHoldPnl: number; // PnL vs buy-and-hold
    vsHoldPercent: number;

    // Last calculated
    lastCalculated: number;
}

/**
 * Paper trading portfolio (both agents)
 */
export interface PaperTradingPortfolio {
    ARCHITECT: AgentPortfolio;
    HUNTER: AgentPortfolio;

    // Comparison metrics
    comparison: {
        architectOutperformance: number; // ARCHITECT PnL - HUNTER PnL
        totalCombinedPnl: number;
        totalCombinedValue: number;
    };

    lastUpdated: number;
}

/**
 * Trade execution result
 */
export interface TradeExecutionResult {
    success: boolean;
    trade?: PaperTrade;
    error?: string;
    message: string;
}

/**
 * Daily trading summary
 */
export interface DailyTradingSummary {
    date: string; // YYYY-MM-DD
    architect: {
        tradesExecuted: number;
        pnl: number;
        winRate: number;
    };
    hunter: {
        tradesExecuted: number;
        pnl: number;
        winRate: number;
    };
    totalPnl: number;
    bestTrade: PaperTrade | null;
    worstTrade: PaperTrade | null;
}

/**
 * Backtest configuration
 */
export interface BacktestConfig {
    startDate: number;
    endDate: number;
    startingCapital: number;
    agent: AgentType;
    strategyParams?: Record<string, any>;
}

/**
 * Backtest result
 */
export interface BacktestResult {
    config: BacktestConfig;
    portfolio: AgentPortfolio;
    trades: PaperTrade[];
    metrics: PerformanceMetrics;

    // Equity curve
    equityCurve: Array<{
        timestamp: number;
        value: number;
        drawdown: number;
    }>;

    // Period analysis
    monthlyReturns: Array<{
        month: string;
        return: number;
        trades: number;
    }>;
}
