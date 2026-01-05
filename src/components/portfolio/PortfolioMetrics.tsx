"use client";

import ProgressBar from "@/components/ui/ProgressBar";
import { usePortfolio } from "@/hooks/usePortfolio";
import { useAccount } from "wagmi";

interface PortfolioMetricsProps {
    className?: string;
}

export default function PortfolioMetrics({ className = "" }: PortfolioMetricsProps) {
    const { tokens, totalValueUsd, loading } = usePortfolio();
    const { isConnected } = useAccount();

    // Calculate portfolio change (mock for now - would come from backend/price API)
    const portfolioChange = {
        value: 241.50,
        percentage: 7.5,
    };

    // Calculate progress (percentage of some target - mock for now)
    const progressValue = 65;

    const formattedTotal = totalValueUsd > 0
        ? `$${totalValueUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        : "$0.00";

    if (!isConnected) {
        return (
            <header className={`flex items-center justify-between ${className}`}>
                <div>
                    <div className="text-sm text-gray-500 font-mono mb-1">PORTFOLIO TOTAL</div>
                    <div className="text-3xl md:text-4xl font-bold font-mono">$0.00</div>
                    <div className="text-sm text-gray-500 font-mono mt-1">Connect wallet to view</div>
                </div>
            </header>
        );
    }

    return (
        <header className={`flex flex-col gap-4 ${className}`}>
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <div>
                        <div className="text-sm text-gray-500 font-mono mb-1">PORTFOLIO TOTAL</div>
                        <div className="text-3xl md:text-4xl font-bold font-mono">{formattedTotal}</div>
                    </div>
                    {!loading && portfolioChange && (
                        <div className={`text-lg font-mono ${portfolioChange.value >= 0 ? "text-green-500" : "text-red-500"}`}>
                            {portfolioChange.value >= 0 ? "+" : ""}${portfolioChange.value.toFixed(2)} ({portfolioChange.percentage >= 0 ? "+" : ""}{portfolioChange.percentage.toFixed(1)}%)
                        </div>
                    )}
                </div>
            </div>
            {!loading && <ProgressBar value={progressValue} color="blue" />}
        </header>
    );
}

