'use client';

import { useState, useEffect } from 'react';
import { useFarcasterMiniApp } from '@/components/FarcasterMiniAppProvider';

interface Position {
    id: string;
    tokenAddress: string;
    tokenSymbol: string;
    direction: 'BUY' | 'SELL';
    entryPrice: string;
    currentPrice: string;
    amount: string;
    pnl: string;
    pnlPercent: string;
    status: 'PENDING' | 'OPEN' | 'CLOSING' | 'CLOSED';
    openedAt: string;
    sellScheduledAt?: string;
}

interface TreasuryStats {
    balance: string;
    allocated: string;
    reserve: string;
    activePositions: number;
    totalPnL: string;
}

export function SwimPositionDashboard() {
    const { user } = useFarcasterMiniApp();
    const [positions, setPositions] = useState<Position[]>([]);
    const [stats, setStats] = useState<TreasuryStats | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        loadPositions();
        // Refresh every 10 seconds
        const interval = setInterval(loadPositions, 10000);
        return () => clearInterval(interval);
    }, [user]);

    const loadPositions = async () => {
        if (!user) return;

        try {
            const response = await fetch(`/api/swim-tracker/positions?fid=${user.fid}`);
            if (response.ok) {
                const data = await response.json();
                setPositions(data.positions || []);
                setStats(data.stats || null);
            }
        } catch (error) {
            console.error('Failed to load positions:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleClosePosition = async (positionId: string) => {
        if (!confirm('Close this position now?')) return;

        try {
            const response = await fetch('/api/swim-tracker/close-position', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ positionId, fid: user?.fid })
            });

            if (response.ok) {
                alert('✅ Position closing...');
                loadPositions();
            } else {
                throw new Error('Failed to close');
            }
        } catch (error) {
            console.error('Failed to close position:', error);
            alert('❌ Failed to close position');
        }
    };

    if (isLoading) {
        return (
            <div className="py-12 text-center">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-cyan-500 border-t-transparent"></div>
                <div className="mt-4 text-gray-400">Loading positions...</div>
            </div>
        );
    }

    return (
        <div className="space-y-6 py-4">
            {/* Treasury Stats */}
            {stats && (
                <div className="grid grid-cols-2 gap-3">
                    <div className="bg-gradient-to-br from-purple-500/20 to-purple-600/10 border border-purple-500/30 rounded-xl p-4">
                        <div className="text-xs text-purple-300 uppercase tracking-wide">Treasury Balance</div>
                        <div className="text-2xl font-bold text-white mt-1">{stats.balance} ETH</div>
                    </div>

                    <div className="bg-gradient-to-br from-cyan-500/20 to-cyan-600/10 border border-cyan-500/30 rounded-xl p-4">
                        <div className="text-xs text-cyan-300 uppercase tracking-wide">Total P&L</div>
                        <div className={`text-2xl font-bold mt-1 ${parseFloat(stats.totalPnL) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                            {parseFloat(stats.totalPnL) >= 0 ? '+' : ''}{stats.totalPnL} ETH
                        </div>
                    </div>

                    <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-3">
                        <div className="text-xs text-gray-400">Allocated</div>
                        <div className="text-lg font-semibold text-white">{stats.allocated} ETH</div>
                        <div className="text-xs text-gray-500 mt-1">{stats.activePositions}/10 positions</div>
                    </div>

                    <div className="bg-gray-800/50 border border-gray-700 rounded-lg p-3">
                        <div className="text-xs text-gray-400">Reserve</div>
                        <div className="text-lg font-semibold text-white">{stats.reserve} ETH</div>
                        <div className="text-xs text-green-500 mt-1">
                            {((parseFloat(stats.reserve) / parseFloat(stats.balance)) * 100).toFixed(0)}% ≥50%
                        </div>
                    </div>
                </div>
            )}

            {/* Active Positions */}
            <div className="space-y-3">
                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                    <span>Active Positions</span>
                    <span className="text-sm text-gray-400">({positions.length})</span>
                </h2>

                {positions.length === 0 ? (
                    <div className="text-center py-12 bg-gray-800/30 border border-gray-700 rounded-xl">
                        <div className="text-4xl mb-4">📭</div>
                        <div className="text-gray-400">No active positions</div>
                        <div className="text-sm text-gray-500 mt-2">
                            Waiting for @swim to make a trade...
                        </div>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {positions.map((position) => (
                            <div
                                key={position.id}
                                className="bg-gray-800/50 border border-gray-700 rounded-xl p-4 space-y-3"
                            >
                                {/* Header */}
                                <div className="flex items-start justify-between">
                                    <div>
                                        <div className="font-semibold text-white flex items-center gap-2">
                                            <span>{position.tokenSymbol || 'Unknown'}</span>
                                            <span className="text-xs px-2 py-1 bg-cyan-500/20 text-cyan-400 rounded-full">
                                                {position.status}
                                            </span>
                                        </div>
                                        <div className="text-xs text-gray-500 mt-1">
                                            {position.tokenAddress.slice(0, 6)}...{position.tokenAddress.slice(-4)}
                                        </div>
                                    </div>

                                    <div className={`text-right ${parseFloat(position.pnl) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                        <div className="font-bold">{parseFloat(position.pnl) >= 0 ? '+' : ''}{position.pnl} ETH</div>
                                        <div className="text-sm">{parseFloat(position.pnlPercent) >= 0 ? '+' : ''}{position.pnlPercent}%</div>
                                    </div>
                                </div>

                                {/* Stats Grid */}
                                <div className="grid grid-cols-3 gap-4 text-sm">
                                    <div>
                                        <div className="text-gray-500 text-xs">Entry</div>
                                        <div className="text-white font-mono">${position.entryPrice}</div>
                                    </div>
                                    <div>
                                        <div className="text-gray-500 text-xs">Current</div>
                                        <div className="text-white font-mono">${position.currentPrice}</div>
                                    </div>
                                    <div>
                                        <div className="text-gray-500 text-xs">Amount</div>
                                        <div className="text-white">{position.amount}</div>
                                    </div>
                                </div>

                                {/* Sell Schedule */}
                                {position.sellScheduledAt && (
                                    <div className="bg-purple-500/10 border border-purple-500/30 rounded-lg p-2 text-xs">
                                        <span className="text-purple-400">⏰ Sell scheduled:</span>
                                        <span className="text-white ml-2">{new Date(position.sellScheduledAt).toLocaleString()}</span>
                                    </div>
                                )}

                                {/* Actions */}
                                {position.status === 'OPEN' && (
                                    <button
                                        onClick={() => handleClosePosition(position.id)}
                                        className="w-full px-4 py-2 bg-red-600/20 hover:bg-red-600/30 border border-red-500/50 text-red-400 rounded-lg transition-colors text-sm font-semibold"
                                    >
                                        Close Position Now
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Withdraw Button */}
            {stats && parseFloat(stats.balance) > 0 && (
                <button
                    className="w-full px-6 py-4 bg-gray-700 hover:bg-gray-600 text-white font-semibold rounded-xl transition-colors"
                >
                    Withdraw Treasury Funds
                </button>
            )}
        </div>
    );
}
