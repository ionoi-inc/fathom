"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import AgentTabs from "@/components/agents/AgentTabs";
import { TradingChart } from "@/components/chart/TradingChart";
import { useState, useEffect } from "react";

interface BacktestResult {
    totalTrades: number;
    winRate: number;
    profit: number;
    maxDrawdown: number;
    sharpeRatio: number;
}

export default function SolanaBacktestPage() {
    const [tokenAddress, setTokenAddress] = useState<string>('');
    const [walletAddress, setWalletAddress] = useState<string>('');
    const [timeframe, setTimeframe] = useState<string>('1h');
    const [lookbackDays, setLookbackDays] = useState<number>(30);
    const [chartData, setChartData] = useState<any[]>([]);
    const [backtestResults, setBacktestResults] = useState<BacktestResult | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [walletData, setWalletData] = useState<any>(null);

    const timeframes = [
        { id: '5m', name: '5 Min' },
        { id: '15m', name: '15 Min' },
        { id: '1h', name: '1 Hour' },
        { id: '4h', name: '4 Hour' },
        { id: '1d', name: '1 Day' },
    ];

    const handleFetchData = async () => {
        if (!tokenAddress) {
            alert('Please enter a token address');
            return;
        }

        setIsLoading(true);
        try {
            // Fetch token price data
            const response = await fetch('/api/solana/backtest', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    tokenAddress,
                    walletAddress: walletAddress || null,
                    timeframe,
                    lookbackDays
                })
            });

            const data = await response.json();

            if (data.chartData) {
                setChartData(data.chartData);
            }

            if (data.backtestResults) {
                setBacktestResults(data.backtestResults);
            }

            if (data.walletData) {
                setWalletData(data.walletData);
            }
        } catch (error) {
            console.error('Failed to fetch backtest data:', error);
            alert('Failed to fetch data. Check console for details.');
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
                {/* Tab Navigation */}
                <AgentTabs />

                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-end gap-4 border-b border-white/10 pb-6">
                    <div>
                        <h1 className="text-4xl md:text-5xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-electric-blue to-white mb-2">
                            SOLANA BACKTEST
                        </h1>
                        <p className="text-gray-400 font-mono text-sm">
                            AGENT TRADING ANALYSIS // TOKEN & WALLET OBSERVATION
                        </p>
                    </div>
                </div>

                {/* Input Section */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Token & Wallet Inputs */}
                    <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                        <h2 className="text-xl font-bold mb-4 text-electric-blue">OBSERVATION TARGETS</h2>

                        <div className="space-y-4">
                            {/* Token Address */}
                            <div>
                                <label className="block text-sm font-mono text-gray-400 mb-2">
                                    Token Address (Required)
                                </label>
                                <input
                                    type="text"
                                    value={tokenAddress}
                                    onChange={(e) => setTokenAddress(e.target.value)}
                                    placeholder="e.g., EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-sm font-mono focus:border-electric-blue focus:outline-none transition-colors"
                                />
                                <p className="text-xs text-gray-500 mt-1 font-mono">
                                    Solana token mint address
                                </p>
                            </div>

                            {/* Wallet Address */}
                            <div>
                                <label className="block text-sm font-mono text-gray-400 mb-2">
                                    Wallet Address (Optional)
                                </label>
                                <input
                                    type="text"
                                    value={walletAddress}
                                    onChange={(e) => setWalletAddress(e.target.value)}
                                    placeholder="e.g., 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU"
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-sm font-mono focus:border-electric-blue focus:outline-none transition-colors"
                                />
                                <p className="text-xs text-gray-500 mt-1 font-mono">
                                    Analyze specific wallet trading patterns
                                </p>
                            </div>

                            {/* Timeframe Selector */}
                            <div>
                                <label className="block text-sm font-mono text-gray-400 mb-2">
                                    Timeframe
                                </label>
                                <div className="grid grid-cols-5 gap-2">
                                    {timeframes.map((tf) => (
                                        <button
                                            key={tf.id}
                                            onClick={() => setTimeframe(tf.id)}
                                            className={`py-2 px-3 rounded-lg border text-xs font-mono transition-all ${
                                                timeframe === tf.id
                                                    ? 'bg-electric-blue/20 border-electric-blue text-electric-blue'
                                                    : 'bg-white/5 border-white/10 hover:border-white/20'
                                            }`}
                                        >
                                            {tf.name}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Lookback Days */}
                            <div>
                                <label className="block text-sm font-mono text-gray-400 mb-2">
                                    Lookback Period (Days)
                                </label>
                                <input
                                    type="number"
                                    value={lookbackDays}
                                    onChange={(e) => setLookbackDays(parseInt(e.target.value) || 30)}
                                    min="1"
                                    max="365"
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-sm font-mono focus:border-electric-blue focus:outline-none transition-colors"
                                />
                            </div>

                            {/* Run Backtest Button */}
                            <button
                                onClick={handleFetchData}
                                disabled={isLoading || !tokenAddress}
                                className="w-full bg-electric-blue hover:bg-electric-blue/80 disabled:bg-gray-600 disabled:cursor-not-allowed text-black font-bold py-3 px-6 rounded-lg transition-all"
                            >
                                {isLoading ? (
                                    <span className="flex items-center justify-center gap-2">
                                        <div className="w-4 h-4 border-2 border-black/30 border-t-black rounded-full animate-spin" />
                                        ANALYZING...
                                    </span>
                                ) : (
                                    'RUN BACKTEST'
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Quick Stats */}
                    <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                        <h2 className="text-xl font-bold mb-4 text-electric-blue">BACKTEST RESULTS</h2>

                        {backtestResults ? (
                            <div className="space-y-4">
                                <div className="bg-white/5 border border-white/10 rounded-lg p-4">
                                    <p className="text-xs text-gray-400 font-mono mb-1">Total Trades</p>
                                    <p className="text-2xl font-bold">{backtestResults.totalTrades}</p>
                                </div>
                                <div className="bg-white/5 border border-white/10 rounded-lg p-4">
                                    <p className="text-xs text-gray-400 font-mono mb-1">Win Rate</p>
                                    <p className="text-2xl font-bold text-electric-blue">{backtestResults.winRate.toFixed(2)}%</p>
                                </div>
                                <div className="bg-white/5 border border-white/10 rounded-lg p-4">
                                    <p className="text-xs text-gray-400 font-mono mb-1">Total P&L</p>
                                    <p className={`text-2xl font-bold ${backtestResults.profit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                        {backtestResults.profit >= 0 ? '+' : ''}{backtestResults.profit.toFixed(2)}%
                                    </p>
                                </div>
                                <div className="bg-white/5 border border-white/10 rounded-lg p-4">
                                    <p className="text-xs text-gray-400 font-mono mb-1">Max Drawdown</p>
                                    <p className="text-2xl font-bold text-red-400">{backtestResults.maxDrawdown.toFixed(2)}%</p>
                                </div>
                                <div className="bg-white/5 border border-white/10 rounded-lg p-4">
                                    <p className="text-xs text-gray-400 font-mono mb-1">Sharpe Ratio</p>
                                    <p className="text-2xl font-bold">{backtestResults.sharpeRatio.toFixed(2)}</p>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full py-12 text-center">
                                <div className="text-6xl mb-4 opacity-20">📊</div>
                                <p className="text-gray-500 font-mono text-sm">
                                    Results will appear here after running backtest
                                </p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Chart Section */}
                <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-xl font-bold text-electric-blue">PRICE CHART</h2>
                        {chartData.length > 0 && (
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                                <span className="text-xs font-mono text-gray-400">{chartData.length} candles</span>
                            </div>
                        )}
                    </div>

                    <div className="w-full h-[500px] border border-white/5 rounded-lg overflow-hidden">
                        {chartData.length > 0 ? (
                            <TradingChart data={chartData} />
                        ) : (
                            <div className="flex items-center justify-center h-full">
                                <div className="text-center">
                                    <div className="text-6xl mb-4 opacity-20">📈</div>
                                    <p className="text-gray-500 font-mono text-sm">
                                        Enter token address and run backtest to view chart
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Wallet Analysis (if wallet address provided) */}
                {walletData && (
                    <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                        <h2 className="text-xl font-bold mb-4 text-electric-blue">WALLET ANALYSIS</h2>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-white/5 border border-white/10 rounded-lg p-4">
                                <p className="text-xs text-gray-400 font-mono mb-1">Total Trades</p>
                                <p className="text-2xl font-bold">{walletData.totalTrades || 0}</p>
                            </div>
                            <div className="bg-white/5 border border-white/10 rounded-lg p-4">
                                <p className="text-xs text-gray-400 font-mono mb-1">Current Holdings</p>
                                <p className="text-2xl font-bold">{walletData.holdings || '0.00'}</p>
                            </div>
                            <div className="bg-white/5 border border-white/10 rounded-lg p-4">
                                <p className="text-xs text-gray-400 font-mono mb-1">Realized P&L</p>
                                <p className={`text-2xl font-bold ${
                                    (walletData.realizedPnL || 0) >= 0 ? 'text-green-400' : 'text-red-400'
                                }`}>
                                    {(walletData.realizedPnL || 0) >= 0 ? '+' : ''}{(walletData.realizedPnL || 0).toFixed(2)} SOL
                                </p>
                            </div>
                        </div>

                        {/* Recent Trades */}
                        {walletData.recentTrades && walletData.recentTrades.length > 0 && (
                            <div className="mt-6">
                                <h3 className="text-sm font-bold text-gray-400 mb-3 font-mono">RECENT TRADES</h3>
                                <div className="space-y-2">
                                    {walletData.recentTrades.slice(0, 5).map((trade: any, i: number) => (
                                        <div key={i} className="bg-white/5 border border-white/10 rounded-lg p-3 flex justify-between items-center">
                                            <div>
                                                <p className="text-sm font-mono">
                                                    <span className={trade.type === 'buy' ? 'text-green-400' : 'text-red-400'}>
                                                        {trade.type.toUpperCase()}
                                                    </span>
                                                    {' '}{trade.amount} @ ${trade.price}
                                                </p>
                                                <p className="text-xs text-gray-500 font-mono mt-1">
                                                    {new Date(trade.timestamp).toLocaleString()}
                                                </p>
                                            </div>
                                            <div className="text-right">
                                                <p className={`text-sm font-bold ${
                                                    trade.pnl >= 0 ? 'text-green-400' : 'text-red-400'
                                                }`}>
                                                    {trade.pnl >= 0 ? '+' : ''}{trade.pnl.toFixed(2)}%
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* Info Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                        <h3 className="font-bold text-electric-blue mb-2 text-sm">💰 Token Analysis</h3>
                        <p className="text-xs text-gray-400">
                            Analyze price action, volume, and liquidity metrics for any Solana token
                        </p>
                    </div>
                    <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                        <h3 className="font-bold text-electric-blue mb-2 text-sm">👁️ Wallet Tracking</h3>
                        <p className="text-xs text-gray-400">
                            Track trading patterns and performance of specific wallets
                        </p>
                    </div>
                    <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                        <h3 className="font-bold text-electric-blue mb-2 text-sm">🤖 Agent Simulation</h3>
                        <p className="text-xs text-gray-400">
                            Test agent trading strategies against historical data
                        </p>
                    </div>
                </div>
            </div>
        </main>
    );
}
