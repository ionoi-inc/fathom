'use client';

import { useState, useEffect } from 'react';

interface WalletInfo {
    username: string;
    fid: number;
    wallets: {
        base: string[];
        solana: string[];
    };
    lastUpdated: string;
}

interface SwapActivity {
    id: string;
    timestamp: string;
    trader: string;
    direction: 'BUY' | 'SELL';
    tokenAddress: string;
    tokenSymbol: string;
    amountIn: string;
    amountOut: string;
    dex: string;
    txHash: string;
    copied: boolean;
}

export function SwimActivityFeed() {
    const [walletInfo, setWalletInfo] = useState<WalletInfo | null>(null);
    const [activities, setActivities] = useState<SwapActivity[]>([]);
    const [isLoadingWallets, setIsLoadingWallets] = useState(true);
    const [isLoadingActivity, setIsLoadingActivity] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        loadWallets();
        loadActivities();

        // Refresh activity every 5 seconds
        const interval = setInterval(loadActivities, 5000);
        return () => clearInterval(interval);
    }, []);

    const loadWallets = async () => {
        setIsLoadingWallets(true);
        setError(null);

        try {
            const response = await fetch('/api/swim-tracker/wallets');
            if (response.ok) {
                const data = await response.json();
                setWalletInfo(data);
            } else {
                const errorData = await response.json();
                setError(errorData.error || 'Failed to load wallets');
            }
        } catch (error) {
            console.error('Failed to load wallets:', error);
            setError('Failed to connect to backend');
        } finally {
            setIsLoadingWallets(false);
        }
    };

    const loadActivities = async () => {
        try {
            const response = await fetch('/api/swim-tracker/activity?limit=50');
            if (response.ok) {
                const data = await response.json();
                setActivities(data.activities || []);
            }
        } catch (error) {
            console.error('Failed to load activities:', error);
        } finally {
            setIsLoadingActivity(false);
        }
    };

    const formatTimeAgo = (timestamp: string) => {
        const seconds = Math.floor((Date.now() - new Date(timestamp).getTime()) / 1000);

        if (seconds < 60) return `${seconds}s ago`;
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
        if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
        return `${Math.floor(seconds / 86400)}d ago`;
    };

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        alert('Copied!');
    };

    return (
        <div className="space-y-4 py-4">
            {/* Header */}
            <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-white">
                    🏊 @swim Tracker
                </h2>
                <button
                    onClick={() => {
                        loadWallets();
                        loadActivities();
                    }}
                    className="text-xs px-3 py-1.5 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg transition-colors"
                >
                    Refresh
                </button>
            </div>

            {/* Wallet Discovery Section */}
            <div className="space-y-3">
                <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wide">
                    Monitored Wallets
                </h3>

                {isLoadingWallets ? (
                    <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-4 text-center">
                        <div className="inline-block animate-spin rounded-full h-6 w-6 border-4 border-cyan-500 border-t-transparent"></div>
                        <div className="mt-2 text-sm text-gray-400">Discovering @swim's wallets...</div>
                    </div>
                ) : error ? (
                    <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4">
                        <div className="text-red-400 text-sm">❌ {error}</div>
                        <button
                            onClick={loadWallets}
                            className="mt-2 text-xs px-3 py-1.5 bg-red-600/20 hover:bg-red-600/30 text-red-400 rounded-lg transition-colors"
                        >
                            Retry
                        </button>
                    </div>
                ) : walletInfo ? (
                    <div className="bg-gradient-to-br from-cyan-500/10 to-purple-500/10 border border-cyan-500/30 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between">
                            <div>
                                <div className="text-white font-semibold">@{walletInfo.username}</div>
                                <div className="text-xs text-gray-400">FID: {walletInfo.fid}</div>
                            </div>
                            <div className="text-xs text-gray-500">
                                Updated {formatTimeAgo(walletInfo.lastUpdated)}
                            </div>
                        </div>

                        {/* Base Wallets */}
                        {walletInfo.wallets.base.length > 0 && (
                            <div className="space-y-2">
                                <div className="text-xs font-semibold text-cyan-400 uppercase tracking-wide">
                                    Base Wallets ({walletInfo.wallets.base.length})
                                </div>
                                {walletInfo.wallets.base.map((address, idx) => (
                                    <div
                                        key={idx}
                                        className="flex items-center justify-between bg-gray-800/50 border border-gray-700 rounded-lg p-2"
                                    >
                                        <div>
                                            <div className="text-white font-mono text-sm">
                                                {address.slice(0, 8)}...{address.slice(-6)}
                                            </div>
                                            <a
                                                href={`https://basescan.org/address/${address}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-xs text-cyan-500 hover:text-cyan-400 transition-colors"
                                            >
                                                View on Basescan →
                                            </a>
                                        </div>
                                        <button
                                            onClick={() => copyToClipboard(address)}
                                            className="px-2 py-1 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded text-xs transition-colors"
                                        >
                                            Copy
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Solana Wallets */}
                        {walletInfo.wallets.solana.length > 0 && (
                            <div className="space-y-2">
                                <div className="text-xs font-semibold text-purple-400 uppercase tracking-wide">
                                    Solana Wallets ({walletInfo.wallets.solana.length})
                                </div>
                                {walletInfo.wallets.solana.map((address, idx) => (
                                    <div
                                        key={idx}
                                        className="flex items-center justify-between bg-gray-800/50 border border-gray-700 rounded-lg p-2"
                                    >
                                        <div>
                                            <div className="text-white font-mono text-sm">
                                                {address.slice(0, 8)}...{address.slice(-6)}
                                            </div>
                                            <a
                                                href={`https://solscan.io/account/${address}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-xs text-purple-500 hover:text-purple-400 transition-colors"
                                            >
                                                View on Solscan →
                                            </a>
                                        </div>
                                        <button
                                            onClick={() => copyToClipboard(address)}
                                            className="px-2 py-1 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded text-xs transition-colors"
                                        >
                                            Copy
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}

                        {walletInfo.wallets.base.length === 0 && walletInfo.wallets.solana.length === 0 && (
                            <div className="text-center py-4 text-gray-400 text-sm">
                                No wallets found for @{walletInfo.username}
                            </div>
                        )}
                    </div>
                ) : null}
            </div>

            {/* Activity Feed */}
            <div className="space-y-3">
                <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wide">
                    Recent Activity
                </h3>

                {isLoadingActivity ? (
                    <div className="text-center py-8 text-gray-400 text-sm">
                        <div className="inline-block animate-spin rounded-full h-6 w-6 border-4 border-cyan-500 border-t-transparent"></div>
                        <div className="mt-2">Loading activity...</div>
                    </div>
                ) : activities.length === 0 ? (
                    <div className="text-center py-12 bg-gray-800/30 border border-gray-700 rounded-xl">
                        <div className="text-4xl mb-4">👀</div>
                        <div className="text-gray-400">No activity detected yet</div>
                        <div className="text-sm text-gray-500 mt-2">
                            Monitoring @swim for swaps...
                        </div>
                        <div className="text-xs text-gray-600 mt-4">
                            Note: Activity feed will show real swaps once backend monitoring detects them
                        </div>
                    </div>
                ) : (
                    <div className="space-y-2">
                        {activities.map((activity) => (
                            <div
                                key={activity.id}
                                className={`p-4 rounded-xl border transition-all ${activity.copied
                                        ? 'bg-cyan-500/10 border-cyan-500/50'
                                        : 'bg-gray-800/50 border-gray-700'
                                    }`}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex-1 space-y-2">
                                        <div className="flex items-center gap-2">
                                            <div className={`text-lg ${activity.direction === 'BUY' ? 'text-green-400' : 'text-red-400'
                                                }`}>
                                                {activity.direction === 'BUY' ? '📈' : '📉'}
                                            </div>
                                            <div>
                                                <div className="font-semibold text-white">
                                                    {activity.direction} {activity.tokenSymbol || 'Unknown'}
                                                </div>
                                                <div className="text-xs text-gray-500">
                                                    {formatTimeAgo(activity.timestamp)} • {activity.dex}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4 text-sm">
                                            <div>
                                                <div className="text-gray-500 text-xs">In</div>
                                                <div className="text-white font-mono">{activity.amountIn}</div>
                                            </div>
                                            <div className="text-gray-600">→</div>
                                            <div>
                                                <div className="text-gray-500 text-xs">Out</div>
                                                <div className="text-white font-mono">{activity.amountOut || '—'}</div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 text-xs">
                                            <a
                                                href={`https://basescan.org/tx/${activity.txHash}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-gray-500 hover:text-cyan-400 font-mono transition-colors"
                                            >
                                                {activity.txHash.slice(0, 10)}...{activity.txHash.slice(-8)}
                                            </a>
                                        </div>
                                    </div>

                                    {activity.copied && (
                                        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan-500/20 border border-cyan-500/50 rounded-full">
                                            <div className="w-1.5 h-1.5 bg-cyan-400 rounded-full animate-pulse"></div>
                                            <div className="text-xs font-semibold text-cyan-400">COPIED</div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
