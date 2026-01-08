import { useState } from 'react';
import { CuratorProfile } from "@/hooks/useCurators";
import CuratorCard from "./CuratorCard";

interface CuratorLeaderboardProps {
    curators: CuratorProfile[];
}

export default function CuratorLeaderboard({ curators }: CuratorLeaderboardProps) {
    const [sort, setSort] = useState<'reputation' | 'alpha' | 'followers'>('reputation');
    const [filter, setFilter] = useState('');

    const sortedCurators = [...curators]
        .filter(c =>
            c.username?.toLowerCase().includes(filter.toLowerCase()) ||
            c.wallet.toLowerCase().includes(filter.toLowerCase())
        )
        .sort((a, b) => {
            if (sort === 'reputation') return b.reputationScore - a.reputationScore;
            if (sort === 'alpha') return b.totalAlphaGenerated - a.totalAlphaGenerated;
            if (sort === 'followers') return b.followers - a.followers;
            return 0;
        });

    return (
        <div className="space-y-4">
            <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-bold text-white tracking-tight">Top Curators</h2>

                <div className="flex items-center gap-4">
                    <input
                        type="text"
                        placeholder="Filter by name..."
                        className="bg-void-black border border-white/10 px-3 py-1.5 text-sm text-white focus:border-electric-blue/50 outline-none w-48"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                    />

                    <div className="flex bg-gray-900 border border-white/10 rounded overflow-hidden">
                        <button
                            onClick={() => setSort('reputation')}
                            className={`px-3 py-1.5 text-xs font-mono transition-colors ${sort === 'reputation' ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-white'}`}
                        >
                            SCORE
                        </button>
                        <div className="w-px bg-white/10" />
                        <button
                            onClick={() => setSort('alpha')}
                            className={`px-3 py-1.5 text-xs font-mono transition-colors ${sort === 'alpha' ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-white'}`}
                        >
                            ALPHA
                        </button>
                        <div className="w-px bg-white/10" />
                        <button
                            onClick={() => setSort('followers')}
                            className={`px-3 py-1.5 text-xs font-mono transition-colors ${sort === 'followers' ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-white'}`}
                        >
                            FOLLOWERS
                        </button>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
                {sortedCurators.length > 0 ? (
                    sortedCurators.map((curator, idx) => (
                        <CuratorCard
                            key={curator.wallet}
                            curator={curator}
                            rank={idx + 1}
                        />
                    ))
                ) : (
                    <div className="text-center py-12 text-gray-500 border border-dashed border-white/10">
                        No curators found matching your criteria.
                    </div>
                )}
            </div>
        </div>
    );
}
