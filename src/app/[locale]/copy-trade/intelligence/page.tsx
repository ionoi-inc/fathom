"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import AgentTabs from "@/components/agents/AgentTabs";
import { useState, useEffect } from "react";
import { API_BASE_URL } from "@/lib/constants";
import Link from "next/link";

interface CopyTradeOpportunity {
    tokenAddress: string;
    tokenSymbol: string;
    confidenceScore: number;
    reasons: string[];
    sentimentSignals: {
        users: string[];
        averageSentiment: number;
        mentionFrequency: number;
    };
    tradingSignals: {
        users: string[];
        recentBuyVolume: number;
        recentSellVolume: number;
        netFlow: number;
    };
    recommendation: 'STRONG_BUY' | 'BUY' | 'WATCH' | 'AVOID' | 'SELL';
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
    curatorWallet?: string;
    curatorUsername?: string;
}

export default function IntelligenceDashboardPage() {
    const [opportunities, setOpportunities] = useState<CopyTradeOpportunity[]>([]);
    const [loading, setLoading] = useState(true);
    const [minConfidence, setMinConfidence] = useState(70);
    const [maxRisk, setMaxRisk] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('HIGH');

    useEffect(() => {
        fetchOpportunities();
    }, [minConfidence, maxRisk]);

    const fetchOpportunities = async () => {
        setLoading(true);
        try {
            const res = await fetch(
                `${API_BASE_URL}/api/intelligence/opportunities?minConfidence=${minConfidence}&maxRisk=${maxRisk}&limit=20`
            );
            if (res.ok) {
                const data = await res.json();
                setOpportunities(data.opportunities || []);
            } else {
                console.error('Failed to fetch opportunities:', res.statusText);
            }
        } catch (error) {
            console.error('Error fetching opportunities:', error);
        } finally {
            setLoading(false);
        }
    };

    const getRecommendationColor = (rec: string) => {
        switch (rec) {
            case 'STRONG_BUY': return 'text-green-400';
            case 'BUY': return 'text-green-300';
            case 'WATCH': return 'text-yellow-400';
            case 'AVOID': return 'text-orange-400';
            case 'SELL': return 'text-red-400';
            default: return 'text-gray-400';
        }
    };

    const getRiskColor = (risk: string) => {
        switch (risk) {
            case 'LOW': return 'text-green-400';
            case 'MEDIUM': return 'text-yellow-400';
            case 'HIGH': return 'text-red-400';
            default: return 'text-gray-400';
        }
    };

    return (
        <main className="min-h-screen bg-void-black text-white selection:bg-electric-blue selection:text-black font-sans overflow-x-hidden relative">
            <div className="fixed inset-0 z-0 pointer-events-none">
                <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
                <div className="absolute top-0 right-0 w-[50%] h-[50%] bg-purple-900/10 rounded-full blur-[150px]" />
            </div>

            <FloatingHeader />

            <div className="relative z-10 pt-24 px-6 w-full max-w-[1800px] mx-auto flex flex-col gap-8">
                <AgentTabs />

                <div className="flex flex-col md:flex-row justify-between items-end gap-4 border-b border-white/10 pb-6">
                    <div>
                        <h1 className="text-4xl md:text-5xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-electric-blue to-white mb-2">
                            UNIFIED INTELLIGENCE
                        </h1>
                        <p className="text-gray-400 font-mono text-sm">
                            QUANTMUSE // SENTIMENT + TRADING + MARKETS
                        </p>
                    </div>

                    <div className="flex gap-4 items-center">
                        <div className="flex flex-col gap-2">
                            <label className="text-xs font-mono text-gray-500">Min Confidence</label>
                            <input
                                type="number"
                                min="0"
                                max="100"
                                value={minConfidence}
                                onChange={(e) => setMinConfidence(parseInt(e.target.value) || 70)}
                                className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono w-24"
                            />
                        </div>
                        <div className="flex flex-col gap-2">
                            <label className="text-xs font-mono text-gray-500">Max Risk</label>
                            <select
                                value={maxRisk}
                                onChange={(e) => setMaxRisk(e.target.value as 'LOW' | 'MEDIUM' | 'HIGH')}
                                className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono"
                            >
                                <option value="LOW">LOW</option>
                                <option value="MEDIUM">MEDIUM</option>
                                <option value="HIGH">HIGH</option>
                            </select>
                        </div>
                        <button
                            onClick={fetchOpportunities}
                            className="px-4 py-2 bg-electric-blue text-black font-bold rounded font-mono text-xs hover:bg-cyan-400 transition-colors"
                        >
                            REFRESH
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div className="text-center py-20 text-gray-500">Loading opportunities...</div>
                ) : opportunities.length === 0 ? (
                    <div className="py-20 text-center border border-dashed border-white/10 rounded-xl bg-white/5">
                        <p className="text-gray-500 text-sm font-mono tracking-widest uppercase">No Opportunities Found</p>
                        <p className="text-gray-700 text-xs mt-2">Try adjusting filters or add more tracked users</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {opportunities.map((opp, idx) => (
                            <div
                                key={opp.tokenAddress}
                                className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6 relative overflow-hidden group hover:border-white/20 transition-all"
                            >
                                <div className="flex items-center justify-between mb-4">
                                    <div>
                                        <h3 className="text-2xl font-bold text-white mb-1">{opp.tokenSymbol}</h3>
                                        <p className="text-xs font-mono text-gray-500">{opp.tokenAddress.slice(0, 10)}...{opp.tokenAddress.slice(-8)}</p>
                                    </div>
                                    <div className="text-right">
                                        <div className={`text-3xl font-bold ${getRecommendationColor(opp.recommendation)}`}>
                                            {opp.confidenceScore}
                                        </div>
                                        <div className="text-xs font-mono text-gray-500">Confidence</div>
                                    </div>
                                </div>

                                {opp.curatorWallet && (
                                    <div className="mb-4 -mt-2">
                                        <Link href={`/copy-trade/curators?wallet=${opp.curatorWallet}`} className="inline-flex items-center gap-2 px-2 py-1 rounded bg-electric-blue/10 border border-electric-blue/20 hover:bg-electric-blue/20 transition-colors group/curator">
                                            <span className="text-[10px] uppercase font-mono text-electric-blue">Curator Signal</span>
                                            <span className="text-xs font-bold text-white group-hover/curator:underline">
                                                {opp.curatorUsername || `${opp.curatorWallet.slice(0, 6)}...`}
                                            </span>
                                        </Link>
                                    </div>
                                )}

                                <div className="grid grid-cols-2 gap-4 mb-4">
                                    <div className="bg-white/5 p-3 rounded-lg border border-white/10">
                                        <div className="text-xs font-mono text-gray-500 mb-1">Recommendation</div>
                                        <div className={`font-bold ${getRecommendationColor(opp.recommendation)}`}>
                                            {opp.recommendation.replace('_', ' ')}
                                        </div>
                                    </div>
                                    <div className="bg-white/5 p-3 rounded-lg border border-white/10">
                                        <div className="text-xs font-mono text-gray-500 mb-1">Risk Level</div>
                                        <div className={`font-bold ${getRiskColor(opp.riskLevel)}`}>
                                            {opp.riskLevel}
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-3 mb-4">
                                    <div className="bg-white/5 p-3 rounded-lg border border-white/10">
                                        <div className="text-xs font-mono text-gray-500 mb-2">Sentiment Signals</div>
                                        <div className="text-sm">
                                            <div className="flex justify-between mb-1">
                                                <span>Users:</span>
                                                <span className="text-electric-blue">{opp.sentimentSignals.users.length}</span>
                                            </div>
                                            <div className="flex justify-between mb-1">
                                                <span>Avg Sentiment:</span>
                                                <span className="text-electric-blue">{(opp.sentimentSignals.averageSentiment * 100).toFixed(1)}%</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span>Mentions:</span>
                                                <span className="text-electric-blue">{opp.sentimentSignals.mentionFrequency}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-white/5 p-3 rounded-lg border border-white/10">
                                        <div className="text-xs font-mono text-gray-500 mb-2">Trading Signals</div>
                                        <div className="text-sm">
                                            <div className="flex justify-between mb-1">
                                                <span>Users:</span>
                                                <span className="text-electric-blue">{opp.tradingSignals.users.length}</span>
                                            </div>
                                            <div className="flex justify-between mb-1">
                                                <span>Net Flow:</span>
                                                <span className={opp.tradingSignals.netFlow >= 0 ? 'text-green-400' : 'text-red-400'}>
                                                    ${opp.tradingSignals.netFlow.toFixed(0)}
                                                </span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span>Buy Volume:</span>
                                                <span className="text-green-400">${opp.tradingSignals.recentBuyVolume.toFixed(0)}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {opp.reasons.length > 0 && (
                                    <div className="bg-white/5 p-3 rounded-lg border border-white/10">
                                        <div className="text-xs font-mono text-gray-500 mb-2">Key Reasons</div>
                                        <ul className="text-sm space-y-1">
                                            {opp.reasons.map((reason, i) => (
                                                <li key={i} className="text-gray-300">• {reason}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </main>
    );
}

