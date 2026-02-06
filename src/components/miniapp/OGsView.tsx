'use client';

import { useEffect, useState } from 'react';

interface Claimer {
    username: string;
    fid: number | null;
    walletAddress: string;
    claimAmount: number;
    currentBalance: number;
    hasSold: boolean;
    soldAmount: number;
    claimedAt: string;
}

interface Minter {
    username: string;
    fid: number | null;
    walletAddress: string;
    quantity: number;
    mintedAt: string;
    txHash: string;
    totalFathom: number;
    totalUsd: number;
}

type Category = 'claimers' | 'minters' | 'earners';

const CATEGORIES = [
    { id: 'claimers' as Category, label: 'Faucet', emoji: '💧' },
    { id: 'minters' as Category, label: 'Minters', emoji: '🎨' },
    { id: 'earners' as Category, label: 'Earners', emoji: '🏆' },
];

export function OGsView() {
    const [activeCategory, setActiveCategory] = useState<Category>('claimers');

    // Faucet Claimers State
    const [claimers, setClaimers] = useState<Claimer[]>([]);
    const [isLoadingClaimers, setIsLoadingClaimers] = useState(true);
    const [sellersCount, setSellersCount] = useState(0);

    // OG Minters State
    const [minters, setMinters] = useState<Minter[]>([]);
    const [isLoadingMinters, setIsLoadingMinters] = useState(true);

    // Quest Earners State (placeholder for now)
    const [earners, setEarners] = useState<any[]>([]);
    const [isLoadingEarners, setIsLoadingEarners] = useState(false);

    // Fetch Faucet Claimers
    useEffect(() => {
        const fetchClaimers = async () => {
            try {
                setIsLoadingClaimers(true);
                const response = await fetch('/api/faucet/claimers');
                if (response.ok) {
                    const data = await response.json();
                    setClaimers(data.claimers || []);
                    setSellersCount(data.sellers || 0);
                }
            } catch (err) {
                console.error('Error fetching claimers:', err);
            } finally {
                setIsLoadingClaimers(false);
            }
        };
        fetchClaimers();
    }, []);

    // Fetch OG Minters
    useEffect(() => {
        const fetchMinters = async () => {
            try {
                setIsLoadingMinters(true);
                // Assuming there's an API endpoint for minters, or we can create one
                const response = await fetch('/api/nft/minters');
                if (response.ok) {
                    const data = await response.json();
                    setMinters(data.minters || []);
                }
            } catch (err) {
                console.error('Error fetching minters:', err);
                // Mock data for now if API doesn't exist
                setMinters([]);
            } finally {
                setIsLoadingMinters(false);
            }
        };
        fetchMinters();
    }, []);

    return (
        <div className="flex flex-col py-4">
            {/* Header */}
            <div className="text-center mb-4">
                <h1 className="text-2xl font-black text-white uppercase italic tracking-wide">
                    OGs
                </h1>
                <p className="text-xs text-gray-500 font-mono mt-1">
                    Early supporters of the abyss
                </p>
            </div>

            {/* Category Selector - Swipeable Pills */}
            <div className="mb-6">
                <div className="flex gap-2 justify-center overflow-x-auto pb-2 scrollbar-hide">
                    {CATEGORIES.map((cat) => (
                        <button
                            key={cat.id}
                            onClick={() => setActiveCategory(cat.id)}
                            className={`flex-shrink-0 px-4 py-2 rounded-full font-mono text-sm font-bold transition-all duration-300 flex items-center gap-2 ${
                                activeCategory === cat.id
                                    ? 'bg-electric-blue text-black shadow-[0_0_15px_rgba(0,240,255,0.4)]'
                                    : 'bg-white/5 text-gray-400 border border-white/10 hover:bg-white/10'
                            }`}
                        >
                            <span>{cat.emoji}</span>
                            {cat.label}
                        </button>
                    ))}
                </div>

                {/* Dot Indicators */}
                <div className="flex justify-center gap-2 mt-3">
                    {CATEGORIES.map((cat) => (
                        <div
                            key={cat.id}
                            className={`h-1.5 rounded-full transition-all ${
                                activeCategory === cat.id ? 'w-6 bg-electric-blue' : 'w-1.5 bg-white/20'
                            }`}
                        />
                    ))}
                </div>
            </div>

            {/* Content Area */}
            <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-4 shadow-xl">
                {/* Faucet Claimers */}
                {activeCategory === 'claimers' && (
                    <>
                        {sellersCount > 0 && (
                            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg">
                                <div className="flex items-center gap-2 text-red-400 text-sm font-bold">
                                    <span>⚠️</span>
                                    {sellersCount} Seller{sellersCount !== 1 ? 's' : ''} Detected
                                </div>
                            </div>
                        )}

                        {isLoadingClaimers ? (
                            <LoadingState />
                        ) : claimers.length === 0 ? (
                            <EmptyState message="No claimers yet" />
                        ) : (
                            <div className="space-y-2 max-h-[400px] overflow-y-auto">
                                {claimers.map((claimer, index) => (
                                    <ClaimerCard key={claimer.username || index} claimer={claimer} index={index} />
                                ))}
                            </div>
                        )}

                        {claimers.length > 0 && (
                            <div className="mt-4 pt-4 border-t border-white/10 text-center">
                                <div className="text-xs text-gray-400">
                                    {claimers.length} total claimer{claimers.length !== 1 ? 's' : ''}
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* OG Minters */}
                {activeCategory === 'minters' && (
                    <>
                        {isLoadingMinters ? (
                            <LoadingState />
                        ) : minters.length === 0 ? (
                            <EmptyState message="No minters yet" emoji="🎨" />
                        ) : (
                            <div className="space-y-2 max-h-[400px] overflow-y-auto">
                                {minters.map((minter, index) => (
                                    <MinterCard key={minter.walletAddress || index} minter={minter} index={index} />
                                ))}
                            </div>
                        )}

                        {minters.length > 0 && (
                            <div className="mt-4 pt-4 border-t border-white/10 text-center">
                                <div className="text-xs text-gray-400">
                                    {minters.length} OG minter{minters.length !== 1 ? 's' : ''}
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* Quest Earners */}
                {activeCategory === 'earners' && (
                    <>
                        {isLoadingEarners ? (
                            <LoadingState />
                        ) : earners.length === 0 ? (
                            <div className="text-center py-8">
                                <div className="text-4xl mb-3">🏆</div>
                                <div className="text-gray-400 text-sm font-bold mb-1">Coming Soon</div>
                                <div className="text-gray-600 text-xs">
                                    Complete quests to appear here
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-2 max-h-[400px] overflow-y-auto">
                                {earners.map((earner, index) => (
                                    <EarnerCard key={earner.username || index} earner={earner} index={index} />
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

// ============ Sub-Components ============

function LoadingState() {
    return (
        <div className="text-center py-8">
            <div className="text-gray-500 text-sm animate-pulse">Loading...</div>
        </div>
    );
}

function EmptyState({ message, emoji = '🌊' }: { message: string; emoji?: string }) {
    return (
        <div className="text-center py-8">
            <div className="text-3xl mb-2">{emoji}</div>
            <div className="text-gray-500 text-sm">{message}</div>
        </div>
    );
}

function ClaimerCard({ claimer, index }: { claimer: Claimer; index: number }) {
    return (
        <div className={`p-3 rounded-lg border transition-colors ${
            claimer.hasSold
                ? 'bg-red-500/10 border-red-500/30'
                : 'bg-white/5 border-white/5 hover:bg-white/10'
        }`}>
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 flex-1">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                        claimer.hasSold
                            ? 'bg-red-500/20 text-red-400'
                            : 'bg-electric-blue/20 text-electric-blue'
                    }`}>
                        {claimer.hasSold ? '💸' : index + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                            <div className={`text-sm font-bold truncate ${
                                claimer.hasSold ? 'text-red-400 line-through' : 'text-white'
                            }`}>
                                @{claimer.username}
                            </div>
                            {claimer.hasSold && (
                                <span className="text-[8px] bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded uppercase flex-shrink-0">
                                    SOLD
                                </span>
                            )}
                        </div>
                    </div>
                </div>
                <div className="text-[10px] text-gray-500 text-right flex-shrink-0">
                    {new Date(claimer.claimedAt).toLocaleDateString()}
                </div>
            </div>
        </div>
    );
}

function MinterCard({ minter, index }: { minter: Minter; index: number }) {
    return (
        <div className="p-3 rounded-lg border bg-purple-500/10 border-purple-500/30 hover:bg-purple-500/15 transition-colors">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 flex-1">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs bg-purple-500/20 text-purple-400">
                        🎨
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                            @{minter.username || minter.walletAddress?.slice(0, 8) + '...'}
                        </div>
                        {minter.quantity > 1 && (
                            <div className="text-[10px] text-purple-400">
                                Minted {minter.quantity}x
                            </div>
                        )}
                    </div>
                </div>
                <div className="text-[10px] text-gray-500 text-right flex-shrink-0">
                    {minter.mintedAt ? new Date(minter.mintedAt).toLocaleDateString() : 'OG'}
                </div>
            </div>
        </div>
    );
}

function EarnerCard({ earner, index }: { earner: any; index: number }) {
    return (
        <div className="p-3 rounded-lg border bg-orange-500/10 border-orange-500/30 hover:bg-orange-500/15 transition-colors">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3 flex-1">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs bg-orange-500/20 text-orange-400">
                        🏆
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold text-white truncate">
                            @{earner.username}
                        </div>
                        <div className="text-[10px] text-orange-400">
                            {earner.achievement || 'Quest Complete'}
                        </div>
                    </div>
                </div>
                <div className="text-[10px] text-gray-500 text-right flex-shrink-0">
                    {earner.earnedAt ? new Date(earner.earnedAt).toLocaleDateString() : ''}
                </div>
            </div>
        </div>
    );
}
