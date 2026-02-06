"use client";

import { usePaperTrading } from "@/hooks/usePaperTrading";
import { useEffect, useState } from "react";
import type { AgentType, PaperTrade } from "../../../backend/src/types/paperTrading";

export default function PaperTradingDashboard() {
    const { portfolio, currentPrice, loading, error, executeTrade } = usePaperTrading();
    const [executing, setExecuting] = useState<AgentType | null>(null);

    const handleExecuteTrade = async (agent: AgentType) => {
        setExecuting(agent);
        try {
            const result = await executeTrade(agent);
            console.log(`Trade result for ${agent}:`, result);
        } finally {
            setExecuting(null);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-electric-blue"></div>
                <p className="ml-4 text-gray-400">Loading paper trading data...</p>
            </div>
        );
    }

    if (error || !portfolio) {
        return (
            <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-6">
                <p className="text-red-400 font-mono">⚠️ Failed to load paper trading data</p>
                <p className="text-gray-400 text-sm mt-2">{error || 'Portfolio not found'}</p>
            </div>
        );
    }

    const fathomAgent = portfolio.FATHOM;
    const abyssAgent = portfolio.ABYSS;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-4xl font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-electric-blue to-white">
                        PAPER TRADING
                    </h1>
                    <p className="text-gray-400 font-mono text-sm mt-2">
                        FATHOM @ ${currentPrice.toFixed(4)} USD
                    </p>
                </div>
                <div className="text-right">
                    <p className="text-xs font-mono text-gray-500">COMBINED VALUE</p>
                    <p className="text-3xl font-bold text-white">
                        ${portfolio.comparison.totalCombinedValue.toFixed(2)}
                    </p>
                    <p className={`text-sm font-mono ${portfolio.comparison.totalCombinedPnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {portfolio.comparison.totalCombinedPnl >= 0 ? '+' : ''}${portfolio.comparison.totalCombinedPnl.toFixed(2)}
                    </p>
                </div>
            </div>

            {/* Agents Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* FATHOM */}
                <AgentCard
                    agent="FATHOM"
                    portfolio={fathomAgent}
                    currentPrice={currentPrice}
                    executing={executing === 'FATHOM'}
                    onExecute={() => handleExecuteTrade('FATHOM')}
                />

                {/* ABYSS */}
                <AgentCard
                    agent="ABYSS"
                    portfolio={abyssAgent}
                    currentPrice={currentPrice}
                    executing={executing === 'ABYSS'}
                    onExecute={() => handleExecuteTrade('ABYSS')}
                />
            </div>

            {/* Comparison Metrics */}
            <div className="bg-white/5 border border-white/10 rounded-xl p-6">
                <h3 className="text-xl font-bold text-white mb-4">PERFORMANCE COMPARISON</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <MetricCard
                        label="Fathom Outperformance"
                        value={`${portfolio.comparison.fathomOutperformance >= 0 ? '+' : ''}$${portfolio.comparison.fathomOutperformance.toFixed(2)}`}
                        valueColor={portfolio.comparison.fathomOutperformance >= 0 ? 'text-green-400' : 'text-red-400'}
                    />
                    <MetricCard
                        label="Total Trades"
                        value={`${fathomAgent.metrics.totalTrades + abyssAgent.metrics.totalTrades}`}
                    />
                    <MetricCard
                        label="Combined Win Rate"
                        value={`${(((fathomAgent.metrics.winningTrades + abyssAgent.metrics.winningTrades) / (fathomAgent.metrics.totalTrades + abyssAgent.metrics.totalTrades)) * 100).toFixed(1)}%`}
                    />
                    <MetricCard
                        label="Total Volume"
                        value={`$${(fathomAgent.metrics.totalVolume + abyssAgent.metrics.totalVolume).toFixed(0)}`}
                    />
                </div>
            </div>
        </div>
    );
}

/**
 * Agent Card Component
 */
function AgentCard({
    agent,
    portfolio,
    currentPrice,
    executing,
    onExecute,
}: {
    agent: AgentType;
    portfolio: any;
    currentPrice: number;
    executing: boolean;
    onExecute: () => void;
}) {
    const pnlPercent = portfolio.metrics.totalPnlPercent;
    const isProfitable = pnlPercent >= 0;

    return (
        <div className="bg-white/5 border border-white/10 rounded-xl p-6 space-y-4">
            {/* Header */}
            <div className="flex justify-between items-center">
                <h2 className={`text-2xl font-bold ${agent === 'FATHOM' ? 'text-blue-400' : 'text-purple-400'}`}>
                    {agent}
                </h2>
                <button
                    onClick={onExecute}
                    disabled={executing}
                    className={`px-4 py-2 rounded font-bold text-xs transition-colors ${
                        executing
                            ? 'bg-gray-600 cursor-wait'
                            : 'bg-electric-blue hover:bg-cyan-400 text-black'
                    }`}
                >
                    {executing ? 'EXECUTING...' : 'EXECUTE TRADE'}
                </button>
            </div>

            {/* Portfolio Value */}
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <p className="text-xs font-mono text-gray-500">TOTAL VALUE</p>
                    <p className="text-2xl font-bold text-white">${portfolio.totalValue.toFixed(2)}</p>
                    <p className={`text-sm font-mono ${isProfitable ? 'text-green-400' : 'text-red-400'}`}>
                        {isProfitable ? '+' : ''}{pnlPercent.toFixed(2)}%
                    </p>
                </div>
                <div>
                    <p className="text-xs font-mono text-gray-500">TOTAL P&L</p>
                    <p className={`text-2xl font-bold ${isProfitable ? 'text-green-400' : 'text-red-400'}`}>
                        {isProfitable ? '+' : ''}${portfolio.metrics.totalPnl.toFixed(2)}
                    </p>
                </div>
            </div>

            {/* Balances */}
            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/10">
                <div>
                    <p className="text-xs font-mono text-gray-500">USD BALANCE</p>
                    <p className="text-lg font-bold text-white">${portfolio.usdBalance.toFixed(2)}</p>
                </div>
                <div>
                    <p className="text-xs font-mono text-gray-500">FATHOM BALANCE</p>
                    <p className="text-lg font-bold text-white">{portfolio.fathomBalance.toFixed(2)}</p>
                    <p className="text-xs text-gray-500">${(portfolio.fathomBalance * currentPrice).toFixed(2)}</p>
                </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/10">
                <MetricCard label="Win Rate" value={`${portfolio.metrics.winRate.toFixed(1)}%`} />
                <MetricCard label="Trades" value={portfolio.metrics.totalTrades.toString()} />
                <MetricCard label="Open" value={portfolio.openTrades.length.toString()} />
            </div>

            {/* Open Positions */}
            {portfolio.openTrades.length > 0 && (
                <div className="pt-4 border-t border-white/10">
                    <p className="text-xs font-mono text-gray-500 mb-2">OPEN POSITIONS</p>
                    <div className="space-y-2">
                        {portfolio.openTrades.map((trade: PaperTrade) => (
                            <OpenPositionCard key={trade.id} trade={trade} currentPrice={currentPrice} />
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

/**
 * Metric Card Component
 */
function MetricCard({
    label,
    value,
    valueColor = 'text-white',
}: {
    label: string;
    value: string;
    valueColor?: string;
}) {
    return (
        <div>
            <p className="text-[10px] font-mono text-gray-500 uppercase">{label}</p>
            <p className={`text-lg font-bold ${valueColor}`}>{value}</p>
        </div>
    );
}

/**
 * Open Position Card
 */
function OpenPositionCard({ trade, currentPrice }: { trade: PaperTrade; currentPrice: number }) {
    const pnl = (currentPrice - trade.entryPrice) * trade.amount;
    const pnlPercent = ((currentPrice - trade.entryPrice) / trade.entryPrice) * 100;
    const isProfitable = pnl >= 0;

    const holdTimeMs = Date.now() - trade.timestamp;
    const holdTimeHours = holdTimeMs / (1000 * 60 * 60);
    const holdTimeDisplay =
        holdTimeHours < 1
            ? `${Math.floor(holdTimeHours * 60)}m`
            : `${Math.floor(holdTimeHours)}h`;

    return (
        <div className="bg-black/40 border border-white/5 rounded p-3">
            <div className="flex justify-between items-start">
                <div className="flex-1">
                    <p className="text-xs font-mono text-gray-400">
                        {trade.amount.toFixed(2)} FATHOM @ ${trade.entryPrice.toFixed(4)}
                    </p>
                    <p className="text-[10px] text-gray-600 mt-1">Entry: {holdTimeDisplay} ago</p>
                </div>
                <div className="text-right">
                    <p className={`text-sm font-bold ${isProfitable ? 'text-green-400' : 'text-red-400'}`}>
                        {isProfitable ? '+' : ''}${pnl.toFixed(2)}
                    </p>
                    <p className={`text-xs font-mono ${isProfitable ? 'text-green-400' : 'text-red-400'}`}>
                        {isProfitable ? '+' : ''}{pnlPercent.toFixed(2)}%
                    </p>
                </div>
            </div>
        </div>
    );
}
