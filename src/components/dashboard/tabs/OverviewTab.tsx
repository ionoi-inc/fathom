"use client";

import { useEffect, useState } from "react";
import PortfolioMetrics from "@/components/portfolio/PortfolioMetrics";
import AllocationChart from "@/components/portfolio/AllocationChart";
import TokenHoldingsList from "@/components/portfolio/TokenHoldingsList";
import LiveFeed from "@/components/fathom/LiveFeed";
import { usePortfolio } from "@/hooks/usePortfolio";
import { useBrainData } from "@/hooks/useBrainSimulation";
import { useCopyTrading } from "@/hooks/useCopyTrading";
import FeeTracker from "@/components/system/FeeTracker";
import SystemStatusCard from "@/components/system/SystemStatusCard";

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

export default function OverviewTab() {
    const { tokens, loading: portfolioLoading } = usePortfolio();
    const { thoughts } = useBrainData();
    const { targets } = useCopyTrading();
    const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);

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
            {/* Portfolio Metrics */}
            <PortfolioMetrics />

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                <div className="bg-white/5 border border-white/10 p-4 rounded-lg">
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

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left: Token Holdings */}
                <div className="lg:col-span-1">
                    <TokenHoldingsList tokens={tokens} loading={portfolioLoading} className="h-full" />
                </div>

                {/* Center: Charts and Status */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                        <AllocationChart tokens={tokens} />
                    </div>
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4">
                        <SystemStatusCard status={systemStatus} />
                    </div>
                </div>

                {/* Right: Fees and Feed */}
                <div className="lg:col-span-1 space-y-6">
                    <FeeTracker />
                    <div className="bg-white/5 border border-white/10 rounded-xl p-4 h-64 flex flex-col">
                        <div className="px-3 py-1 bg-white/5 border-b border-white/5 text-[10px] font-mono text-electric-blue flex justify-between mb-2">
                            <span>FATHOM INTELLIGENCE STREAM</span>
                            <span className="animate-pulse">● LIVE</span>
                        </div>
                        <div className="flex-grow overflow-hidden">
                            <LiveFeed thoughts={thoughts} />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
