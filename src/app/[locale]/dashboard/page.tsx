"use client";

import { TradingChart } from "@/components/chart/TradingChart";
import DualPersonaChat from "@/components/chat/DualPersonaChat";
import LiveFeed from "@/components/fathom/LiveFeed";
import FloatingHeader from "@/components/layout/FloatingHeader";
import AllocationChart from "@/components/portfolio/AllocationChart";
import PortfolioMetrics from "@/components/portfolio/PortfolioMetrics";
import TokenHoldingsList from "@/components/portfolio/TokenHoldingsList";
import PositionsTable from "@/components/trading/PositionsTable";

import { useBrainData } from "@/hooks/useBrainSimulation";
import { useCopyTrade } from "@/hooks/useCopyTrade";
import { usePortfolio } from "@/hooks/usePortfolio";
import { API_BASE_URL } from '@/lib/constants';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useAccount } from "wagmi";

export default function Dashboard() {
    const { thoughts, actions, isConnected } = useBrainData();
    const { executeSwap } = useCopyTrade();
    const { address } = useAccount(); // EVM wallet address (Base)
    const { tokens, loading: portfolioLoading } = usePortfolio();
    const t = useTranslations('HomePage');

    // State for pending Quote received from Backend
    const [pendingQuote, setPendingQuote] = useState<{ swapTransaction?: string } | null>(null);

    // Listen for actions that contain a transaction/quote
    useEffect(() => {
        if (actions.length > 0) {
            const latest = actions[0];

            // Handle QUOTE_READY event from Chat-to-Trade pipeline
            if (latest.type === 'ACTION' && latest.action === 'QUOTE_READY') {
                // 'metadata.quote' contains the Jupiter quote object
                const quote = latest.metadata?.quote;
                if (quote) {
                    // Using setTimeout to avoid synchronous setState in effect (React best practice)
                    setTimeout(() => {
                        setPendingQuote(quote);
                        toast.info("Trade Quote Received. Ready to Sign.");
                    }, 0);
                }
            }

            // Legacy/Simulated Pending support
            // if (latest.type === 'EXECUTION' && latest.status === 'PENDING') {
            //      // ... existing sim logic if needed, or remove
            // }
        }
    }, [actions]);



    const handleSign = async () => {
        if (!pendingQuote || !address) {
            toast.error("Connect Wallet to Sign");
            return;
        }

        try {
            toast.loading("Agent building transaction...");

            // 1. Ask Agent to build the transaction (keep logic on backend)
            // Note: This is currently set up for Solana swaps - Base/EVM swaps would use different API
            const response = await fetch(`${API_BASE_URL}/api/swap`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    quoteResponse: pendingQuote,
                    userPublicKey: address // EVM address (Base)
                })
            });

            const data = await response.json();

            if (data.swapTransaction) {
                // 2. Sign & Send
                // Note: executeSwap is currently disabled (Solana trading removed - migrated to Base/EVM)
                const sig = await executeSwap(data.swapTransaction);
                if (sig) {
                    toast.success(`Swap Executed! Sig: ${sig.slice(0, 8)}...`);
                    setPendingQuote(null);
                    // Optionally tell backend we finished
                } else {
                    // executeSwap returns null for Base/EVM (Solana disabled)
                    toast.info("Trading functionality migrated to Base (EVM)");
                    setPendingQuote(null);
                }
            } else {
                toast.error("Agent failed to build transaction");
            }

        } catch (e) {
            console.error("Signing Failed", e);
            toast.error("Transaction Failed");
        }
    };

    return (
        <main className="min-h-screen bg-void-black text-white relative overflow-hidden font-sans">

            {/* Background Ambience */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-900/10 via-void-black to-void-black -z-10" />

            {/* Header */}
            <FloatingHeader />

            {/* Portfolio Metrics Header */}
            <div className="pt-24 px-6 pb-4">
                <PortfolioMetrics />
            </div>

            {/* Main Grid Layout */}
            <div className="px-6 pb-6 grid grid-cols-1 lg:grid-cols-12 gap-6 box-border font-mono relative z-0 min-h-[calc(100vh-12rem)]">

                {/* Left Sidebar - Token Holdings */}
                <div className="lg:col-span-2 min-h-[400px] lg:min-h-[calc(100vh-12rem)]">
                    <TokenHoldingsList tokens={tokens} loading={portfolioLoading} className="h-full" />
                </div>

                {/* Main Stage (Chart & Positions) - Spans 7 columns */}
                <div className="lg:col-span-7 flex flex-col gap-6 min-h-0">

                    {/* Chart Area (Hero) */}
                    <div className="flex-grow bg-white/5 rounded-xl border border-white/10 overflow-hidden relative backdrop-blur-sm p-1">
                        <TradingChart />

                        {/* Overlay Status */}
                        <div className="absolute top-4 left-4 z-10 flex flex-col pointer-events-none">
                            <span className="text-2xl font-bold tracking-tight">FATHOM / USD</span>
                            <span className="text-sm font-mono text-electric-blue">
                                {isConnected ? t('linked') : t('offline')}
                            </span>
                        </div>
                    </div>

                    {/* Trading Positions Table */}
                    <div className="flex-shrink-0 h-64">
                        <PositionsTable />
                    </div>

                    {/* Bottom Panel: Live Fathom Feed */}
                    <div className="h-48 bg-white/5 rounded-xl border border-white/10 overflow-hidden p-0 flex gap-4 backdrop-blur-sm flex-shrink-0">
                        <div className="w-full h-full flex flex-col">
                            <div className="px-3 py-1 bg-white/5 border-b border-white/5 text-[10px] font-mono text-electric-blue flex justify-between">
                                <span>FATHOM INTELLIGENCE STREAM (BASE L2)</span>
                                <span className="animate-pulse">● LIVE</span>
                            </div>
                            <div className="flex-grow overflow-hidden">
                                <LiveFeed thoughts={thoughts} />
                            </div>
                        </div>
                    </div>

                </div>

                {/* Right Sidebar (Chat & Allocation) - Spans 3 columns */}
                <div className="lg:col-span-3 min-h-[400px] lg:min-h-[calc(100vh-12rem)] flex flex-col gap-4">

                    {/* Allocation Chart */}
                    <div className="flex-shrink-0">
                        <AllocationChart tokens={tokens} />
                    </div>

                    {/* Dual Persona Chat System */}
                    <div className="flex-grow min-h-0">
                        <DualPersonaChat />
                    </div>

                    {/* Quick Actions (Minimized) */}
                    <div className="h-auto bg-white/5 rounded-xl border border-white/10 p-4 backdrop-blur-sm flex flex-col gap-3 flex-shrink-0">
                        <span className="text-xs font-mono font-bold text-gray-300">{t('pending')}</span>

                        {pendingQuote ? (
                            <button
                                onClick={handleSign}
                                className="w-full py-3 rounded-lg bg-green-500 hover:bg-green-400 text-black font-bold text-sm transition-colors animate-pulse shadow-[0_0_10px_rgba(0,255,0,0.5)]"
                            >
                                {t('sign')}
                            </button>
                        ) : (
                            <div className="w-full py-2 rounded-lg border border-white/10 flex items-center justify-center text-gray-500 text-xs font-mono">
                                {t('no_pending')}
                            </div>
                        )}
                    </div>

                </div>

            </div>
        </main>
    );
}
