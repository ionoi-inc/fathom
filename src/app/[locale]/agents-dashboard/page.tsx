"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import DashboardTabNavigator from "@/components/agents/DashboardTabNavigator";
import PaperTradingTab from "@/components/agents/dashboard/PaperTradingTab";
import CopyTradeTab from "@/components/agents/dashboard/CopyTradeTab";
import SentimentTab from "@/components/agents/dashboard/SentimentTab";
import IntelligenceTab from "@/components/agents/dashboard/IntelligenceTab";
import RiskTab from "@/components/agents/dashboard/RiskTab";
import FactorAnalysisTab from "@/components/agents/dashboard/FactorAnalysisTab";
import { useState, useEffect } from "react";

const primaryTabs = [
    { id: 'paper-trading', label: 'PAPER TRADING' },
    { id: 'copy-trade', label: 'COPY TRADE' },
    { id: 'sentiment', label: 'SENTIMENT' },
    { id: 'intelligence', label: 'INTELLIGENCE' },
    { id: 'risk', label: 'RISK' },
    { id: 'factors', label: 'FACTOR ANALYSIS' },
];

export default function AgentsDashboardPage() {
    const [activeTab, setActiveTab] = useState<string>('paper-trading');

    // Support URL hash navigation on mount
    useEffect(() => {
        const hash = window.location.hash.slice(1);
        if (hash && primaryTabs.some(tab => tab.id === hash)) {
            setActiveTab(hash);
        }
    }, []);

    const renderTabContent = () => {
        switch (activeTab) {
            case 'paper-trading':
                return <PaperTradingTab />;
            case 'copy-trade':
                return <CopyTradeTab />;
            case 'sentiment':
                return <SentimentTab />;
            case 'intelligence':
                return <IntelligenceTab />;
            case 'risk':
                return <RiskTab />;
            case 'factors':
                return <FactorAnalysisTab />;
            default:
                return <PaperTradingTab />;
        }
    };

    return (
        <main className="min-h-screen bg-void-black text-white selection:bg-electric-blue selection:text-black font-sans overflow-x-hidden relative">
            <div className="fixed inset-0 z-0 pointer-events-none">
                <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
                <div className="absolute top-0 right-0 w-[50%] h-[50%] bg-purple-900/10 rounded-full blur-[150px]" />
            </div>

            <FloatingHeader />

            <div className="relative z-10 pt-24 px-6 w-full max-w-[1800px] mx-auto flex flex-col gap-8 pb-20">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-end gap-4 border-b border-white/10 pb-6">
                    <div>
                        <h1 className="text-4xl md:text-5xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-electric-blue to-white mb-2">
                            AGENTS DASHBOARD
                        </h1>
                        <p className="text-gray-400 font-mono text-sm">
                            UNIFIED TRADING // ANALYSIS // INTELLIGENCE
                        </p>
                    </div>
                </div>

                {/* Primary Tab Navigation */}
                <DashboardTabNavigator
                    tabs={primaryTabs}
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                />

                {/* Tab Content */}
                <div className="min-h-[600px]">
                    {renderTabContent()}
                </div>
            </div>
        </main>
    );
}
