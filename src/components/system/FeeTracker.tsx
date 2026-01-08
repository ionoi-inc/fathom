"use client";

import { useEffect, useState } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import MilestoneProgress from "./MilestoneProgress";

interface FeeData {
    totalFees: number;
    copyTradingFees: number;
    agentTradingFees: number;
    nftSalesFees: number;
    history: Array<{
        timestamp: number;
        total: number;
        copyTrading: number;
        agent: number;
        nftSales: number;
    }>;
    milestones: {
        current: number;
        next: number;
        progress: number;
    };
    purchasingPower: number;
    lastUpdated: number;
}

export default function FeeTracker() {
    const [feeData, setFeeData] = useState<FeeData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchFees = async () => {
            try {
                const response = await fetch('/api/fees');
                if (response.ok) {
                    const data = await response.json();
                    setFeeData(data);
                } else {
                    console.error("Failed to fetch fees:", response.status);
                }
            } catch (error) {
                console.error("Failed to fetch fees:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchFees();
        const interval = setInterval(fetchFees, 300000); // Poll every 5 minutes

        return () => clearInterval(interval);
    }, []);

    if (loading) {
        return (
            <div className="bg-gradient-to-br from-burn-orange/10 to-red-500/10 border border-burn-orange/30 p-6 rounded-lg">
                <div className="text-center py-8">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-burn-orange"></div>
                </div>
            </div>
        );
    }

    if (!feeData) {
        return (
            <div className="bg-gradient-to-br from-burn-orange/10 to-red-500/10 border border-burn-orange/30 p-6 rounded-lg">
                <p className="text-gray-400">No fee data available</p>
            </div>
        );
    }

    // Prepare chart data (last 30 entries or all if less)
    const chartData = (feeData.history ?? []).slice(-30).map(entry => ({
        time: new Date(entry.timestamp ?? 0).toLocaleDateString(),
        total: entry.total ?? 0,
        copyTrading: entry.copyTrading ?? 0,
        agent: entry.agent ?? 0,
        nftSales: entry.nftSales ?? 0
    }));

    // Pie chart data
    const pieData = [
        { name: 'Copy Trading', value: feeData.copyTradingFees ?? 0 },
        { name: 'Agent Trading', value: feeData.agentTradingFees ?? 0 },
        { name: 'NFT Sales', value: feeData.nftSalesFees ?? 0 }
    ].filter(item => item.value > 0);

    const COLORS = ['#00f3ff', '#10b981', '#a855f7'];

    return (
        <div className="bg-gradient-to-br from-burn-orange/10 to-red-500/10 border border-burn-orange/30 p-6 rounded-lg">
            <h2 className="text-2xl font-bold text-burn-orange mb-6">FEE TRACKER</h2>

            {/* Total Fees */}
            <div className="mb-6">
                <div className="bg-black/40 border border-white/10 p-4 rounded mb-4">
                    <p className="text-sm text-gray-400 uppercase mb-2">Total Accumulated Fees</p>
                    <p className="text-4xl font-bold text-burn-orange">${(feeData.totalFees ?? 0).toFixed(2)}</p>
                    <p className="text-xs text-gray-400 mt-2">
                        Purchasing Power: ${(feeData.purchasingPower ?? 0).toFixed(2)}
                    </p>
                </div>

                {/* Milestone Progress */}
                <MilestoneProgress milestones={{
                    current: feeData.milestones?.current ?? 0,
                    next: feeData.milestones?.next ?? 0,
                    progress: feeData.milestones?.progress ?? 0
                }} />
            </div>

            {/* Fee Breakdown */}
            <div className="mb-6">
                <h3 className="text-lg font-semibold text-white mb-4">FEE BREAKDOWN</h3>
                {pieData.length > 0 ? (
                    <div className="h-48">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={pieData}
                                    cx="50%"
                                    cy="50%"
                                    labelLine={false}
                                    label={(props: any) => `${props.name}: ${(props.percent * 100).toFixed(0)}%`}
                                    outerRadius={80}
                                    fill="#8884d8"
                                    dataKey="value"
                                >
                                    {pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                    ))}
                                </Pie>
                                <Tooltip formatter={(value: any) => `$${Number(value).toFixed(2)}`} />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                ) : (
                    <div className="bg-black/40 border border-white/10 p-4 rounded">
                        <p className="text-sm text-gray-400">No fees accumulated yet</p>
                    </div>
                )}

                {/* Fee Sources List */}
                <div className="mt-4 space-y-2">
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-400">Copy Trading:</span>
                        <span className="text-electric-blue font-bold">${(feeData.copyTradingFees ?? 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-400">Agent Trading:</span>
                        <span className="text-green-400 font-bold">${(feeData.agentTradingFees ?? 0).toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center text-sm">
                        <span className="text-gray-400">NFT Sales:</span>
                        <span className="text-purple-400 font-bold">${(feeData.nftSalesFees ?? 0).toFixed(2)}</span>
                    </div>
                </div>
            </div>

            {/* Fee History Chart */}
            {chartData.length > 0 && (
                <div className="mt-6">
                    <h3 className="text-lg font-semibold text-white mb-4">FEE HISTORY</h3>
                    <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                                <XAxis dataKey="time" stroke="#666" />
                                <YAxis stroke="#666" />
                                <Tooltip
                                    formatter={(value: any) => `$${Number(value).toFixed(2)}`}
                                    contentStyle={{ backgroundColor: '#1a1a1a', border: '1px solid #333' }}
                                />
                                <Line type="monotone" dataKey="total" stroke="#f59e0b" strokeWidth={2} />
                                <Line type="monotone" dataKey="copyTrading" stroke="#00f3ff" strokeWidth={1} />
                                <Line type="monotone" dataKey="agent" stroke="#10b981" strokeWidth={1} />
                                <Line type="monotone" dataKey="nftSales" stroke="#a855f7" strokeWidth={1} />
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            )}
        </div>
    );
}

