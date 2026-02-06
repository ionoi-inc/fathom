"use client";

import { useEffect, useState } from "react";
import PortfolioMetrics from "@/components/portfolio/PortfolioMetrics";
import AllocationChart from "@/components/portfolio/AllocationChart";
import TokenHoldingsList from "@/components/portfolio/TokenHoldingsList";
import LiveFeed from "@/components/fathom/LiveFeed";
import { usePortfolio } from "@/hooks/usePortfolio";
import { useBrainData } from "@/hooks/useBrainSimulation";
import { useCopyTrading } from "@/hooks/useCopyTrading";
import EnhancedWalletMonitor from "@/components/wallets/EnhancedWalletMonitor";
import FeeTracker from "@/components/system/FeeTracker";
import SystemStatusCard from "@/components/system/SystemStatusCard";
import PendingFeesDisplay from "@/components/system/PendingFeesDisplay";
import UnifiedAgentChat from "@/components/chat/UnifiedAgentChat";
import PaperTradingDashboard from "@/components/trading/PaperTradingDashboard";
import CopyTradeTab from "@/components/agents/dashboard/CopyTradeTab";
import SentimentTab from "@/components/agents/dashboard/SentimentTab";
import IntelligenceTab from "@/components/agents/dashboard/IntelligenceTab";
import MetaPredictionTab from "@/components/agents/dashboard/MetaPredictionTab";
import RiskTab from "@/components/agents/dashboard/RiskTab";
import FactorAnalysisTab from "@/components/agents/dashboard/FactorAnalysisTab";
import { TradingChart } from "@/components/chart/TradingChart";
import PositionsTable from "@/components/trading/PositionsTable";

interface SystemStatus {
    online: boolean;
    latency: number;
    activeAgents: number;
    services: {
        discord: { active: boolean; configured: boolean };
        farcaster: { active: boolean; configured: boolean };
        monitoring: { active: boolean; targets: number };
        copyTrading: { active: boolean; enabled: boolean };
    };
    targets: number;
    uptime: number;
    timestamp: number;
}

export default function IntelligentDashboard() {
    const { tokens, loading: portfolioLoading } = usePortfolio();
    const { thoughts, isConnected } = useBrainData();
    const { targets } = useCopyTrading();
    const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
    const [activeSection, setActiveSection] = useState<string | null>(null);

    useEffect(() => {
        const fetchStatus = async () => {
            try {
                const response = await fetch('/api/system/status');
                if (response.ok) {
                    const data = await response.json();
                    setSystemStatus(data);
                }
            } catch (error) {
                console.error("Failed to fetch system status:", error);
            }
        };
        fetchStatus();
        const interval = setInterval(fetchStatus, 300000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="space-y-6">
            {/* Top Header Row - Key Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                <div className="bg-white/5 border border-white/10 p-4 rounded-lg hover:border-electric-blue/50 transition-colors cursor-pointer" onClick={() => setActiveSection(activeSection === 'wallets' ? null : 'wallets')}>
                    <p className="text-xs text-gray-400 uppercase mb-1">Copy Targets</p>
                    <p className="text-2xl font-bold text-white">{targets.length}</p>
                </div>
                <div className="bg-white/5 border border-white/10 p-4 rounded-lg">
                    <p className="text-xs text-gray-400 uppercase mb-1">Active Agents</p>
                    <p className="text-2xl font-bold text-electric-blue">{systemStatus?.activeAgents || 0}</p>
                </div>
                <div className="bg-white/5 border border-white/10 p-4 rounded-lg">
                    <p className="text-xs text-gray-400 uppercase mb-1">System Status</p>
                    <p className={`text-2xl font-bold ${systemStatus?.online ? 'text-green-400' : 'text-red-400'}`}>
                        {systemStatus?.online ? 'ONLINE' : 'OFFLINE'}
                    </p>
                </div>
                <div className="bg-white/5 border border-white/10 p-4 rounded-lg">
                    <p className="text-xs text-gray-400 uppercase mb-1">Latency</p>
                    <p className="text-2xl font-bold text-white">{systemStatus?.latency || '--'}ms</p>
                </div>
                <div className="bg-white/5 border border-white/10 p-4 rounded-lg">
                    <p className="text-xs text-gray-400 uppercase mb-1">Tokens</p>
                    <p className="text-2xl font-bold text-white">{tokens.length}</p>
                </div>
                <div className="bg-white/5 border border-white/10 p-4 rounded-lg">
                    <p className="text-xs text-gray-400 uppercase mb-1">Monitoring</p>
                    <p className="text-2xl font-bold text-green-400">
                        {systemStatus?.services?.monitoring?.targets || 0}
                    </p>
                </div>
            </div>

            {/* Main Intelligence Grid - Everything flows together */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Left Column - Portfolio & Holdings */}
                <div className="lg:col-span-2 space-y-6">
                    <PortfolioMetrics />
                    <TokenHoldingsList tokens={tokens} loading={portfolioLoading} className="h-full" />
                </div>

                {/* Center Column - Trading Intelligence */}
                <div className="lg:col-span-7 space-y-6">
                    {/* Trading Chart - Hero */}
                    <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden relative h-96">
                        <TradingChart />
                        <div className="absolute top-4 left-4 z-10 flex flex-col pointer-events-none">
                            <span className="text-2xl font-bold tracking-tight">FATHOM / USD</span>
                            <span className="text-sm font-mono text-electric-blue">
                                {isConnected ? 'LINKED' : 'OFFLINE'}
                            </span>
                        </div>
                    </div>

                    {/* Meta-Prediction - Full Width */}
                    <div className="bg-white/5 border border-white/10 rounded-xl p-6">
                        <h3 className="text-lg font-bold text-electric-blue mb-4">META-PREDICTION</h3>
                        <MetaPredictionTab />
                    </div>

                    {/* Intelligence & Opportunities */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white/5 border border-white/10 rounded-xl p-6">
                            <h3 className="text-lg font-bold text-electric-blue mb-4">INTELLIGENCE</h3>
                            <IntelligenceTab />
                        </div>
                        <div className="bg-white/5 border border-white/10 rounded-xl p-6">
                            <h3 className="text-lg font-bold text-burn-orange mb-4">SENTIMENT ANALYSIS</h3>
                            <SentimentTab />
                        </div>
                    </div>

                    {/* Copy Trade & Positions */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white/5 border border-white/10 rounded-xl p-6">
                            <h3 className="text-lg font-bold text-green-400 mb-4">COPY TRADE</h3>
                            <CopyTradeTab />
                        </div>
                        <div className="bg-white/5 border border-white/10 rounded-xl p-6">
                            <h3 className="text-lg font-bold text-purple-400 mb-4">POSITIONS</h3>
                            <PositionsTable />
                        </div>
                    </div>

                    {/* Risk & Factors */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white/5 border border-white/10 rounded-xl p-6">
                            <h3 className="text-lg font-bold text-yellow-400 mb-4">RISK MANAGEMENT</h3>
                            <RiskTab />
                        </div>
                        <div className="bg-white/5 border border-white/10 rounded-xl p-6">
                            <h3 className="text-lg font-bold text-cyan-400 mb-4">FACTOR ANALYSIS</h3>
                            <FactorAnalysisTab />
                        </div>
                    </div>
                </div>

                {/* Right Column - System & Chat */}
                <div className="lg:col-span-3 space-y-6">
                    {/* System Status */}
                    <SystemStatusCard status={systemStatus} />

                    {/* Fees */}
                    <FeeTracker />
                    <PendingFeesDisplay />

                    {/* Allocation Chart */}
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                        <AllocationChart tokens={tokens} />
                    </div>

                    {/* Live Intelligence Stream */}
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4 h-64 flex flex-col">
                        <div className="px-3 py-1 bg-white/5 border-b border-white/5 text-[10px] font-mono text-electric-blue flex justify-between mb-2">
                            <span>FATHOM INTELLIGENCE STREAM</span>
                            <span className="animate-pulse">● LIVE</span>
                        </div>
                        <div className="flex-grow overflow-hidden">
                            <LiveFeed thoughts={thoughts} />
                        </div>
                    </div>

                    {/* Unified Agent Chat */}
                    <div className="h-96">
                        <UnifiedAgentChat />
                    </div>
                </div>
            </div>

            {/* Expandable Sections */}
            {activeSection === 'wallets' && (
                <div className="bg-white/5 border border-white/10 rounded-xl p-6">
                    <h3 className="text-2xl font-bold text-green-400 mb-4">WALLETS & TREASURY</h3>
                    <EnhancedWalletMonitor />
                </div>
            )}

            {/* Paper Trading - Collapsible */}
            <details className="bg-white/5 border border-white/10 rounded-xl p-6">
                <summary className="text-lg font-bold text-electric-blue cursor-pointer mb-4">PAPER TRADING</summary>
                <PaperTradingDashboard />
            </details>
        </div>
    );
}
