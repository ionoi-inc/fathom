import { CuratorProfile } from "@/hooks/useCurators";

interface CuratorStatsWidgetProps {
    curator?: CuratorProfile;
}

export default function CuratorStatsWidget({ curator }: CuratorStatsWidgetProps) {
    if (!curator) {
        return (
            <div className="bg-void-black border border-white/10 p-6 flex flex-col items-center justify-center text-center h-64">
                <div className="text-gray-500 mb-2">No Curator Selected</div>
                <div className="text-sm text-gray-600">Select a curator from the list to view stats</div>
            </div>
        );
    }

    const winRate = curator.signalsGenerated > 0
        ? ((curator.signalsProfitable / curator.signalsGenerated) * 100).toFixed(1)
        : "0.0";

    return (
        <div className="bg-void-black border border-white/10 p-6 space-y-6">
            <div className="flex items-center gap-4 border-b border-white/10 pb-6">
                <div className="w-16 h-16 bg-gray-800 rounded-full flex items-center justify-center border-2 border-electric-blue/30 text-2xl font-mono text-gray-400">
                    {curator.username?.[0]?.toUpperCase() || curator.wallet.slice(0, 2)}
                </div>
                <div>
                    <h2 className="text-xl font-bold text-white mb-1">
                        {curator.username || `${curator.wallet.slice(0, 6)}...${curator.wallet.slice(-4)}`}
                    </h2>
                    <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 text-xs rounded border ${curator.accessTier === 'ELITE'
                                ? 'border-purple-500 text-purple-400 bg-purple-500/10'
                                : curator.accessTier === 'PREMIUM'
                                    ? 'border-blue-500 text-blue-400 bg-blue-500/10'
                                    : 'border-gray-500 text-gray-400 bg-gray-500/10'
                            }`}>
                            {curator.accessTier}
                        </span>
                        <span className="text-xs text-gray-500 font-mono">
                            Score: {curator.reputationScore}
                        </span>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-900/50 p-3 rounded border border-white/5">
                    <div className="text-xs text-gray-500 mb-1">Win Rate</div>
                    <div className="text-lg font-mono text-electric-blue">{winRate}%</div>
                </div>
                <div className="bg-gray-900/50 p-3 rounded border border-white/5">
                    <div className="text-xs text-gray-500 mb-1">Total Signals</div>
                    <div className="text-lg font-mono text-white">{curator.signalsGenerated}</div>
                </div>
                <div className="bg-gray-900/50 p-3 rounded border border-white/5">
                    <div className="text-xs text-gray-500 mb-1">Net Alpha</div>
                    <div className={`text-lg font-mono ${curator.totalAlphaGenerated >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        {curator.totalAlphaGenerated >= 0 ? '+' : ''}{curator.totalAlphaGenerated.toFixed(2)}
                    </div>
                </div>
                <div className="bg-gray-900/50 p-3 rounded border border-white/5">
                    <div className="text-xs text-gray-500 mb-1">Followers</div>
                    <div className="text-lg font-mono text-white">{curator.followers}</div>
                </div>
            </div>

            <div>
                <h3 className="text-sm font-bold text-gray-400 mb-3 border-b border-white/5 pb-2">Reputation Breakdown</h3>
                <div className="space-y-2">
                    {/* Mock breakdown - in real app would come from backend details */}
                    <div className="flex justify-between text-xs">
                        <span className="text-gray-500">Performance</span>
                        <span className="text-electric-blue">Excellent</span>
                    </div>
                    <div className="flex justify-between text-xs">
                        <span className="text-gray-500">Consistency</span>
                        <span className="text-green-400">High</span>
                    </div>
                    <div className="flex justify-between text-xs">
                        <span className="text-gray-500">Capital at Risk</span>
                        <span className="text-white">{(curator.fathomBalance / 1000).toFixed(1)}k FATHOM</span>
                    </div>
                </div>
            </div>

            <button className="w-full py-3 bg-electric-blue/10 hover:bg-electric-blue/20 text-electric-blue border border-electric-blue/50 rounded transition-colors font-mono text-sm">
                FOLLOW SIGNAL STREAM
            </button>
        </div>
    );
}
