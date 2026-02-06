"use client";

import SentimentTab from "@/components/agents/dashboard/SentimentTab";
import IntelligenceTab from "@/components/agents/dashboard/IntelligenceTab";
import { TradingChart } from "@/components/chart/TradingChart";
import { useState } from "react";
import SecondaryTabNavigator from "@/components/agents/SecondaryTabNavigator";

export default function AnalysisTab() {
    const [activeSubTab, setActiveSubTab] = useState<'sentiment' | 'intelligence' | 'backtest'>('sentiment');

    const subTabs = [
        { id: 'sentiment', label: 'SENTIMENT' },
        { id: 'intelligence', label: 'INTELLIGENCE' },
        { id: 'backtest', label: 'BACKTEST' },
    ];

    return (
        <div className="space-y-6">
            {/* Secondary Tabs */}
            <SecondaryTabNavigator
                tabs={subTabs}
                activeTab={activeSubTab}
                onTabChange={(tabId) => setActiveSubTab(tabId as 'sentiment' | 'intelligence' | 'backtest')}
            />

            {/* Tab Content */}
            {activeSubTab === 'sentiment' && <SentimentTab />}
            {activeSubTab === 'intelligence' && <IntelligenceTab />}
            {activeSubTab === 'backtest' && (
                <div className="space-y-6">
                    <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                        <h2 className="text-2xl font-bold mb-4">SOLANA BACKTEST</h2>
                        <p className="text-gray-400 text-sm mb-6">
                            Backtest functionality will be integrated here. Navigate to /copy-trade/backtest for full backtest interface.
                        </p>
                        <div className="bg-white/5 rounded-lg p-4">
                            <p className="text-sm text-gray-300">
                                Backtest page is kept separate as requested. You can access it via the navigation menu.
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
