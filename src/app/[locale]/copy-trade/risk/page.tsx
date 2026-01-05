"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import AgentTabs from "@/components/agents/AgentTabs";
import { useState } from "react";

export default function RiskManagementPage() {
    const [selectedView, setSelectedView] = useState<'portfolio' | 'position' | 'var'>('portfolio');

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
                            RISK MANAGEMENT
                        </h1>
                        <p className="text-gray-400 font-mono text-sm">
                            QUANTMUSE // CROSS-CHAIN PORTFOLIO RISK
                        </p>
                    </div>

                    {/* View Selector */}
                    <div className="flex bg-white/5 rounded-lg p-1 border border-white/10">
                        {(['portfolio', 'position', 'var'] as const).map((view) => (
                            <button
                                key={view}
                                onClick={() => setSelectedView(view)}
                                className={`px-4 py-2 rounded-md text-xs font-mono transition-all capitalize ${
                                    selectedView === view
                                        ? 'bg-electric-blue/20 text-electric-blue border border-electric-blue/50'
                                        : 'text-gray-500 hover:text-white'
                                }`}
                            >
                                {view === 'var' ? 'VaR' : view}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Content */}
                <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                    <div className="text-center py-12">
                        <div className="text-6xl mb-4">🛡️</div>
                        <h2 className="text-2xl font-bold mb-2">Risk Management</h2>
                        <p className="text-gray-400 font-mono text-sm mb-6">
                            Cross-chain portfolio risk analysis and position sizing coming soon
                        </p>
                        <div className="text-left max-w-2xl mx-auto space-y-4 text-sm text-gray-300">
                            <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                <h3 className="font-bold text-electric-blue mb-2">Portfolio Risk</h3>
                                <p className="text-xs text-gray-400">Aggregate risk metrics across Solana and Base positions</p>
                            </div>
                            <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                <h3 className="font-bold text-electric-blue mb-2">Position Sizing</h3>
                                <p className="text-xs text-gray-400">Dynamic position sizing based on volatility and factor scores</p>
                            </div>
                            <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                <h3 className="font-bold text-electric-blue mb-2">Value at Risk (VaR)</h3>
                                <p className="text-xs text-gray-400">Calculate portfolio VaR at different confidence levels</p>
                            </div>
                            <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                <h3 className="font-bold text-electric-blue mb-2">Risk Limits</h3>
                                <p className="text-xs text-gray-400">Monitor and enforce risk limits across all positions</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}

