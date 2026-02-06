"use client";

import { useState } from "react";
import SecondaryTabNavigator from "@/components/agents/SecondaryTabNavigator";

export default function FactorAnalysisTab() {
    const [selectedChain, setSelectedChain] = useState<'SOLANA' | 'BASE' | 'BOTH'>('BOTH');

    const chainTabs = [
        { id: 'SOLANA', label: 'SOLANA' },
        { id: 'BASE', label: 'BASE' },
        { id: 'BOTH', label: 'BOTH' },
    ];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-end gap-4 border-b border-white/10 pb-6">
                <div>
                    <h2 className="text-4xl md:text-5xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-electric-blue to-white mb-2">
                        FACTOR ANALYSIS
                    </h2>
                    <p className="text-gray-400 font-mono text-sm">
                        QUANTMUSE // CROSS-CHAIN FACTOR CALCULATION
                    </p>
                </div>
            </div>

            {/* Chain Selector as Secondary Tabs */}
            <SecondaryTabNavigator
                tabs={chainTabs}
                activeTab={selectedChain}
                onTabChange={(tabId) => setSelectedChain(tabId as 'SOLANA' | 'BASE' | 'BOTH')}
            />

            {/* Content */}
            <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                <div className="text-center py-12">
                    <div className="text-6xl mb-4">📊</div>
                    <h3 className="text-2xl font-bold mb-2">Factor Analysis - {selectedChain}</h3>
                    <p className="text-gray-400 font-mono text-sm mb-6">
                        Cross-chain quantitative factor calculation coming soon
                    </p>
                    <div className="text-left max-w-2xl mx-auto space-y-4 text-sm text-gray-300">
                        <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                            <h3 className="font-bold text-electric-blue mb-2">Momentum Factors</h3>
                            <p className="text-xs text-gray-400">20d, 60d, 252d price momentum across Solana and Base tokens</p>
                        </div>
                        <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                            <h3 className="font-bold text-electric-blue mb-2">Volatility Factors</h3>
                            <p className="text-xs text-gray-400">Price volatility, beta, Sharpe ratio calculations</p>
                        </div>
                        <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                            <h3 className="font-bold text-electric-blue mb-2">Liquidity Factors</h3>
                            <p className="text-xs text-gray-400">Volume momentum, liquidity score, market depth</p>
                        </div>
                        <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                            <h3 className="font-bold text-electric-blue mb-2">Multi-Factor Scoring</h3>
                            <p className="text-xs text-gray-400">Combined factor scores for token selection and ranking</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
