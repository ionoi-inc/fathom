import { EventEmitter } from 'events';
import { AgentSignalService, TradingSignal } from './AgentSignalService';
import { CopyTrader } from './CopyTrader';
import { CuratorService } from './CuratorService';

export interface CopyTrade {
    id: string;
    wallet: string;
    signalId: string;
    timestamp: Date;
    amount: number;
    tokenIn: string;
    tokenOut: string;
    status: 'PENDING' | 'EXECUTING' | 'COMPLETED' | 'FAILED';
    transactionSignature?: string;
    result?: {
        profit: number;
        isWin: boolean;
    };
}

export interface NetworkStats {
    totalTrades: number;
    activeTraders: number;
    totalVolume: number;
    averageProfit: number;
    winRate: number;
    topTraders: Array<{ wallet: string; trades: number; profit: number }>;
}

import { SolanaWalletManager } from './SolanaWalletManager';

export class CopyTradingNetwork extends EventEmitter {
    private signalService: AgentSignalService;
    private copyTrader: CopyTrader;
    private curatorService?: CuratorService;
    private trades: Map<string, CopyTrade> = new Map();
    private traderStats: Map<string, { trades: number; totalProfit: number; wins: number }> = new Map();
    private readonly MAX_TRADE_HISTORY = 5000;

    constructor(signalService: AgentSignalService, rpcUrl: string, curatorService?: CuratorService) {
        super();
        this.signalService = signalService;
        this.curatorService = curatorService;
        const walletManager = new SolanaWalletManager(rpcUrl);
        this.copyTrader = new CopyTrader(walletManager);

        // Listen for new signals
        this.signalService.on('signal', (signal: TradingSignal) => {
            this.handleNewSignal(signal);
        });
    }

    /**
     * Handle new signal from agent
     */
    private async handleNewSignal(signal: TradingSignal): Promise<void> {
        // Get all active subscribers
        const activeSubscribers = Array.from(this.signalService['subscriptions'].entries())
            .filter(([_, sub]) => sub.enabled);

        console.log(`[CopyTradingNetwork] New signal received: ${signal.id} - ${activeSubscribers.length} active subscribers`);

        // Notify subscribers (they can choose to execute)
        this.emit('newSignal', signal, activeSubscribers.length);
    }

    /**
     * Execute a copy trade
     */
    async executeCopyTrade(
        wallet: string,
        signal: TradingSignal,
        amount: number
    ): Promise<CopyTrade> {
        const tradeId = `copy-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

        const copyTrade: CopyTrade = {
            id: tradeId,
            wallet,
            signalId: signal.id,
            timestamp: new Date(),
            amount,
            tokenIn: signal.tokenIn || 'SOL',
            tokenOut: signal.tokenOut || 'SOL',
            status: 'PENDING',
        };

        this.trades.set(tradeId, copyTrade);
        this.emit('tradeStarted', copyTrade);

        try {
            copyTrade.status = 'EXECUTING';

            // --- TRADING LOGIC PAUSED FOR SOLANA MIGRATION ---
            // The CopyTrader service was simplified.
            // We will mock a successful trade here for the network simulation.

            /*
            // Get quote from Jupiter
            const quote = await this.copyTrader.buildSwapTransaction(
                { inputMint: copyTrade.tokenIn, outputMint: copyTrade.tokenOut, amount: amount }, // Mock Quote
                wallet
            );

            if (!quote) {
                throw new Error('Failed to get quote');
            }
            */

            // Build swap transaction
            /*
            const swapTx = await this.copyTrader.buildSwapTransaction(
                quote,
                wallet
            );

            if (!swapTx) {
                throw new Error('Failed to build swap transaction');
            }
            */

            // Build swap transaction
            /*
            const swapTx = await this.copyTrader.buildSwapTransaction(
                quote,
                wallet
            );

            if (!swapTx) {
                throw new Error('Failed to build swap transaction');
            }
            */

            // Simulate delay
            await new Promise(resolve => setTimeout(resolve, 1000));

            // In production, the frontend would sign and send this transaction
            // For now, we just track it
            copyTrade.status = 'COMPLETED';
            copyTrade.transactionSignature = `mock-${tradeId}`;

            // Update trader stats
            this.updateTraderStats(wallet, 0, false); // Mock result

            this.emit('tradeCompleted', copyTrade);
            console.log(`[CopyTradingNetwork] Copy trade executed: ${tradeId} by ${wallet}`);

        } catch (error: any) {
            copyTrade.status = 'FAILED';
            console.error(`[CopyTradingNetwork] Copy trade failed: ${error.message}`);
            this.emit('tradeFailed', copyTrade, error);
        }

        // Maintain history limit
        if (this.trades.size > this.MAX_TRADE_HISTORY) {
            const oldestId = Array.from(this.trades.keys())[0];
            this.trades.delete(oldestId);
        }

        return copyTrade;
    }

    /**
     * Record trade result (called after trade completes on-chain)
     */
    async recordTradeResult(
        tradeId: string,
        profit: number,
        isWin: boolean
    ): Promise<void> {
        const trade = this.trades.get(tradeId);
        if (!trade) {
            console.warn(`[CopyTradingNetwork] Trade not found: ${tradeId}`);
            return;
        }

        trade.result = { profit, isWin };
        this.updateTraderStats(trade.wallet, profit, isWin);

        // Update curator stats if signal has curator
        const signal = this.signalService.getSignal(trade.signalId);
        if (signal?.curatorWallet && this.curatorService) {
            await this.curatorService.updateCuratorStats(
                signal.curatorWallet,
                profit,
                isWin
            );
        }

        this.emit('tradeResult', trade);
    }

    /**
     * Update trader statistics
     */
    private updateTraderStats(wallet: string, profit: number, isWin: boolean): void {
        if (!this.traderStats.has(wallet)) {
            this.traderStats.set(wallet, { trades: 0, totalProfit: 0, wins: 0 });
        }

        const stats = this.traderStats.get(wallet)!;
        stats.trades++;
        stats.totalProfit += profit;
        if (isWin) stats.wins++;
    }

    /**
     * Get trader statistics
     */
    getTraderStats(wallet: string): {
        trades: number;
        totalProfit: number;
        wins: number;
        winRate: number;
    } | null {
        const stats = this.traderStats.get(wallet);
        if (!stats) return null;

        return {
            ...stats,
            winRate: stats.trades > 0 ? (stats.wins / stats.trades) * 100 : 0,
        };
    }

    /**
     * Get network statistics
     */
    getNetworkStats(): NetworkStats {
        const trades = Array.from(this.trades.values());
        const completedTrades = trades.filter(t => t.status === 'COMPLETED' && t.result);

        const totalVolume = completedTrades.reduce((sum, t) => sum + t.amount, 0);
        const totalProfit = completedTrades.reduce((sum, t) => sum + (t.result?.profit || 0), 0);
        const wins = completedTrades.filter(t => t.result?.isWin).length;

        // Get top traders
        const traderMap = new Map<string, { trades: number; profit: number }>();
        completedTrades.forEach(trade => {
            if (!trade.result) return;

            const existing = traderMap.get(trade.wallet) || { trades: 0, profit: 0 };
            existing.trades++;
            existing.profit += trade.result.profit;
            traderMap.set(trade.wallet, existing);
        });

        const topTraders = Array.from(traderMap.entries())
            .map(([wallet, stats]) => ({ wallet, ...stats }))
            .sort((a, b) => b.profit - a.profit)
            .slice(0, 10);

        return {
            totalTrades: trades.length,
            activeTraders: new Set(trades.map(t => t.wallet)).size,
            totalVolume,
            averageProfit: completedTrades.length > 0 ? totalProfit / completedTrades.length : 0,
            winRate: completedTrades.length > 0 ? (wins / completedTrades.length) * 100 : 0,
            topTraders,
        };
    }

    /**
     * Get trades for a specific wallet
     */
    getTraderTrades(wallet: string, limit: number = 50): CopyTrade[] {
        return Array.from(this.trades.values())
            .filter(t => t.wallet === wallet)
            .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
            .slice(0, limit);
    }

    /**
     * Get recent trades
     */
    getRecentTrades(limit: number = 20): CopyTrade[] {
        return Array.from(this.trades.values())
            .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
            .slice(0, limit);
    }
}

