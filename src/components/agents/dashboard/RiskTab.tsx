"use client";

import { useState } from "react";
import SecondaryTabNavigator from "@/components/agents/SecondaryTabNavigator";

export default function RiskTab() {
    const [selectedView, setSelectedView] = useState<'portfolio' | 'position' | 'var'>('portfolio');

    const riskSubTabs = [
        { id: 'portfolio', label: 'PORTFOLIO' },
        { id: 'position', label: 'POSITION' },
        { id: 'var', label: 'VaR' },
    ];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-end gap-4 border-b border-white/10 pb-6">
                <div>
                    <h2 className="text-4xl md:text-5xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-electric-blue to-white mb-2">
                        RISK MANAGEMENT
                    </h2>
                    <p className="text-gray-400 font-mono text-sm">
                        QUANTMUSE // CROSS-CHAIN PORTFOLIO RISK
                    </p>
                </div>
            </div>

            {/* Secondary Tabs */}
            <SecondaryTabNavigator
                tabs={riskSubTabs}
                activeTab={selectedView}
                onTabChange={(tabId) => setSelectedView(tabId as 'portfolio' | 'position' | 'var')}
            />

            {/* Content */}
            <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                <div className="text-center py-12">
                    <div className="text-6xl mb-4">🛡️</div>
                    <h3 className="text-2xl font-bold mb-2">Risk Management - {selectedView.toUpperCase()}</h3>
                    <p className="text-gray-400 font-mono text-sm mb-6">
                        Cross-chain portfolio risk analysis and position sizing coming soon
                    </p>
                    <div className="text-left max-w-2xl mx-auto space-y-4 text-sm text-gray-300">
                        {selectedView === 'portfolio' && (
                            <>
                                <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                    <h3 className="font-bold text-electric-blue mb-2">Portfolio Risk</h3>
                                    <p className="text-xs text-gray-400">Aggregate risk metrics across Solana and Base positions</p>
                                </div>
                                <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                    <h3 className="font-bold text-electric-blue mb-2">Risk Limits</h3>
                                    <p className="text-xs text-gray-400">Monitor and enforce risk limits across all positions</p>
                                </div>
                            </>
                        )}
                        {selectedView === 'position' && (
                            <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                <h3 className="font-bold text-electric-blue mb-2">Position Sizing</h3>
                                <p className="text-xs text-gray-400">Dynamic position sizing based on volatility and factor scores</p>
                            </div>
                        )}
                        {selectedView === 'var' && (
                            <div className="bg-white/5 p-4 rounded-lg border border-white/10">
                                <h3 className="font-bold text-electric-blue mb-2">Value at Risk (VaR)</h3>
                                <p className="text-xs text-gray-400">Calculate portfolio VaR at different confidence levels</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
