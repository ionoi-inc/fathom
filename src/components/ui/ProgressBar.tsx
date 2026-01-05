"use client";

interface ProgressBarProps {
    value: number; // 0-100
    color?: "blue" | "green" | "red";
    className?: string;
}

export default function ProgressBar({ value, color = "blue", className = "" }: ProgressBarProps) {
    const colorClasses = {
        blue: "bg-electric-blue",
        green: "bg-green-500",
        red: "bg-red-500",
    };

    const clampedValue = Math.min(100, Math.max(0, value));

    return (
        <div className={`w-full h-1.5 bg-white/10 rounded-full overflow-hidden ${className}`}>
            <div
                className={`h-full ${colorClasses[color]} transition-all duration-500 ease-out`}
                style={{ width: `${clampedValue}%` }}
            />
        </div>
    );
}

