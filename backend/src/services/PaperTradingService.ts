import { v4 as uuidv4 } from 'uuid';
import { FathomPriceService } from './FathomPriceService';
import { QuantFactorService } from './QuantFactorService';
import { ArchitectStrategy, HunterStrategy, FathomTradingStrategy } from './FathomTradingStrategy';
import { PaperTradingStorage } from './PaperTradingStorage';
import {
    AgentType,
    PaperTrade,
    PaperTradingPortfolio,
    TradeExecutionResult,
    PerformanceMetrics,
    AgentPortfolio,
    PositionSize,
} from '../types/paperTrading';
import { PAPER_TRADING_CONFIG, BASE_RPC_URL } from './constants';

/**
 * Paper Trading Service
 * Manages simulated FATHOM trading for both agents
 */
export class PaperTradingService {
    private priceService: FathomPriceService;
    private quantService: QuantFactorService;
    private storage: PaperTradingStorage;

    private architectStrategy: ArchitectStrategy;
    private hunterStrategy: HunterStrategy;

    private portfolio: PaperTradingPortfolio | null = null;
    private lastTradeTime: Map<AgentType, number> = new Map();

    // Broadcast callback for real-time updates
    private broadcastCallback?: (event: any) => void;

    constructor(baseRpcUrl: string = BASE_RPC_URL) {
        this.priceService = new FathomPriceService(baseRpcUrl);
        this.quantService = new QuantFactorService(undefined, baseRpcUrl);
        this.storage = new PaperTradingStorage();

        this.architectStrategy = new ArchitectStrategy(this.quantService, this.priceService);
        this.hunterStrategy = new HunterStrategy(this.quantService, this.priceService);
    }

    /**
     * Initialize the service
     */
    async initialize(): Promise<void> {
        console.log('[PaperTradingService] Initializing...');

        await this.storage.initialize();
        this.portfolio = await this.storage.loadPortfolio();

        console.log('[PaperTradingService] Initialized successfully');
        console.log(
            `[PaperTradingService] ARCHITECT: $${this.portfolio.ARCHITECT.totalValue.toFixed(2)} | ` +
            `HUNTER: $${this.portfolio.HUNTER.totalValue.toFixed(2)}`
        );
    }

    /**
     * Set broadcast callback for real-time updates
     */
    setBroadcastCallback(callback: (event: any) => void): void {
        this.broadcastCallback = callback;
    }

    /**
     * Execute paper trading cycle for an agent
     */
    async executeTradingCycle(agent: AgentType): Promise<TradeExecutionResult> {
        if (!this.portfolio) {
            throw new Error('Service not initialized');
        }

        console.log(`\n[${agent}] === TRADING CYCLE START ===`);

        try {
            // 1. Check rate limiting
            const canTrade = this.checkRateLimit(agent);
            if (!canTrade) {
                const message = `Rate limit: must wait between trades`;
                console.log(`[${agent}] ${message}`);
                return { success: false, message };
            }

            // 2. Check daily trade limit
            const dailyTrades = await this.getDailyTradeCount(agent);
            if (dailyTrades >= PAPER_TRADING_CONFIG.MAX_DAILY_TRADES) {
                const message = `Daily limit reached (${dailyTrades}/${PAPER_TRADING_CONFIG.MAX_DAILY_TRADES})`;
                console.log(`[${agent}] ${message}`);
                return { success: false, message };
            }

            // 3. Evaluate open positions (exits)
            await this.evaluateOpenPositions(agent);

            // 4. Get strategy signal
            const strategy = this.getStrategy(agent);
            const signal = await strategy.analyzeEntry();

            console.log(`[${agent}] Signal: ${signal.action} (confidence: ${(signal.confidence * 100).toFixed(1)}%)`);
            console.log(`[${agent}] Reason: ${signal.reason}`);

            // 5. Execute trade if signal is BUY
            if (signal.action === 'BUY' && signal.size) {
                return await this.executePaperBuy(agent, signal);
            } else {
                return {
                    success: false,
                    message: `No trade (${signal.action} signal)`,
                };
            }
        } catch (error: any) {
            console.error(`[${agent}] Trading cycle error:`, error.message);
            return {
                success: false,
                error: error.message,
                message: 'Trading cycle failed',
            };
        } finally {
            console.log(`[${agent}] === TRADING CYCLE END ===\n`);
        }
    }

    /**
     * Execute a paper buy trade
     */
    private async executePaperBuy(agent: AgentType, signal: any): Promise<TradeExecutionResult> {
        if (!this.portfolio) throw new Error('Portfolio not loaded');

        const agentPortfolio = this.portfolio[agent];
        const currentPrice = await this.priceService.getCurrentPrice();

        // Calculate position size
        const positionUSD = this.calculatePositionSize(
            agent,
            signal.size,
            signal.confidence,
            agentPortfolio.usdBalance
        );

        // Check if we have enough USD
        if (positionUSD > agentPortfolio.usdBalance) {
            return {
                success: false,
                message: `Insufficient USD balance ($${agentPortfolio.usdBalance.toFixed(2)} available)`,
            };
        }

        // Calculate FATHOM amount
        const fathomAmount = positionUSD / currentPrice;

        // Create trade record
        const trade: PaperTrade = {
            id: uuidv4(),
            timestamp: Date.now(),
            agent,
            action: 'BUY',
            entryPrice: currentPrice,
            amount: fathomAmount,
            usdValue: positionUSD,
            reason: signal.reason,
            confidence: signal.confidence,
            factors: signal.factors,
        };

        // Update portfolio
        agentPortfolio.fathomBalance += fathomAmount;
        agentPortfolio.usdBalance -= positionUSD;
        agentPortfolio.openTrades.push(trade);
        agentPortfolio.lastUpdated = Date.now();

        this.updatePortfolioValue(agent);

        // Save to disk
        await this.storage.saveTrade(trade);
        await this.storage.savePortfolio(this.portfolio);

        // Update rate limit
        this.lastTradeTime.set(agent, Date.now());

        // Broadcast event
        this.broadcast({
            type: 'PAPER_TRADE_EXECUTED',
            agent,
            trade,
        });

        console.log(`[${agent}] ✅ BUY EXECUTED: ${fathomAmount.toFixed(2)} FATHOM @ $${currentPrice.toFixed(4)} = $${positionUSD.toFixed(2)}`);

        return {
            success: true,
            trade,
            message: `Bought ${fathomAmount.toFixed(2)} FATHOM for $${positionUSD.toFixed(2)}`,
        };
    }

    /**
     * Evaluate open positions and close if exit conditions met
     */
    private async evaluateOpenPositions(agent: AgentType): Promise<void> {
        if (!this.portfolio) return;

        const agentPortfolio = this.portfolio[agent];
        const currentPrice = await this.priceService.getCurrentPrice();
        const strategy = this.getStrategy(agent);

        for (const trade of agentPortfolio.openTrades) {
            const exitAnalysis = await strategy.analyzeExit(
                trade.entryPrice,
                trade.timestamp,
                currentPrice
            );

            if (exitAnalysis.shouldExit) {
                await this.closePaperTrade(agent, trade, currentPrice, exitAnalysis.reason);
            }
        }
    }

    /**
     * Close a paper trade
     */
    private async closePaperTrade(
        agent: AgentType,
        trade: PaperTrade,
        exitPrice: number,
        exitReason: string
    ): Promise<void> {
        if (!this.portfolio) return;

        const agentPortfolio = this.portfolio[agent];

        // Calculate P&L
        const pnl = (exitPrice - trade.entryPrice) * trade.amount;
        const pnlPercent = ((exitPrice - trade.entryPrice) / trade.entryPrice) * 100;
        const holdTimeHours = (Date.now() - trade.timestamp) / (1000 * 60 * 60);

        // Update trade with outcome
        trade.outcome = {
            exitPrice,
            exitTimestamp: Date.now(),
            exitReason,
            pnl,
            pnlPercent,
            holdTimeHours,
        };

        // Update portfolio
        const exitValue = exitPrice * trade.amount;
        agentPortfolio.usdBalance += exitValue;
        agentPortfolio.fathomBalance -= trade.amount;

        // Move from open to closed trades
        agentPortfolio.openTrades = agentPortfolio.openTrades.filter((t) => t.id !== trade.id);
        agentPortfolio.closedTrades.push(trade);

        this.updatePortfolioValue(agent);
        this.updateMetrics(agent);

        // Save to disk
        await this.storage.saveTrade(trade); // Save updated trade with outcome
        await this.storage.savePortfolio(this.portfolio);

        // Broadcast event
        this.broadcast({
            type: 'PAPER_TRADE_CLOSED',
            agent,
            trade,
        });

        const pnlStr = pnl >= 0 ? `+$${pnl.toFixed(2)}` : `-$${Math.abs(pnl).toFixed(2)}`;
        console.log(`[${agent}] ✅ CLOSED: ${pnlStr} (${pnlPercent >= 0 ? '+' : ''}${pnlPercent.toFixed(2)}%) - ${exitReason}`);
    }

    /**
     * Calculate position size based on agent, confidence, and available balance
     */
    private calculatePositionSize(
        agent: AgentType,
        size: PositionSize,
        confidence: number,
        availableUSD: number
    ): number {
        // Base size by position category
        const baseSizes: Record<PositionSize, number> = {
            SMALL: 50,
            MEDIUM: 75,
            LARGE: 100,
        };

        let positionUSD = baseSizes[size];

        // Apply agent multiplier
        const strategy = this.getStrategy(agent);
        positionUSD *= strategy.getSizeMultiplier();

        // Apply confidence scaling (0.8x to 1.2x based on confidence)
        const confidenceScale = 0.8 + (confidence - 0.5) * 0.8; // 55% conf = 0.84x, 75% = 1.0x, 90% = 1.12x
        positionUSD *= confidenceScale;

        // Enforce max limits
        positionUSD = Math.min(
            positionUSD,
            PAPER_TRADING_CONFIG.MAX_POSITION_USD,
            availableUSD * PAPER_TRADING_CONFIG.MAX_POSITION_PERCENT
        );

        return Math.floor(positionUSD * 100) / 100; // Round to 2 decimals
    }

    /**
     * Update portfolio total value
     */
    private updatePortfolioValue(agent: AgentType): void {
        if (!this.portfolio) return;

        const agentPortfolio = this.portfolio[agent];

        // Total = USD balance + open positions value
        let openPositionsValue = 0;
        for (const trade of agentPortfolio.openTrades) {
            // Value at current price (would fetch in real impl, using entry price for now)
            openPositionsValue += trade.entryPrice * trade.amount;
        }

        agentPortfolio.totalValue = agentPortfolio.usdBalance + openPositionsValue;
    }

    /**
     * Update performance metrics for an agent
     */
    private updateMetrics(agent: AgentType): void {
        if (!this.portfolio) return;

        const agentPortfolio = this.portfolio[agent];
        const closedTrades = agentPortfolio.closedTrades;

        if (closedTrades.length === 0) {
            return; // No closed trades yet
        }

        const metrics: PerformanceMetrics = {
            totalTrades: closedTrades.length,
            winningTrades: closedTrades.filter((t) => (t.outcome?.pnl || 0) > 0).length,
            losingTrades: closedTrades.filter((t) => (t.outcome?.pnl || 0) < 0).length,
            winRate: 0,
            totalPnl: closedTrades.reduce((sum, t) => sum + (t.outcome?.pnl || 0), 0),
            totalPnlPercent: 0,
            avgProfit: 0,
            avgLoss: 0,
            avgWin: 0,
            largestWin: 0,
            largestLoss: 0,
            sharpeRatio: 0,
            maxDrawdown: 0,
            maxDrawdownPercent: 0,
            currentDrawdown: 0,
            avgHoldTimeHours: 0,
            avgPositionSize: 0,
            totalVolume: 0,
            vsHoldPnl: 0,
            vsHoldPercent: 0,
            lastCalculated: Date.now(),
        };

        // Calculate win rate
        metrics.winRate = (metrics.winningTrades / metrics.totalTrades) * 100;

        // Calculate total P&L percent
        metrics.totalPnlPercent =
            ((agentPortfolio.totalValue - PAPER_TRADING_CONFIG.STARTING_CAPITAL_USD) /
                PAPER_TRADING_CONFIG.STARTING_CAPITAL_USD) *
            100;

        // Calculate avg profit/loss
        const profits = closedTrades.filter((t) => (t.outcome?.pnl || 0) > 0).map((t) => t.outcome!.pnl);
        const losses = closedTrades.filter((t) => (t.outcome?.pnl || 0) < 0).map((t) => t.outcome!.pnl);

        if (profits.length > 0) {
            metrics.avgWin = profits.reduce((sum, p) => sum + p, 0) / profits.length;
            metrics.largestWin = Math.max(...profits);
        }

        if (losses.length > 0) {
            metrics.avgLoss = losses.reduce((sum, l) => sum + l, 0) / losses.length;
            metrics.largestLoss = Math.min(...losses);
        }

        metrics.avgProfit = metrics.totalPnl / metrics.totalTrades;

        // Calculate avg hold time
        metrics.avgHoldTimeHours =
            closedTrades.reduce((sum, t) => sum + (t.outcome?.holdTimeHours || 0), 0) /
            closedTrades.length;

        // Calculate avg position size
        metrics.avgPositionSize =
            closedTrades.reduce((sum, t) => sum + t.usdValue, 0) / closedTrades.length;

        // Calculate total volume
        metrics.totalVolume = closedTrades.reduce((sum, t) => sum + t.usdValue, 0);

        // TODO: Calculate Sharpe ratio, max drawdown (requires equity curve)

        agentPortfolio.metrics = metrics;
    }

    /**
     * Get portfolio state
     */
    getPortfolio(): PaperTradingPortfolio | null {
        return this.portfolio;
    }

    /**
     * Get strategy for agent
     */
    private getStrategy(agent: AgentType): FathomTradingStrategy {
        return agent === 'ARCHITECT' ? this.architectStrategy : this.hunterStrategy;
    }

    /**
     * Check rate limit
     */
    private checkRateLimit(agent: AgentType): boolean {
        const lastTrade = this.lastTradeTime.get(agent);
        if (!lastTrade) return true;

        const timeSinceLastTrade = Date.now() - lastTrade;
        return timeSinceLastTrade >= PAPER_TRADING_CONFIG.MIN_TIME_BETWEEN_TRADES_MS;
    }

    /**
     * Get daily trade count
     */
    private async getDailyTradeCount(agent: AgentType): Promise<number> {
        const today = new Date().toISOString().split('T')[0];
        const trades = await this.storage.loadTradesForDate(today);
        return trades.filter((t) => t.agent === agent).length;
    }

    /**
     * Broadcast event to WebSocket clients
     */
    private broadcast(event: any): void {
        if (this.broadcastCallback) {
            this.broadcastCallback(event);
        }
    }

    /**
     * Get current price (for external use)
     */
    async getCurrentPrice(): Promise<number> {
        return await this.priceService.getCurrentPrice();
    }
}
