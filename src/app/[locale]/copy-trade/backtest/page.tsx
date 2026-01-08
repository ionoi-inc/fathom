"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import AgentTabs from "@/components/agents/AgentTabs";
import { TradingChart } from "@/components/chart/TradingChart";
import { useState } from "react";

export default function BacktestPage() {
    const [tokenAddress, setTokenAddress] = useState<string>('');
    const [walletAddress, setWalletAddress] = useState<string>('');
    const [timeframe, setTimeframe] = useState<string>('1h');
    const [lookbackDays, setLookbackDays] = useState<number>(30);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [chartData, setChartData] = useState<any[]>([]);
    const [backtestResults, setBacktestResults] = useState<any>(null);
    const [walletData, setWalletData] = useState<any>(null);
    const [error, setError] = useState<string>('');

    const timeframes = [
        { value: '5m', label: '5 Minutes' },
        { value: '15m', label: '15 Minutes' },
        { value: '1h', label: '1 Hour' },
        { value: '4h', label: '4 Hours' },
        { value: '1d', label: '1 Day' },
    ];

    const runBacktest = async () => {
        if (!tokenAddress.trim()) {
            setError('Please enter a token address');
            return;
        }

        setIsLoading(true);
        setError('');
        setBacktestResults(null);

        try {
            const response = await fetch('/api/solana/backtest', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    tokenAddress: tokenAddress.trim(),
                    walletAddress: walletAddress.trim() || null,
                    timeframe,
                    lookbackDays,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to fetch backtest data');
            }

            setChartData(data.chartData || []);
            setBacktestResults(data.backtestResults || null);
            setWalletData(data.walletData || null);
        } catch (err: any) {
            setError(err.message || 'An error occurred');
            console.error('Backtest error:', err);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <main className="min-h-screen bg-void-black text-white selection:bg-electric-blue selection:text-black font-sans overflow-x-hidden relative">
            <div className="fixed inset-0 z-0 pointer-events-none">
                <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
                <div className="absolute top-0 right-0 w-[50%] h-[50%] bg-purple-900/10 rounded-full blur-[150px]" />
            </div>

            <FloatingHeader />

            <div className="relative z-10 pt-24 px-6 w-full max-w-[1800px] mx-auto flex flex-col gap-8 pb-12">
                <AgentTabs />

                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-end gap-4 border-b border-white/10 pb-6">
                    <div>
                        <h1 className="text-4xl md:text-5xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-electric-blue to-white mb-2">
                            SOLANA BACKTEST
                        </h1>
                        <p className="text-gray-400 font-mono text-sm">
                            HELIUS + SUPABASE // INTELLIGENT CACHING
                        </p>
                    </div>
                </div>

                {/* Input Controls */}
                <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                        {/* Token Address */}
                        <div className="lg:col-span-2">
                            <label className="block text-xs font-mono text-gray-400 mb-2">
                                TOKEN ADDRESS
                            </label>
                            <input
                                type="text"
                                value={tokenAddress}
                                onChange={(e) => setTokenAddress(e.target.value)}
                                placeholder="e.g. So11111111111111111111111111111111111111112"
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-sm font-mono focus:outline-none focus:border-electric-blue/50 transition-colors"
                            />
                        </div>

                        {/* Wallet Address (Optional) */}
                        <div className="lg:col-span-2">
                            <label className="block text-xs font-mono text-gray-400 mb-2">
                                WALLET ADDRESS (OPTIONAL)
                            </label>
                            <input
                                type="text"
                                value={walletAddress}
                                onChange={(e) => setWalletAddress(e.target.value)}
                                placeholder="Track specific wallet trades"
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-sm font-mono focus:outline-none focus:border-electric-blue/50 transition-colors"
                            />
                        </div>

                        {/* Timeframe */}
                        <div>
                            <label className="block text-xs font-mono text-gray-400 mb-2">
                                TIMEFRAME
                            </label>
                            <select
                                value={timeframe}
                                onChange={(e) => setTimeframe(e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-sm font-mono focus:outline-none focus:border-electric-blue/50 transition-colors cursor-pointer"
                            >
                                {timeframes.map(tf => (
                                    <option key={tf.value} value={tf.value} className="bg-[#0A0A0A]">
                                        {tf.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Lookback Period */}
                        <div>
                            <label className="block text-xs font-mono text-gray-400 mb-2">
                                LOOKBACK DAYS
                            </label>
                            <input
                                type="number"
                                value={lookbackDays}
                                onChange={(e) => setLookbackDays(parseInt(e.target.value) || 30)}
                                min="1"
                                max="365"
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-2.5 text-sm font-mono focus:outline-none focus:border-electric-blue/50 transition-colors"
                            />
                        </div>

                        {/* Run Button */}
                        <div className="lg:col-span-2 flex items-end">
                            <button
                                onClick={runBacktest}
                                disabled={isLoading}
                                className="w-full bg-electric-blue hover:bg-electric-blue/80 disabled:bg-gray-600 disabled:cursor-not-allowed text-black font-bold py-2.5 rounded-lg transition-all font-mono text-sm"
                            >
                                {isLoading ? 'RUNNING BACKTEST...' : 'RUN BACKTEST'}
                            </button>
                        </div>
                    </div>

                    {/* Error Message */}
                    {error && (
                        <div className="bg-red-500/10 border border-red-500/50 rounded-lg p-4 text-sm font-mono text-red-400">
                            ⚠️ {error}
                        </div>
                    )}
                </div>

                {/* Chart */}
                {chartData.length > 0 && (
                    <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                        <h2 className="text-xl font-bold mb-4 font-mono">PRICE CHART</h2>
                        <div style={{ height: '500px' }}>
                            <TradingChart data={chartData} />
                        </div>
                    </div>
                )}

                {/* Wallet Trading Data */}
                {walletData && walletAddress && (
                    <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                        <h2 className="text-xl font-bold mb-4 font-mono">WALLET TRADING DATA</h2>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
                            <div className="bg-white/5 p-4 rounded-lg">
                                <div className="text-xs text-gray-400 font-mono mb-1">TOTAL TRADES</div>
                                <div className="text-2xl font-bold">{walletData.totalTrades || 0}</div>
                            </div>
                            <div className="bg-white/5 p-4 rounded-lg">
                                <div className="text-xs text-gray-400 font-mono mb-1">HOLDINGS</div>
                                <div className="text-2xl font-bold">{walletData.holdings || '0'}</div>
                            </div>
                            <div className="bg-white/5 p-4 rounded-lg">
                                <div className="text-xs text-gray-400 font-mono mb-1">REALIZED P&L</div>
                                <div className={`text-2xl font-bold ${(walletData.realizedPnL || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                    ${(walletData.realizedPnL || 0).toFixed(2)}
                                </div>
                            </div>
                        </div>

                        {/* Recent Trades Table */}
                        {walletData.recentTrades && walletData.recentTrades.length > 0 && (
                            <div>
                                <h3 className="text-sm font-bold font-mono text-gray-400 mb-3">RECENT TRADES</h3>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm font-mono">
                                        <thead className="border-b border-white/10">
                                            <tr className="text-left text-xs text-gray-400">
                                                <th className="pb-2 pr-4">TYPE</th>
                                                <th className="pb-2 pr-4">AMOUNT</th>
                                                <th className="pb-2 pr-4">PRICE</th>
                                                <th className="pb-2 pr-4">P&L</th>
                                                <th className="pb-2">TIME</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {walletData.recentTrades.slice(0, 10).map((trade: any, idx: number) => (
                                                <tr key={idx} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                                                    <td className="py-3 pr-4">
                                                        <span className={`px-2 py-1 rounded text-xs font-bold ${
                                                            trade.type === 'buy'
                                                                ? 'bg-green-500/20 text-green-400'
                                                                : 'bg-red-500/20 text-red-400'
                                                        }`}>
                                                            {trade.type.toUpperCase()}
                                                        </span>
                                                    </td>
                                                    <td className="py-3 pr-4">{typeof trade.amount === 'string' ? trade.amount : trade.amount.toFixed(2)}</td>
                                                    <td className="py-3 pr-4">${typeof trade.price === 'string' ? trade.price : trade.price.toFixed(4)}</td>
                                                    <td className={`py-3 pr-4 font-bold ${
                                                        (trade.pnl || 0) >= 0 ? 'text-green-400' : 'text-red-400'
                                                    }`}>
                                                        {(trade.pnl || 0) >= 0 ? '+' : ''}{(trade.pnl || 0).toFixed(2)}
                                                    </td>
                                                    <td className="py-3 text-gray-400">
                                                        {new Date(trade.timestamp).toLocaleDateString()} {new Date(trade.timestamp).toLocaleTimeString()}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Backtest Results */}
                {backtestResults && (
                    <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                        <h2 className="text-xl font-bold mb-4 font-mono">STRATEGY BACKTEST RESULTS</h2>
                        <p className="text-xs text-gray-400 font-mono mb-4">Simple Moving Average (SMA 20) Strategy - Buy when price crosses above SMA, Sell when price crosses below</p>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-white/5 p-4 rounded-lg">
                                <div className="text-xs text-gray-400 font-mono mb-1">TOTAL TRADES</div>
                                <div className="text-2xl font-bold">{backtestResults.totalTrades || 0}</div>
                            </div>
                            <div className="bg-white/5 p-4 rounded-lg">
                                <div className="text-xs text-gray-400 font-mono mb-1">WIN RATE</div>
                                <div className="text-2xl font-bold text-green-400">
                                    {backtestResults.winRate ? `${backtestResults.winRate.toFixed(1)}%` : 'N/A'}
                                </div>
                            </div>
                            <div className="bg-white/5 p-4 rounded-lg">
                                <div className="text-xs text-gray-400 font-mono mb-1">PROFIT</div>
                                <div className={`text-2xl font-bold ${(backtestResults.profit || 0) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                    {backtestResults.profit ? `${backtestResults.profit.toFixed(2)}%` : 'N/A'}
                                </div>
                            </div>
                            <div className="bg-white/5 p-4 rounded-lg">
                                <div className="text-xs text-gray-400 font-mono mb-1">SHARPE RATIO</div>
                                <div className="text-2xl font-bold">
                                    {backtestResults.sharpeRatio ? backtestResults.sharpeRatio.toFixed(2) : 'N/A'}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Info */}
                {!chartData.length && !isLoading && (
                    <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                        <div className="text-center py-12">
                            <div className="text-6xl mb-4">📊</div>
                            <h2 className="text-2xl font-bold mb-2">Solana Backtesting</h2>
                            <p className="text-gray-400 font-mono text-sm mb-6">
                                Analyze token price history and wallet trading patterns
                            </p>
                            <div className="text-left max-w-2xl mx-auto space-y-4 text-sm text-gray-300">
                                <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                    <h3 className="font-bold text-electric-blue mb-2">🔄 Intelligent Caching</h3>
                                    <p className="text-xs text-gray-400">First search fetches full history, subsequent searches only fetch new data since last update</p>
                                </div>
                                <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                    <h3 className="font-bold text-electric-blue mb-2">⚡ Helius RPC</h3>
                                    <p className="text-xs text-gray-400">Enhanced Solana RPC with transaction parsing and wallet tracking</p>
                                </div>
                                <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                    <h3 className="font-bold text-electric-blue mb-2">💾 Supabase Storage</h3>
                                    <p className="text-xs text-gray-400">Persistent caching reduces API costs by ~97%</p>
                                </div>
                                <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                    <h3 className="font-bold text-electric-blue mb-2">📈 Historical Analysis</h3>
                                    <p className="text-xs text-gray-400">View price action and wallet trading patterns over custom timeframes</p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </main>
    );
}
