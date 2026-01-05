"use client";

interface StatCardProps {
    label: string;
    value: string | number;
    change?: {
        value: number;
        percentage: number;
    };
    className?: string;
}

export default function StatCard({ label, value, change, className = "" }: StatCardProps) {
    const isPositive = change && change.value >= 0;
    const changeColor = isPositive ? "text-green-500" : "text-red-500";

    return (
        <div className={`text-center ${className}`}>
            <div className="text-xs text-gray-500 uppercase font-mono mb-1">{label}</div>
            <div className="text-xl font-bold font-mono">{value}</div>
            {change && (
                <div className={`text-xs font-mono mt-1 ${changeColor}`}>
                    {isPositive ? "+" : ""}{change.value.toFixed(2)} ({change.percentage >= 0 ? "+" : ""}{change.percentage.toFixed(2)}%)
                </div>
            )}
        </div>
    );
}

