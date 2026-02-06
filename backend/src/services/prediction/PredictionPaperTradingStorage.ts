import fs from 'fs/promises';
import path from 'path';
import {
    PaperPredictionBet,
    PredictionPortfolio,
    AgentPredictionPortfolio,
    PredictionMetrics,
} from '../../types/predictionMarket';

/**
 * Storage service for prediction market paper trading
 *
 * Manages portfolio state and bet history persistence
 * Similar to PaperTradingStorage but for prediction markets
 */
export class PredictionPaperTradingStorage {
    private dataDir: string;
    private portfolioFile: string;
    private betsDir: string;

    constructor(dataDir?: string) {
        this.dataDir = dataDir || path.join(process.cwd(), 'data', 'prediction-trading');
        this.portfolioFile = path.join(this.dataDir, 'portfolio.json');
        this.betsDir = path.join(this.dataDir, 'bets');
    }

    /**
     * Initialize storage (create directories if needed)
     */
    async initialize(): Promise<void> {
        try {
            await fs.mkdir(this.dataDir, { recursive: true });
            await fs.mkdir(this.betsDir, { recursive: true });
            console.log('[PredictionPaperTradingStorage] Initialized');
        } catch (error: any) {
            console.error('[PredictionPaperTradingStorage] Init error:', error.message);
            throw error;
        }
    }

    // ========================================
    // PORTFOLIO MANAGEMENT
    // ========================================

    /**
     * Load portfolio from disk, or create new if doesn't exist
     */
    async loadPortfolio(): Promise<PredictionPortfolio> {
        try {
            const data = await fs.readFile(this.portfolioFile, 'utf-8');
            const portfolio = JSON.parse(data) as PredictionPortfolio;

            console.log('[PredictionPaperTradingStorage] Portfolio loaded');
            return portfolio;
        } catch (error: any) {
            if (error.code === 'ENOENT') {
                console.log('[PredictionPaperTradingStorage] No portfolio found, creating new');
                return this.createNewPortfolio();
            }
            throw error;
        }
    }

    /**
     * Save portfolio to disk
     */
    async savePortfolio(portfolio: PredictionPortfolio): Promise<void> {
        try {
            const data = JSON.stringify(portfolio, null, 2);
            await fs.writeFile(this.portfolioFile, data, 'utf-8');
        } catch (error: any) {
            console.error('[PredictionPaperTradingStorage] Error saving portfolio:', error.message);
            throw error;
        }
    }

    /**
     * Create a new portfolio with starting balances
     */
    private createNewPortfolio(): PredictionPortfolio {
        const startingCapital = Number(process.env.PREDICTION_STARTING_CAPITAL_USD) || 1000;

        const emptyMetrics: PredictionMetrics = {
            totalBets: 0,
            openBets: 0,
            settledBets: 0,
            winningBets: 0,
            losingBets: 0,
            winRate: 0,
            totalPnl: 0,
            totalPnlPercent: 0,
            avgPnl: 0,
            avgWin: 0,
            avgLoss: 0,
            largestWin: 0,
            largestLoss: 0,
            avgRoi: 0,
            avgHoldTimeHours: 0,
            avgEdge: 0,
            roiPercent: 0,
            lastCalculated: Date.now(),
        };

        const portfolio: PredictionPortfolio = {
            FATHOM: {
                agent: 'FATHOM',
                usdBalance: startingCapital,
                openBets: [],
                closedBets: [],
                settledBets: [],
                totalValue: startingCapital,
                totalPnl: 0,
                totalVolume: 0,
                metrics: { ...emptyMetrics },
                lastUpdated: Date.now(),
            },
            ABYSS: {
                agent: 'ABYSS',
                usdBalance: startingCapital,
                openBets: [],
                closedBets: [],
                settledBets: [],
                totalValue: startingCapital,
                totalPnl: 0,
                totalVolume: 0,
                metrics: { ...emptyMetrics },
                lastUpdated: Date.now(),
            },
        };

        console.log(`[PredictionPaperTradingStorage] Created new portfolio with $${startingCapital} per agent`);
        return portfolio;
    }

    /**
     * Reset portfolio to starting state
     */
    async resetPortfolio(): Promise<PredictionPortfolio> {
        const portfolio = this.createNewPortfolio();
        await this.savePortfolio(portfolio);
        console.log('[PredictionPaperTradingStorage] Portfolio reset');
        return portfolio;
    }

    // ========================================
    // BET TRACKING
    // ========================================

    /**
     * Save a bet to daily log file
     */
    async saveBet(bet: PaperPredictionBet): Promise<void> {
        try {
            const date = new Date(bet.timestamp).toISOString().split('T')[0];
            const filePath = path.join(this.betsDir, `${date}.json`);

            let bets: PaperPredictionBet[] = [];

            try {
                const data = await fs.readFile(filePath, 'utf-8');
                bets = JSON.parse(data);
            } catch {
                // File doesn't exist, start with empty array
            }

            // Update existing bet or add new
            const index = bets.findIndex(b => b.id === bet.id);
            if (index >= 0) {
                bets[index] = bet;
            } else {
                bets.push(bet);
            }

            await fs.writeFile(filePath, JSON.stringify(bets, null, 2), 'utf-8');
        } catch (error: any) {
            console.error('[PredictionPaperTradingStorage] Error saving bet:', error.message);
            throw error;
        }
    }

    /**
     * Load bets for a specific date
     */
    async loadBetsForDate(date: string): Promise<PaperPredictionBet[]> {
        try {
            const filePath = path.join(this.betsDir, `${date}.json`);
            const data = await fs.readFile(filePath, 'utf-8');
            return JSON.parse(data);
        } catch (error: any) {
            if (error.code === 'ENOENT') {
                return []; // No bets for this date
            }
            throw error;
        }
    }

    /**
     * Load all bets for an agent
     */
    async loadAllBets(agent: 'FATHOM' | 'ABYSS'): Promise<PaperPredictionBet[]> {
        try {
            const files = await fs.readdir(this.betsDir);
            const allBets: PaperPredictionBet[] = [];

            for (const file of files) {
                if (!file.endsWith('.json')) continue;

                const filePath = path.join(this.betsDir, file);
                const data = await fs.readFile(filePath, 'utf-8');
                const bets = JSON.parse(data) as PaperPredictionBet[];

                allBets.push(...bets.filter(b => b.agent === agent));
            }

            return allBets.sort((a, b) => b.timestamp - a.timestamp); // Newest first
        } catch (error: any) {
            console.error('[PredictionPaperTradingStorage] Error loading all bets:', error.message);
            return [];
        }
    }

    /**
     * Get bet by ID
     */
    async getBet(betId: string): Promise<PaperPredictionBet | null> {
        try {
            const files = await fs.readdir(this.betsDir);

            for (const file of files) {
                if (!file.endsWith('.json')) continue;

                const filePath = path.join(this.betsDir, file);
                const data = await fs.readFile(filePath, 'utf-8');
                const bets = JSON.parse(data) as PaperPredictionBet[];

                const bet = bets.find(b => b.id === betId);
                if (bet) return bet;
            }

            return null;
        } catch (error: any) {
            console.error('[PredictionPaperTradingStorage] Error getting bet:', error.message);
            return null;
        }
    }

    // ========================================
    // STATISTICS & REPORTING
    // ========================================

    /**
     * Get daily trade count for an agent
     */
    async getDailyBetCount(agent: 'FATHOM' | 'ABYSS', date?: string): Promise<number> {
        const targetDate = date || new Date().toISOString().split('T')[0];
        const bets = await this.loadBetsForDate(targetDate);
        return bets.filter(b => b.agent === agent).length;
    }

    /**
     * Get performance summary for an agent
     */
    async getPerformanceSummary(agent: 'FATHOM' | 'ABYSS'): Promise<{
        totalBets: number;
        openBets: number;
        settledBets: number;
        winRate: number;
        totalPnl: number;
        avgRoi: number;
    }> {
        const portfolio = await this.loadPortfolio();
        const agentPortfolio = portfolio[agent];

        return {
            totalBets: agentPortfolio.metrics.totalBets,
            openBets: agentPortfolio.metrics.openBets,
            settledBets: agentPortfolio.metrics.settledBets,
            winRate: agentPortfolio.metrics.winRate,
            totalPnl: agentPortfolio.metrics.totalPnl,
            avgRoi: agentPortfolio.metrics.avgRoi,
        };
    }

    /**
     * Export all data for analysis
     */
    async exportAllData(): Promise<{
        portfolio: PredictionPortfolio;
        allBets: {
            FATHOM: PaperPredictionBet[];
            ABYSS: PaperPredictionBet[];
        };
    }> {
        const portfolio = await this.loadPortfolio();
        const fathomBets = await this.loadAllBets('FATHOM');
        const abyssBets = await this.loadAllBets('ABYSS');

        return {
            portfolio,
            allBets: {
                FATHOM: fathomBets,
                ABYSS: abyssBets,
            },
        };
    }

    // ========================================
    // UTILITY
    // ========================================

    /**
     * Get storage directory path
     */
    getDataDirectory(): string {
        return this.dataDir;
    }

    /**
     * Check if storage is initialized
     */
    async isInitialized(): Promise<boolean> {
        try {
            await fs.access(this.dataDir);
            return true;
        } catch {
            return false;
        }
    }
}

// Singleton instance
let instance: PredictionPaperTradingStorage | null = null;

export function getPredictionPaperTradingStorage(): PredictionPaperTradingStorage {
    if (!instance) {
        instance = new PredictionPaperTradingStorage();
    }
    return instance;
}
