"use client";

interface MilestoneProgressProps {
    milestones: {
        current: number;
        next: number;
        progress: number;
    };
}

export default function MilestoneProgress({ milestones }: MilestoneProgressProps) {
    const progressPercentage = Math.min(100, Math.max(0, milestones.progress));

    return (
        <div className="bg-black/40 border border-white/10 p-4 rounded">
            <div className="flex justify-between items-center mb-2">
                <p className="text-sm text-gray-400 uppercase">Milestone Progress</p>
                <p className="text-sm font-bold text-burn-orange">
                    ${milestones.current.toLocaleString()} → ${milestones.next.toLocaleString()}
                </p>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-gray-800 rounded-full h-4 mb-2">
                <div
                    className="bg-gradient-to-r from-burn-orange to-red-500 h-4 rounded-full transition-all duration-300"
                    style={{ width: `${progressPercentage}%` }}
                />
            </div>

            <div className="flex justify-between items-center text-xs text-gray-400">
                <span>{progressPercentage.toFixed(1)}% Complete</span>
                <span>
                    ${(milestones.next - milestones.current).toLocaleString()} to next milestone
                </span>
            </div>

            {milestones.current > 0 && (
                <div className="mt-3 pt-3 border-t border-white/10">
                    <p className="text-xs text-green-400">
                        ✓ Current Milestone: ${milestones.current.toLocaleString()} reached
                    </p>
                </div>
            )}
        </div>
    );
}

