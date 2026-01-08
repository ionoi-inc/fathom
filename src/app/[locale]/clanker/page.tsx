"use client";

import { useEffect, useState } from "react";
import FloatingHeader from "@/components/layout/FloatingHeader";

interface FounderToken {
    address: string;
    name: string;
    symbol: string;
    description: string;
    marketCap: number;
    volume24h: number;
    creatorFees: number;
    score: number;
    retakeWallet?: string;
    developer?: {
        fid: number;
        username: string;
        displayName: string;
        pfpUrl?: string;
        twitterHandle?: string;
        farcasterUrl: string;
        twitterUrl?: string;
    };
    lastUpdated: number;
}

export default function ClankerPage() {
    const [tokens, setTokens] = useState<FounderToken[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [lastRefresh, setLastRefresh] = useState<number>(Date.now());
    const [isCached, setIsCached] = useState(false);

    const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001';

    const fetchFounderTokens = async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await fetch(`${API_BASE_URL}/api/clanker/top-founders?limit=50`);
            const data = await res.json();

            if (res.ok && data.success) {
                setTokens(data.tokens || []);
                setIsCached(data.cached || false);
                setLastRefresh(Date.now());
            } else {
                setError(data.error || 'Failed to fetch founder tokens');
            }
        } catch (e: any) {
            console.error("Failed to fetch founder tokens", e);
            setError('Failed to fetch founder tokens');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchFounderTokens();
        // Poll hourly (3600000ms)
        const interval = setInterval(fetchFounderTokens, 3600000);
        return () => clearInterval(interval);
    }, []);

    const formatCurrency = (value: number) => {
        if (value >= 1000000) {
            return `$${(value / 1000000).toFixed(2)}M`;
        } else if (value >= 1000) {
            return `$${(value / 1000).toFixed(2)}K`;
        }
        return `$${value.toFixed(2)}`;
    };

    const formatTimeAgo = (ms: number) => {
        if (ms < 0) return "NEVER";
        if (ms < 1000) return `${ms}ms`;
        const s = Math.floor(ms / 1000);
        if (s < 60) return `${s}s ago`;
        const m = Math.floor(s / 60);
        if (m < 60) return `${m}m ago`;
        const h = Math.floor(m / 60);
        return `${h}h ago`;
    };

    const getScoreColor = (score: number) => {
        if (score >= 100) return '#FFD700'; // Gold
        if (score >= 50) return '#00FF00'; // Green
        if (score >= 10) return '#FFA500'; // Orange
        return '#666';
    };

    return (
        <div className="min-h-screen bg-black text-white">
            <FloatingHeader />
            <div className="container mx-auto px-4 py-8 pt-24">
                <div className="flex justify-between items-center mb-6">
                    <h1 className="text-3xl font-bold">Clanker Founder Tokens</h1>
                    <div className="flex items-center gap-4">
                        {isCached && (
                            <span className="text-sm text-gray-400">[CACHED]</span>
                        )}
                        <span className="text-sm text-gray-400">
                            Last: {formatTimeAgo(Date.now() - lastRefresh)}
                        </span>
                        <button
                            onClick={fetchFounderTokens}
                            disabled={loading}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded"
                        >
                            {loading ? 'REFRESHING...' : 'REFRESH'}
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="mb-6 p-4 bg-red-900/20 border border-red-500 rounded">
                        <p className="text-red-400">ERROR: {error}</p>
                    </div>
                )}

                {loading && tokens.length === 0 ? (
                    <div className="text-gray-400">LOADING_FOUNDER_TOKENS...</div>
                ) : tokens.length === 0 ? (
                    <div className="text-gray-400">NO_FOUNDER_TOKENS_FOUND</div>
                ) : (
                    <div className="space-y-4">
                        {tokens.map((token) => (
                            <div
                                key={token.address}
                                className="p-6 bg-gray-900 border rounded-lg"
                                style={{
                                    borderColor: getScoreColor(token.score),
                                    boxShadow: token.score >= 50 ? `0 0 10px ${getScoreColor(token.score)}` : 'none'
                                }}
                            >
                                {/* Token Header */}
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-xl font-bold text-blue-400">
                                                {token.name}
                                            </span>
                                            <span className="text-gray-400">
                                                ({token.symbol})
                                            </span>
                                        </div>
                                        <div className="text-sm text-gray-500 font-mono">
                                            {token.address.slice(0, 10)}...{token.address.slice(-8)}
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div
                                            className="text-2xl font-bold"
                                            style={{ color: getScoreColor(token.score) }}
                                        >
                                            SCORE: {token.score.toFixed(2)}
                                        </div>
                                    </div>
                                </div>

                                {/* Metrics */}
                                <div className="grid grid-cols-3 gap-4 mb-4 p-4 bg-gray-800/50 rounded border-l-2 border-blue-500">
                                    <div>
                                        <div className="text-xs text-gray-400 mb-1">MARKET_CAP</div>
                                        <div className="text-lg font-bold text-blue-400">
                                            {formatCurrency(token.marketCap)}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-gray-400 mb-1">VOLUME_24H</div>
                                        <div className="text-lg font-bold text-blue-400">
                                            {formatCurrency(token.volume24h)}
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-xs text-gray-400 mb-1">CREATOR_FEES</div>
                                        <div className="text-lg font-bold text-blue-400">
                                            {formatCurrency(token.creatorFees)}
                                        </div>
                                    </div>
                                </div>

                                {/* Developer Info */}
                                {token.developer && (
                                    <div className="mt-4 p-4 bg-red-900/10 border-l-2 border-red-500 rounded">
                                        <div className="text-sm font-bold text-red-400 mb-3">DEVELOPER</div>
                                        <div className="flex items-center gap-3 mb-3">
                                            {token.developer.pfpUrl && (
                                                <img
                                                    src={token.developer.pfpUrl}
                                                    alt={token.developer.displayName}
                                                    className="w-10 h-10 rounded-full border border-red-500"
                                                />
                                            )}
                                            <div>
                                                <div className="text-blue-400 font-semibold">
                                                    {token.developer.displayName || token.developer.username}
                                                </div>
                                                <div className="text-sm text-gray-400">
                                                    @{token.developer.username}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex gap-2 flex-wrap">
                                            <a
                                                href={token.developer.farcasterUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="px-3 py-1 bg-purple-600 hover:bg-purple-700 text-white text-xs rounded"
                                            >
                                                FARCASTER
                                            </a>
                                            {token.developer.twitterUrl && (
                                                <a
                                                    href={token.developer.twitterUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-xs rounded"
                                                >
                                                    X / TWITTER
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* Clanker Link */}
                                <div className="mt-4 text-right">
                                    <a
                                        href={`https://clanker.world/clanker/${token.address}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-sm text-gray-400 hover:text-gray-300"
                                    >
                                        VIEW_ON_CLANKER →
                                    </a>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

