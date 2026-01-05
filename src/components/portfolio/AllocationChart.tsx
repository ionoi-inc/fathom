"use client";

import { TokenAsset } from "@/hooks/usePortfolio";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";

interface AllocationChartProps {
    tokens: TokenAsset[];
    className?: string;
}

const COLORS = ["#00f3ff", "#ff3e00", "#8b5cf6", "#10b981", "#f59e0b", "#ef4444", "#06b6d4"];

export default function AllocationChart({ tokens, className = "" }: AllocationChartProps) {
    // Calculate allocation data from tokens
    // Use token amounts to calculate percentages (normalized)
    // In production, this would use actual USD values from tokens
    const totalAmount = tokens.reduce((sum, token) => sum + token.amount, 0);
    const allocationData = tokens
        .slice(0, 7)
        .filter(token => token.amount > 0)
        .map((token, index) => ({
            name: token.symbol,
            value: totalAmount > 0 ? (token.amount / totalAmount) * 100 : 0,
            color: COLORS[index % COLORS.length],
        }));

    if (tokens.length === 0) {
        return (
            <div className={`bg-white/5 rounded-xl border border-white/10 p-6 backdrop-blur-sm flex flex-col items-center justify-center ${className}`}>
                <h3 className="text-sm font-mono text-gray-400 mb-4 uppercase">TOTAL ALLOCATION</h3>
                <div className="text-gray-500 text-sm font-mono">NO DATA</div>
            </div>
        );
    }

    return (
        <div className={`bg-white/5 rounded-xl border border-white/10 p-6 backdrop-blur-sm flex flex-col ${className}`}>
            <h3 className="text-sm font-mono text-gray-400 mb-4 uppercase">TOTAL ALLOCATION</h3>
            <div className="flex-grow flex items-center justify-center">
                <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                        <Pie
                            data={allocationData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={2}
                            dataKey="value"
                        >
                            {allocationData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                        </Pie>
                        <Tooltip
                            contentStyle={{
                                backgroundColor: "rgba(5, 5, 5, 0.95)",
                                border: "1px solid rgba(255, 255, 255, 0.1)",
                                borderRadius: "8px",
                                color: "#fff",
                                fontFamily: "monospace",
                            }}
                            formatter={(value: any) => [`${Number(value).toFixed(1)}%`, "Allocation"]}
                        />
                        <Legend
                            wrapperStyle={{ fontSize: "12px", fontFamily: "monospace" }}
                            iconType="circle"
                            formatter={(value) => value}
                        />
                    </PieChart>
                </ResponsiveContainer>
            </div>
            <div className="mt-4 flex flex-wrap gap-2 justify-center">
                {allocationData.map((item, index) => (
                    <div key={index} className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="text-xs font-mono text-gray-400">{item.name}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

