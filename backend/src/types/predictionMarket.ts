/**
 * Type definitions for DFlow Prediction Markets
 */

export type PredictionOutcome = 'YES' | 'NO';
export type MarketStatus = 'initialized' | 'active' | 'inactive' | 'closed' | 'determined';
export type BetStatus = 'OPEN' | 'CLOSED' | 'SETTLED';

/**
 * DFlow API Response Types
 */
export interface DFlowEvent {
    ticker: string;
    seriesTicker: string;
    title: string;
    subtitle?: string;
    competition?: string;
    competitionScope?: string;
    imageUrl?: string;
    liquidity?: number;
    openInterest?: number;
    volume?: number;
    volume24h?: number;
    strikeDate?: number;
    strikePeriod?: string;
    settlementSources?: Array<{
        name: string;
        url: string;
    }>;
    markets?: DFlowMarket[];
}

export interface DFlowMarket {
    ticker: string;
    eventTicker: string;
    subtitle: string;
    liquidity?: number;
    volume?: number;
    volume24h?: number;
    yesPrice?: number;      // Price of YES outcome token
    noPrice?: number;       // Price of NO outcome token
    yesImplied?: number;    // Implied probability (0-1)
    noImplied?: number;     // Implied probability (0-1)
    status: MarketStatus;
    resolved?: boolean;
    outcome?: boolean;      // true = YES won, false = NO won
}

export interface DFlowEventsResponse {
    events: DFlowEvent[];
    cursor?: number;
}

export interface DFlowMarketDetails extends DFlowMarket {
    description?: string;
    startDate?: number;
    endDate?: number;
    resolutionSource?: string;
}

/**
 * Paper Trading Types
 */
export interface PaperPredictionBet {
    id: string;
    timestamp: number;
    agent: 'FATHOM' | 'ABYSS';

    // Market details
    eventTicker: string;
    eventTitle: string;
    marketTicker: string;
    marketSubtitle?: string;
    outcome: PredictionOutcome;

    // Entry
    entryTimestamp: number;
    entryOdds: number;          // Implied probability (0-1)
    entryPrice: number;         // Cost per share in USD
    shares: number;             // Number of outcome tokens
    usdInvested: number;        // Total USD invested

    // Position
    status: BetStatus;

    // Exit (if closed early)
    exitTimestamp?: number;
    exitOdds?: number;
    exitPrice?: number;
    exitValue?: number;         // USD received
    exitReason?: string;

    // Settlement (if market resolved)
    settledTimestamp?: number;
    marketResolved?: boolean;
    marketOutcome?: PredictionOutcome;
    payout?: number;            // Final USD payout
    pnl?: number;               // Profit/loss in USD
    pnlPercent?: number;        // P&L percentage
    roi?: number;               // Return on investment

    // Metadata
    reason: string;             // Why this bet was made
    confidence: number;         // Bot confidence (0-1)
    discussionSummary?: string; // Group chat consensus
    factors?: Record<string, any>; // Analysis factors
}

export interface AgentPredictionPortfolio {
    agent: 'FATHOM' | 'ABYSS';
    usdBalance: number;
    openBets: PaperPredictionBet[];
    closedBets: PaperPredictionBet[];
    settledBets: PaperPredictionBet[];

    totalValue: number;         // USD balance + open position value
    totalPnl: number;           // All-time P&L
    totalVolume: number;        // Total USD wagered

    metrics: PredictionMetrics;
    lastUpdated: number;
}

export interface PredictionMetrics {
    totalBets: number;
    openBets: number;
    settledBets: number;

    winningBets: number;
    losingBets: number;
    winRate: number;            // Percentage

    totalPnl: number;
    totalPnlPercent: number;
    avgPnl: number;
    avgWin: number;
    avgLoss: number;
    largestWin: number;
    largestLoss: number;

    avgRoi: number;             // Average ROI per bet
    avgHoldTimeHours: number;
    avgEdge: number;            // Avg difference between entry odds and outcome

    roiPercent: number;         // (totalValue - startingCapital) / startingCapital
    sharpeRatio?: number;
    maxDrawdown?: number;
    maxDrawdownPercent?: number;

    // Category breakdown
    categoryStats?: Record<string, {
        bets: number;
        wins: number;
        winRate: number;
        pnl: number;
    }>;

    lastCalculated: number;
}

export interface PredictionPortfolio {
    FATHOM: AgentPredictionPortfolio;
    ABYSS: AgentPredictionPortfolio;
}

/**
 * Market Analysis Types
 */
export interface MarketAnalysis {
    eventTicker: string;
    eventTitle: string;
    marketTicker: string;

    // Current state
    yesImplied: number;         // YES implied probability
    noImplied: number;          // NO implied probability
    liquidity: number;
    volume24h: number;
    hoursUntilClose?: number;

    // Edge analysis
    perceivedYesProbability?: number;  // Bot's estimate
    perceivedNoProbability?: number;
    yesEdge?: number;           // Bot probability - market probability
    noEdge?: number;

    // Value assessment
    hasValue: boolean;
    bestSide?: PredictionOutcome;
    expectedValue?: number;     // Expected USD return per $1 bet
    confidence: number;         // Bot confidence (0-1)

    // Risk factors
    liquidityRisk: 'LOW' | 'MEDIUM' | 'HIGH';
    timeRisk: 'LOW' | 'MEDIUM' | 'HIGH';
    informationRisk: 'LOW' | 'MEDIUM' | 'HIGH';
    overallRisk: 'LOW' | 'MEDIUM' | 'HIGH';

    // Reasoning
    factors: string[];
    reasoning: string;
    recommendation: 'STRONG_BET' | 'MODERATE_BET' | 'WEAK_BET' | 'PASS';

    analyzedAt: number;
}

export interface BetSuggestion {
    market: DFlowMarketDetails;
    analysis: MarketAnalysis;
    suggestedOutcome: PredictionOutcome;
    suggestedAmount: number;    // USD
    reasoning: string;
    urgency: 'HIGH' | 'MEDIUM' | 'LOW'; // Based on time to close
}

/**
 * Configuration
 */
export interface PredictionTradingConfig {
    ENABLED: boolean;
    STARTING_CAPITAL_USD: number;
    MAX_BET_USD: number;
    MAX_BET_PERCENT: number;        // Of portfolio value
    MAX_OPEN_POSITIONS: number;
    MAX_DAILY_BETS: number;
    MIN_LIQUIDITY_USD: number;      // Don't bet on markets with less liquidity
    MIN_EDGE_THRESHOLD: number;     // Minimum edge to consider betting (e.g., 0.05 = 5%)
    MIN_TIME_TO_CLOSE_HOURS: number; // Don't bet on markets closing too soon
}

/**
 * Trade execution results
 */
export interface PredictionTradeResult {
    success: boolean;
    bet?: PaperPredictionBet;
    message: string;
    error?: string;
}

export interface PositionCloseResult {
    success: boolean;
    bet?: PaperPredictionBet;
    pnl?: number;
    pnlPercent?: number;
    message: string;
    error?: string;
}

/**
 * WebSocket types (for future real-time updates)
 */
export interface DFlowPriceUpdate {
    ticker: string;
    yesPrice: number;
    noPrice: number;
    timestamp: number;
}

export interface DFlowTradeUpdate {
    ticker: string;
    outcome: PredictionOutcome;
    price: number;
    amount: number;
    timestamp: number;
}
