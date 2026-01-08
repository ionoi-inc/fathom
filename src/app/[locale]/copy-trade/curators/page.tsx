"use client";

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useCurators, CuratorProfile } from '@/hooks/useCurators';
import FloatingHeader from '@/components/layout/FloatingHeader';
import AgentTabs from '@/components/agents/AgentTabs';
import CuratorLeaderboard from '@/components/curators/CuratorLeaderboard';
import CuratorProfileView from '@/components/curators/CuratorProfileView';
import CuratorStatsWidget from '@/components/curators/CuratorStatsWidget';

export default function CuratorsPage() {
    const searchParams = useSearchParams();
    const walletParam = searchParams.get('wallet');

    const { curators, leaderboard, loading, fetchCuratorProfile } = useCurators();
    const [selectedCurator, setSelectedCurator] = useState<CuratorProfile | null>(null);

    // Initial load handling for query param
    useEffect(() => {
        const loadSelected = async () => {
            if (walletParam) {
                const profile = await fetchCuratorProfile(walletParam);
                if (profile) setSelectedCurator(profile);
            }
        };
        loadSelected();
    }, [walletParam, fetchCuratorProfile]);

    return (
        <main className="min-h-screen bg-void-black text-white selection:bg-electric-blue/30">
            <FloatingHeader />

            <div className="pt-24 px-6 max-w-[1600px] mx-auto pb-20">
                <div className="mb-8">
                    <h1 className="text-4xl font-black mb-2 tracking-tighter shimmer-text">
                        CURATOR SYSTEM
                    </h1>
                    <p className="text-gray-400 font-mono text-sm max-w-2xl">
                        Discover top signal generators, track their performance, and follow their moves.
                        The intelligence network is powered by proven curators.
                    </p>
                </div>

                <AgentTabs />

                {loading ? (
                    <div className="flex items-center justify-center h-64 border border-white/10 rounded-lg">
                        <div className="text-electric-blue font-mono animate-pulse">LOADING CURATOR DATA...</div>
                    </div>
                ) : (
                    <div className="grid grid-cols-12 gap-8">
                        {/* LEFT COLUMN: Leaderboard & Discovery (8 cols) */}
                        <div className="col-span-12 lg:col-span-8">
                            <CuratorLeaderboard curators={curators} />
                        </div>

                        {/* RIGHT COLUMN: Profile & Stats (4 cols) */}
                        <div className="col-span-12 lg:col-span-4 space-y-6">
                            <div className="sticky top-24">
                                {selectedCurator ? (
                                    <CuratorProfileView curator={selectedCurator} />
                                ) : (
                                    <CuratorStatsWidget />
                                )}

                                {!selectedCurator && leaderboard.length > 0 && (
                                    <div className="mt-8 p-6 bg-void-black border border-white/10">
                                        <h3 className="text-sm font-bold text-gray-400 mb-4">Top Performer</h3>
                                        <div
                                            onClick={() => setSelectedCurator(leaderboard[0])}
                                            className="cursor-pointer hover:bg-gray-900/50 transition-colors p-2 -m-2 rounded"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="w-12 h-12 bg-gray-800 rounded-full flex items-center justify-center border border-electric-blue text-electric-blue">
                                                    👑
                                                </div>
                                                <div>
                                                    <div className="font-bold">{leaderboard[0].username || leaderboard[0].wallet.slice(0, 8)}</div>
                                                    <div className="text-xs text-green-400">+{leaderboard[0].totalAlphaGenerated.toFixed(0)} Alpha</div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </main>
    );
}
