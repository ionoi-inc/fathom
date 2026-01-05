"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import AllocationChart from "@/components/portfolio/AllocationChart";
import PortfolioMetrics from "@/components/portfolio/PortfolioMetrics";
import TokenHoldingsList from "@/components/portfolio/TokenHoldingsList";
import PositionsTable from "@/components/trading/PositionsTable";
import TransactionHistory from "@/components/trading/TransactionHistory";
import { useBrainData } from "@/hooks/useBrainSimulation";
import { usePortfolio } from "@/hooks/usePortfolio";
import { useTranslations } from 'next-intl';
import { useAccount } from "wagmi";

export default function Portfolio() {
    const { thoughts, actions, isBurning } = useBrainData();
    const { address, isConnected } = useAccount();
    const { tokens, history, loading, error, refresh } = usePortfolio();
    const t = useTranslations('HomePage');

    return (
        <main className="min-h-screen bg-void-black text-white selection:bg-electric-blue selection:text-black font-sans overflow-x-hidden relative">

            {/* Background Effects */}
            <div className="fixed inset-0 z-0 pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-electric-blue/5 rounded-full blur-[120px] animate-pulse" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-purple-900/10 rounded-full blur-[120px] animate-pulse delay-1000" />
                <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
            </div>

            <FloatingHeader />

            <div className="relative z-10 pt-24 px-6 max-w-7xl mx-auto flex flex-col">
                {/* Portfolio Metrics Header */}
                <div className="mb-6">
                    <PortfolioMetrics />
                </div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
                    {/* Left Column - Token Holdings */}
                    <div className="lg:col-span-1">
                        <TokenHoldingsList tokens={tokens} loading={loading} onRefresh={refresh} />
                    </div>

                    {/* Right Column - Allocation Chart */}
                    <div className="lg:col-span-2">
                        <AllocationChart tokens={tokens} className="h-full" />
                    </div>
                </div>

                {/* Bottom Section - Positions and History */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                    {/* Trading Positions */}
                    <div>
                        <PositionsTable />
                    </div>

                    {/* Transaction History */}
                    <div>
                        <TransactionHistory transactions={history} />
                    </div>
                </div>
            </div>
        </main>
    );
}
