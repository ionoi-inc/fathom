import fs from 'fs/promises';
import path from 'path';
import { PaperTradingPortfolio, PaperTrade, AgentType, DailyTradingSummary } from '../types/paperTrading';
import { DATA_PATHS, PAPER_TRADING_CONFIG } from './constants';

/**
 * Paper Trading Storage Service
 * Handles persistence of paper trading data to JSON files
 */
export class PaperTradingStorage {
    private portfolioPath: string;
    private tradesDir: string;

    constructor() {
        this.portfolioPath = DATA_PATHS.PORTFOLIO;
        this.tradesDir = DATA_PATHS.TRADES;
    }

    /**
     * Initialize storage directories
     */
    async initialize(): Promise<void> {
        try {
            // Create directories if they don't exist
            await fs.mkdir(path.dirname(this.portfolioPath), { recursive: true });
            await fs.mkdir(this.tradesDir, { recursive: true });

            console.log('[PaperTradingStorage] Initialized storage directories');
        } catch (error: any) {
            console.error('[PaperTradingStorage] Failed to initialize:', error.message);
            throw error;
        }
    }

    /**
     * Load portfolio from disk or create new
     */
    async loadPortfolio(): Promise<PaperTradingPortfolio> {
        try {
            const data = await fs.readFile(this.portfolioPath, 'utf-8');
            const portfolio = JSON.parse(data) as PaperTradingPortfolio;
            console.log('[PaperTradingStorage] Loaded portfolio from disk');
            return portfolio;
        } catch (error: any) {
            // File doesn't exist, create new portfolio
            console.log('[PaperTradingStorage] Creating new portfolio');
            return this.createNewPortfolio();
        }
    }

    /**
     * Save portfolio to disk
     */
    async savePortfolio(portfolio: PaperTradingPortfolio): Promise<void> {
        try {
            const data = JSON.stringify(portfolio, null, 2);
            await fs.writeFile(this.portfolioPath, data, 'utf-8');
            console.log('[PaperTradingStorage] Portfolio saved to disk');
        } catch (error: any) {
            console.error('[PaperTradingStorage] Failed to save portfolio:', error.message);
            throw error;
        }
    }

    /**
     * Save trade to daily log file
     */
    async saveTrade(trade: PaperTrade): Promise<void> {
        try {
            const date = new Date(trade.timestamp).toISOString().split('T')[0]; // YYYY-MM-DD
            const fileName = `${date}.json`;
            const filePath = path.join(this.tradesDir, fileName);

            let trades: PaperTrade[] = [];

            // Load existing trades for the day
            try {
                const data = await fs.readFile(filePath, 'utf-8');
                trades = JSON.parse(data);
            } catch {
                // File doesn't exist, start with empty array
            }

            // Add new trade
            trades.push(trade);

            // Save back to file
            const data = JSON.stringify(trades, null, 2);
            await fs.writeFile(filePath, data, 'utf-8');

            console.log(`[PaperTradingStorage] Trade saved to ${fileName}`);
        } catch (error: any) {
            console.error('[PaperTradingStorage] Failed to save trade:', error.message);
            throw error;
        }
    }

    /**
     * Load trades for a specific date
     */
    async loadTradesForDate(date: string): Promise<PaperTrade[]> {
        try {
            const fileName = `${date}.json`;
            const filePath = path.join(this.tradesDir, fileName);
            const data = await fs.readFile(filePath, 'utf-8');
            return JSON.parse(data);
        } catch {
            // File doesn't exist
            return [];
        }
    }

    /**
     * Load all trades within date range
     */
    async loadTradesInRange(startDate: string, endDate: string): Promise<PaperTrade[]> {
        try {
            const files = await fs.readdir(this.tradesDir);
            const allTrades: PaperTrade[] = [];

            for (const file of files) {
                if (!file.endsWith('.json')) continue;

                const fileDate = file.replace('.json', '');

                // Check if within range
                if (fileDate >= startDate && fileDate <= endDate) {
                    const trades = await this.loadTradesForDate(fileDate);
                    allTrades.push(...trades);
                }
            }

            // Sort by timestamp
            allTrades.sort((a, b) => a.timestamp - b.timestamp);

            return allTrades;
        } catch (error: any) {
            console.error('[PaperTradingStorage] Failed to load trades in range:', error.message);
            return [];
        }
    }

    /**
     * Get daily trading summary
     */
    async getDailySummary(date: string): Promise<DailyTradingSummary> {
        const trades = await this.loadTradesForDate(date);

        const architectTrades = trades.filter((t) => t.agent === 'ARCHITECT');
        const hunterTrades = trades.filter((t) => t.agent === 'HUNTER');

        const calculateStats = (agentTrades: PaperTrade[]) => {
            const closedTrades = agentTrades.filter((t) => t.outcome);
            const totalPnl = closedTrades.reduce((sum, t) => sum + (t.outcome?.pnl || 0), 0);
            const winningTrades = closedTrades.filter((t) => (t.outcome?.pnl || 0) > 0);
            const winRate = closedTrades.length > 0 ? (winningTrades.length / closedTrades.length) * 100 : 0;

            return {
                tradesExecuted: agentTrades.length,
                pnl: totalPnl,
                winRate,
            };
        };

        const architectStats = calculateStats(architectTrades);
        const hunterStats = calculateStats(hunterTrades);
        const totalPnl = architectStats.pnl + hunterStats.pnl;

        // Find best/worst trades
        const closedTrades = trades.filter((t) => t.outcome);
        const bestTrade = closedTrades.reduce((best, t) => {
            return (t.outcome?.pnl || 0) > (best?.outcome?.pnl || 0) ? t : best;
        }, closedTrades[0] || null);

        const worstTrade = closedTrades.reduce((worst, t) => {
            return (t.outcome?.pnl || 0) < (worst?.outcome?.pnl || 0) ? t : worst;
        }, closedTrades[0] || null);

        return {
            date,
            architect: architectStats,
            hunter: hunterStats,
            totalPnl,
            bestTrade,
            worstTrade,
        };
    }

    /**
     * Create a new empty portfolio
     */
    private createNewPortfolio(): PaperTradingPortfolio {
        const createAgentPortfolio = (agent: AgentType) => ({
            agent,
            fathomBalance: 0,
            usdBalance: PAPER_TRADING_CONFIG.STARTING_CAPITAL_USD,
            totalValue: PAPER_TRADING_CONFIG.STARTING_CAPITAL_USD,
            openTrades: [],
            closedTrades: [],
            metrics: {
                totalTrades: 0,
                winningTrades: 0,
                losingTrades: 0,
                winRate: 0,
                totalPnl: 0,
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
            },
            lastUpdated: Date.now(),
        });

        return {
            ARCHITECT: createAgentPortfolio('ARCHITECT'),
            HUNTER: createAgentPortfolio('HUNTER'),
            comparison: {
                architectOutperformance: 0,
                totalCombinedPnl: 0,
                totalCombinedValue: PAPER_TRADING_CONFIG.STARTING_CAPITAL_USD * 2,
            },
            lastUpdated: Date.now(),
        };
    }

    /**
     * Export all data as JSON
     */
    async exportAllData(): Promise<{
        portfolio: PaperTradingPortfolio;
        allTrades: PaperTrade[];
    }> {
        const portfolio = await this.loadPortfolio();

        // Get all trade files
        const files = await fs.readdir(this.tradesDir);
        const allTrades: PaperTrade[] = [];

        for (const file of files) {
            if (!file.endsWith('.json')) continue;
            const date = file.replace('.json', '');
            const trades = await this.loadTradesForDate(date);
            allTrades.push(...trades);
        }

        return { portfolio, allTrades };
    }
}
