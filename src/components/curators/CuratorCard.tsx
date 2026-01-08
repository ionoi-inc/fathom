import Link from 'next/link';
import { CuratorProfile } from '@/hooks/useCurators';

interface CuratorCardProps {
    curator: CuratorProfile;
    rank?: number;
    compact?: boolean;
}

export default function CuratorCard({ curator, rank, compact = false }: CuratorCardProps) {
    const isProfitable = curator.totalAlphaGenerated >= 0;

    return (
        <Link
            href={`/copy-trade/curators?wallet=${curator.wallet}`}
            className="block p-4 bg-void-black border border-white/10 hover:border-electric-blue/50 transition-colors group"
        >
            <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                    {rank && (
                        <span className={`font-mono text-lg font-bold ${rank <= 3 ? 'text-electric-blue' : 'text-gray-500'}`}>
                            #{rank}
                        </span>
                    )}
                    <div className="w-10 h-10 bg-gray-800 rounded-full flex items-center justify-center border border-white/10 group-hover:border-electric-blue/30 overflow-hidden">
                        {/* Avatar placeholder - in real app would use PFP */}
                        <span className="text-xs font-mono text-gray-400">
                            {curator.username?.[0]?.toUpperCase() || curator.wallet.slice(0, 2)}
                        </span>
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="font-bold text-sm text-white group-hover:text-electric-blue transition-colors">
                                {curator.username || `${curator.wallet.slice(0, 6)}...${curator.wallet.slice(-4)}`}
                            </h3>
                            {curator.accessTier !== 'BASIC' && (
                                <span className={`text-[10px] px-1.5 py-0.5 border rounded ${curator.accessTier === 'ELITE'
                                        ? 'border-purple-500 text-purple-400'
                                        : 'border-blue-500 text-blue-400'
                                    }`}>
                                    {curator.accessTier}
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-gray-500 font-mono">
                            <span>Score: {curator.reputationScore}</span>
                            <span>•</span>
                            <span>{curator.followers} followers</span>
                        </div>
                    </div>
                </div>

                {!compact && (
                    <div className="text-right">
                        <div className={`font-mono font-bold ${isProfitable ? 'text-green-400' : 'text-red-400'}`}>
                            {isProfitable ? '+' : ''}{curator.totalAlphaGenerated.toFixed(2)} ALPHA
                        </div>
                        <div className="text-xs text-gray-500">
                            {curator.signalsProfitable}/{curator.signalsGenerated} Won
                        </div>
                    </div>
                )}
            </div>
        </Link>
    );
}
