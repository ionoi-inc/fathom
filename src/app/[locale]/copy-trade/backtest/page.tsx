"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import AgentTabs from "@/components/agents/AgentTabs";
import { useState } from "react";

export default function BacktestPage() {
    const [selectedStrategy, setSelectedStrategy] = useState<string>('momentum');

    const strategies = [
        { id: 'momentum', name: 'Momentum Strategy', description: 'Trend-following based on price momentum' },
        { id: 'mean-reversion', name: 'Mean Reversion', description: 'Buy oversold, sell overbought' },
        { id: 'multi-factor', name: 'Multi-Factor', description: 'Combined momentum, value, quality factors' },
        { id: 'risk-parity', name: 'Risk Parity', description: 'Equal risk contribution portfolio' },
    ];

    return (
        <main className="min-h-screen bg-void-black text-white selection:bg-electric-blue selection:text-black font-sans overflow-x-hidden relative">
            <div className="fixed inset-0 z-0 pointer-events-none">
                <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
                <div className="absolute top-0 right-0 w-[50%] h-[50%] bg-purple-900/10 rounded-full blur-[150px]" />
            </div>

            <FloatingHeader />

            <div className="relative z-10 pt-24 px-6 w-full max-w-[1800px] mx-auto flex flex-col gap-8">
                {/* Tab Navigation */}
                <AgentTabs />

                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-end gap-4 border-b border-white/10 pb-6">
                    <div>
                        <h1 className="text-4xl md:text-5xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-electric-blue to-white mb-2">
                            STRATEGY BACKTEST
                        </h1>
                        <p className="text-gray-400 font-mono text-sm">
                            QUANTMUSE // HISTORICAL STRATEGY VALIDATION
                        </p>
                    </div>
                </div>

                {/* Strategy Selector */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {strategies.map((strategy) => (
                        <button
                            key={strategy.id}
                            onClick={() => setSelectedStrategy(strategy.id)}
                            className={`p-4 rounded-xl border transition-all text-left ${
                                selectedStrategy === strategy.id
                                    ? 'bg-electric-blue/10 border-electric-blue/50'
                                    : 'bg-white/5 border-white/10 hover:border-white/20'
                            }`}
                        >
                            <h3 className="font-bold mb-1">{strategy.name}</h3>
                            <p className="text-xs text-gray-400">{strategy.description}</p>
                        </button>
                    ))}
                </div>

                {/* Content */}
                <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                    <div className="text-center py-12">
                        <div className="text-6xl mb-4">📈</div>
                        <h2 className="text-2xl font-bold mb-2">Strategy Backtesting</h2>
                        <p className="text-gray-400 font-mono text-sm mb-6">
                            Historical strategy validation and optimization coming soon
                        </p>
                        <div className="text-left max-w-2xl mx-auto space-y-4 text-sm text-gray-300">
                            <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                <h3 className="font-bold text-electric-blue mb-2">Performance Metrics</h3>
                                <p className="text-xs text-gray-400">Sharpe ratio, win rate, max drawdown, annualized returns</p>
                            </div>
                            <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                <h3 className="font-bold text-electric-blue mb-2">Parameter Optimization</h3>
                                <p className="text-xs text-gray-400">Grid search and genetic algorithms for strategy tuning</p>
                            </div>
                            <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                <h3 className="font-bold text-electric-blue mb-2">Cross-Validation</h3>
                                <p className="text-xs text-gray-400">Time-series cross-validation to prevent overfitting</p>
                            </div>
                            <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                <h3 className="font-bold text-electric-blue mb-2">Strategy Comparison</h3>
                                <p className="text-xs text-gray-400">Compare multiple strategies side-by-side</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}

