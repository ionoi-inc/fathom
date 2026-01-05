"use client";

import { useState, useEffect } from 'react';

export interface PerformanceData {
    winRate: number;
    totalTrades: number;
    totalWinnings: number;
    totalLosses: number;
    netProfit: number;
    averageProfit: number;
    recentTrades: Array<{
        id: string;
        market: string;
        outcome: 'WIN' | 'LOSS';
        profit: number;
        timestamp: Date;
    }>;
}

export default function AgentPerformance() {
    const [performance, setPerformance] = useState<PerformanceData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // Fetch performance data (mock for now)
        const fetchPerformance = async () => {
            setLoading(true);
            try {
                // In production, this would fetch from the backend API
                const mockData: PerformanceData = {
                    winRate: 68.5,
                    totalTrades: 142,
                    totalWinnings: 45.2,
                    totalLosses: 18.7,
                    netProfit: 26.5,
                    averageProfit: 0.186,
                    recentTrades: [
                        {
                            id: '1',
                            market: 'Will BTC hit $100k by EOY?',
                            outcome: 'WIN',
                            profit: 2.5,
                            timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
                        },
                        {
                            id: '2',
                            market: 'Will ETH reach $5k?',
                            outcome: 'WIN',
                            profit: 1.8,
                            timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000),
                        },
                        {
                            id: '3',
                            market: 'Will SOL break $200?',
                            outcome: 'LOSS',
                            profit: -0.9,
                            timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000),
                        },
                    ],
                };
                setPerformance(mockData);
            } catch (error) {
                console.error('Error fetching performance:', error);
            } finally {
                setLoading(false);
            }
        };

        fetchPerformance();
    }, []);

    if (loading) {
        return (
            <div className="bg-black/40 backdrop-blur-sm border border-cyan-500/20 rounded-lg p-6">
                <div className="text-cyan-400">Loading performance data...</div>
            </div>
        );
    }

    if (!performance) {
        return (
            <div className="bg-black/40 backdrop-blur-sm border border-cyan-500/20 rounded-lg p-6">
                <div className="text-gray-400">No performance data available</div>
            </div>
        );
    }

    return (
        <div className="bg-black/40 backdrop-blur-sm border border-cyan-500/20 rounded-lg p-6">
            <h2 className="text-2xl font-bold text-cyan-400 mb-6">Agent Performance</h2>

            {/* Key Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-black/40 border border-cyan-500/20 rounded-lg p-4">
                    <div className="text-gray-400 text-sm mb-1">Win Rate</div>
                    <div className="text-2xl font-bold text-cyan-400">{performance.winRate.toFixed(1)}%</div>
                </div>
                <div className="bg-black/40 border border-cyan-500/20 rounded-lg p-4">
                    <div className="text-gray-400 text-sm mb-1">Total Trades</div>
                    <div className="text-2xl font-bold text-cyan-400">{performance.totalTrades}</div>
                </div>
                <div className="bg-black/40 border border-cyan-500/20 rounded-lg p-4">
                    <div className="text-gray-400 text-sm mb-1">Net Profit</div>
                    <div className={`text-2xl font-bold ${performance.netProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {performance.netProfit >= 0 ? '+' : ''}{performance.netProfit.toFixed(2)} SOL
                    </div>
                </div>
                <div className="bg-black/40 border border-cyan-500/20 rounded-lg p-4">
                    <div className="text-gray-400 text-sm mb-1">Avg Profit</div>
                    <div className={`text-2xl font-bold ${performance.averageProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {performance.averageProfit >= 0 ? '+' : ''}{performance.averageProfit.toFixed(3)} SOL
                    </div>
                </div>
            </div>

            {/* Profit Breakdown */}
            <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
                    <div className="text-green-400 text-sm mb-1">Total Winnings</div>
                    <div className="text-xl font-bold text-green-400">+{performance.totalWinnings.toFixed(2)} SOL</div>
                </div>
                <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                    <div className="text-red-400 text-sm mb-1">Total Losses</div>
                    <div className="text-xl font-bold text-red-400">-{performance.totalLosses.toFixed(2)} SOL</div>
                </div>
            </div>

            {/* Recent Trades */}
            <div>
                <h3 className="text-lg font-bold text-cyan-400 mb-4">Recent Trades</h3>
                <div className="space-y-2">
                    {performance.recentTrades.map((trade) => (
                        <div
                            key={trade.id}
                            className="bg-black/40 border border-cyan-500/20 rounded-lg p-3 flex justify-between items-center"
                        >
                            <div className="flex-1">
                                <div className="text-cyan-400 font-medium">{trade.market}</div>
                                <div className="text-gray-500 text-sm">
                                    {trade.timestamp.toLocaleString()}
                                </div>
                            </div>
                            <div className={`text-lg font-bold ${trade.outcome === 'WIN' ? 'text-green-400' : 'text-red-400'}`}>
                                {trade.outcome === 'WIN' ? '+' : ''}{trade.profit.toFixed(2)} SOL
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

