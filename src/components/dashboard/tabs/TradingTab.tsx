"use client";

import PaperTradingDashboard from "@/components/trading/PaperTradingDashboard";
import CopyTradeTab from "@/components/agents/dashboard/CopyTradeTab";
import PositionsTable from "@/components/trading/PositionsTable";
import { TradingChart } from "@/components/chart/TradingChart";
import UnifiedAgentChat from "@/components/chat/UnifiedAgentChat";
import { useBrainData } from "@/hooks/useBrainSimulation";

export default function TradingTab() {
    const { isConnected } = useBrainData();

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Paper Trading */}
            <div className="lg:col-span-4 space-y-6">
                <div className="bg-white/5 border border-white/10 rounded-xl p-6">
                    <h2 className="text-2xl font-bold text-electric-blue mb-4">PAPER TRADING</h2>
                    <PaperTradingDashboard />
                </div>
            </div>

            {/* Center: Copy Trade */}
            <div className="lg:col-span-5 space-y-6">
                <CopyTradeTab />
            </div>

            {/* Right: Chart, Positions, Chat */}
            <div className="lg:col-span-3 space-y-6">
                {/* Trading Chart */}
                <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden relative h-64">
                    <TradingChart />
                    <div className="absolute top-4 left-4 z-10 flex flex-col pointer-events-none">
                        <span className="text-lg font-bold tracking-tight">FATHOM / USD</span>
                        <span className="text-xs font-mono text-electric-blue">
                            {isConnected ? 'LINKED' : 'OFFLINE'}
                        </span>
                    </div>
                </div>

                {/* Positions Table */}
                <div className="bg-white/5 border border-white/10 rounded-xl p-4 h-64">
                    <h3 className="text-sm font-bold text-white mb-3">TRADING POSITIONS</h3>
                    <PositionsTable />
                </div>

                {/* Unified Chat */}
                <div className="flex-grow min-h-0">
                    <UnifiedAgentChat />
                </div>
            </div>
        </div>
    );
}
