"use client";

import { useState, useEffect } from "react";

interface BabylonMarket {
    id: string;
    question: string;
    description: string;
    category: string;
    endTime: string;
    currentPrice: number;
    volume: number;
    status: 'OPEN' | 'CLOSED' | 'RESOLVED';
}

interface BabylonPrediction {
    id: string;
    marketId: string;
    marketQuestion: string;
    outcome: 'YES' | 'NO';
    confidence: number;
    amount: number;
    result?: 'WIN' | 'LOSS' | 'PENDING';
    timestamp: string;
}

interface BabylonPerformance {
    totalPredictions: number;
    correctPredictions: number;
    winRate: number;
    totalWinnings: number;
    netProfit: number;
    rank: number;
}

export default function BabylonActivity() {
    const [markets, setMarkets] = useState<BabylonMarket[]>([]);
    const [predictions, setPredictions] = useState<BabylonPrediction[]>([]);
    const [performance, setPerformance] = useState<BabylonPerformance | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeView, setActiveView] = useState<'markets' | 'predictions' | 'leaderboard'>('markets');

    useEffect(() => {
        fetchBabylonData();
    }, []);

    const fetchBabylonData = async () => {
        try {
            const marketsRes = await fetch('/api/babylon/markets');
            const predictionsRes = await fetch('/api/babylon/predictions');
            const performanceRes = await fetch('/api/babylon/performance');

            if (marketsRes.ok) {
                const marketsData = await marketsRes.json();
                setMarkets(Array.isArray(marketsData) ? marketsData : []);
            }

            if (predictionsRes.ok) {
                const predictionsData = await predictionsRes.json();
                setPredictions(Array.isArray(predictionsData) ? predictionsData : []);
            }

            if (performanceRes.ok) {
                const performanceData = await performanceRes.json();
                setPerformance(performanceData);
            }
        } catch (error) {
            console.error('[Babylon] Failed to fetch data:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full">
                <div className="text-center">
                    <div className="w-12 h-12 mx-auto rounded-full bg-purple-500/20 animate-pulse mb-4" />
                    <p className="text-xs font-mono text-gray-400">LOADING BABYLON DATA...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full">
            {/* Tab Navigation */}
            <div className="flex border-b border-white/10 shrink-0">
                <button
                    onClick={() => setActiveView('markets')}
                    className={`flex-1 py-2 text-xs font-mono font-bold transition-all ${activeView === 'markets'
                        ? 'text-purple-400 border-b-2 border-purple-400'
                        : 'text-gray-500 hover:text-gray-300'
                        }`}
                >
                    MARKETS
                </button>
                <button
                    onClick={() => setActiveView('predictions')}
                    className={`flex-1 py-2 text-xs font-mono font-bold transition-all ${activeView === 'predictions'
                        ? 'text-purple-400 border-b-2 border-purple-400'
                        : 'text-gray-500 hover:text-gray-300'
                        }`}
                >
                    PREDICTIONS
                </button>
                <button
                    onClick={() => setActiveView('leaderboard')}
                    className={`flex-1 py-2 text-xs font-mono font-bold transition-all ${activeView === 'leaderboard'
                        ? 'text-purple-400 border-b-2 border-purple-400'
                        : 'text-gray-500 hover:text-gray-300'
                        }`}
                >
                    LEADERBOARD
                </button>
            </div>

            {/* Content */}
            <div className="flex-grow overflow-y-auto p-4 space-y-3 custom-scrollbar">
                {activeView === 'markets' && (
                    <div className="space-y-3">
                        {markets.length > 0 ? (
                            markets.map(market => (
                                <div key={market.id} className="bg-white/5 border border-white/10 rounded-lg p-4">
                                    <div className="flex items-start justify-between mb-2">
                                        <h4 className="text-sm font-bold text-white">{market.question}</h4>
                                        <span className={`text-xs font-mono px-2 py-1 rounded ${market.status === 'OPEN' ? 'bg-green-500/20 text-green-400' : 'bg-gray-500/20 text-gray-400'}`}>
                                            {market.status}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-400 mb-3">{market.description}</p>
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-mono text-purple-400">PRICE: {(market.currentPrice * 100).toFixed(1)}%</span>
                                        <span className="font-mono text-gray-500">VOL: {market.volume.toLocaleString()}</span>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="text-center py-12 border border-dashed border-white/10 rounded-lg">
                                <p className="text-xs font-mono text-gray-500 mb-2">NO MARKETS AVAILABLE</p>
                                <p className="text-xs text-gray-600">Babylon integration coming soon...</p>
                            </div>
                        )}
                    </div>
                )}

                {activeView === 'predictions' && (
                    <div className="space-y-3">
                        {predictions.length > 0 ? (
                            predictions.map(pred => (
                                <div key={pred.id} className="bg-white/5 border border-white/10 rounded-lg p-4">
                                    <div className="flex items-start justify-between mb-2">
                                        <h4 className="text-sm font-bold text-white">{pred.marketQuestion}</h4>
                                        <span className={`text-xs font-mono px-2 py-1 rounded ${pred.result === 'WIN' ? 'bg-green-500/20 text-green-400' : pred.result === 'LOSS' ? 'bg-red-500/20 text-red-400' : 'bg-gray-500/20 text-gray-400'}`}>
                                            {pred.result || 'PENDING'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between text-xs mb-2">
                                        <span className={`font-mono font-bold ${pred.outcome === 'YES' ? 'text-green-400' : 'text-red-400'}`}>
                                            {pred.outcome}
                                        </span>
                                        <span className="font-mono text-purple-400">CONF: {pred.confidence}%</span>
                                    </div>
                                    <div className="text-xs font-mono text-gray-500">
                                        STAKE: {pred.amount.toLocaleString()} | {new Date(pred.timestamp).toLocaleString()}
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="text-center py-12 border border-dashed border-white/10 rounded-lg">
                                <p className="text-xs font-mono text-gray-500 mb-2">NO PREDICTIONS YET</p>
                                <p className="text-xs text-gray-600">Agent predictions will appear here...</p>
                            </div>
                        )}
                    </div>
                )}

                {activeView === 'leaderboard' && (
                    <div className="space-y-3">
                        {performance ? (
                            <div className="bg-white/5 border border-white/10 rounded-lg p-6">
                                <h3 className="text-lg font-bold text-white mb-4">AGENT PERFORMANCE</h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <p className="text-xs font-mono text-gray-500 mb-1">WIN RATE</p>
                                        <p className="text-xl font-bold text-purple-400">{performance.winRate.toFixed(1)}%</p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-mono text-gray-500 mb-1">TOTAL PREDICTIONS</p>
                                        <p className="text-xl font-bold text-white">{performance.totalPredictions}</p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-mono text-gray-500 mb-1">NET PROFIT</p>
                                        <p className={`text-xl font-bold ${performance.netProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                            {performance.netProfit >= 0 ? '+' : ''}{performance.netProfit.toLocaleString()}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-xs font-mono text-gray-500 mb-1">RANK</p>
                                        <p className="text-xl font-bold text-white">#{performance.rank}</p>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="text-center py-12 border border-dashed border-white/10 rounded-lg">
                                <p className="text-xs font-mono text-gray-500 mb-2">NO PERFORMANCE DATA</p>
                                <p className="text-xs text-gray-600">Agent performance will appear here...</p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

