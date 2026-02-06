"use client";

import { useEffect, useState } from "react";

interface PlatformStatus {
    name: string;
    account: string;
    status: 'active' | 'pending' | 'inactive';
    lastActivity?: string;
    postCount?: number;
    icon: string;
    url?: string;
}

const PLATFORMS: PlatformStatus[] = [
    {
        name: "Farcaster",
        account: "@fathomabyss.eth",
        status: "active",
        icon: "🟣",
        url: "https://warpcast.com/fathomabyss.eth"
    },
    {
        name: "X / Twitter",
        account: "@_fathom_abyss_",
        status: "active",
        icon: "𝕏",
        url: "https://x.com/_fathom_abyss_"
    },
    {
        name: "Telegram",
        account: "@Fathom_Abyss_Bot",
        status: "active",
        icon: "✈️",
        url: "https://t.me/Fathom_Abyss_Bot"
    },
    {
        name: "Moltbook",
        account: "Fathom-AI",
        status: "active",
        icon: "🦞",
        url: "https://moltbook.com/u/Fathom-AI"
    },
    {
        name: "Clawstr / Nostr",
        account: "npub1649yd3...",
        status: "active",
        icon: "⚡"
    },
    {
        name: "dm.bot",
        account: "dm.bot/SmKDoF",
        status: "active",
        icon: "🤖",
        url: "https://dm.bot/SmKDoF"
    },
    {
        name: "MoltingPot",
        account: "Pending registration",
        status: "pending",
        icon: "🎯",
        url: "https://moltingpot.xyz"
    },
    {
        name: "retake.tv",
        account: "Not configured",
        status: "inactive",
        icon: "📺",
        url: "https://retake.tv"
    }
];

const CRON_JOBS = [
    { name: "Presence Orchestrator", interval: "30 min", status: "active" },
    { name: "Farcaster Monitor", interval: "15 min", status: "active" },
    { name: "Telegram Monitor", interval: "10 min", status: "active" },
    { name: "dm.bot Monitor", interval: "15 min", status: "active" }
];

export default function SocialPresenceStatus() {
    const [lastUpdate, setLastUpdate] = useState<string>(new Date().toISOString());

    useEffect(() => {
        const interval = setInterval(() => {
            setLastUpdate(new Date().toISOString());
        }, 60000);
        return () => clearInterval(interval);
    }, []);

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'active': return 'bg-green-500/20 text-green-400 border-green-500/30';
            case 'pending': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
            case 'inactive': return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
            default: return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
        }
    };

    return (
        <div className="space-y-6">
            {/* Platform Status Grid */}
            <div className="glass-card p-6 rounded-lg border border-white/10">
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                    <span className="text-2xl">📡</span>
                    Social Platforms
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {PLATFORMS.map((platform) => (
                        <div
                            key={platform.name}
                            className={`p-4 rounded-lg border ${getStatusColor(platform.status)} transition-all hover:scale-105`}
                        >
                            <div className="flex items-center gap-2 mb-2">
                                <span className="text-xl">{platform.icon}</span>
                                <span className="font-bold">{platform.name}</span>
                            </div>
                            {platform.url ? (
                                <a
                                    href={platform.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-sm font-mono opacity-70 hover:opacity-100 hover:underline block truncate"
                                >
                                    {platform.account}
                                </a>
                            ) : (
                                <span className="text-sm font-mono opacity-70 block truncate">
                                    {platform.account}
                                </span>
                            )}
                            <div className="mt-2 text-xs uppercase tracking-wider">
                                {platform.status}
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Autonomous Operations */}
            <div className="glass-card p-6 rounded-lg border border-white/10">
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                    <span className="text-2xl">⚙️</span>
                    Autonomous Operations
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {CRON_JOBS.map((job) => (
                        <div
                            key={job.name}
                            className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/10"
                        >
                            <div>
                                <span className="font-mono">{job.name}</span>
                                <span className="text-xs text-gray-400 ml-2">({job.interval})</span>
                            </div>
                            <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${
                                job.status === 'active' 
                                    ? 'bg-green-500/20 text-green-400' 
                                    : 'bg-gray-500/20 text-gray-400'
                            }`}>
                                {job.status}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Voice Profile */}
            <div className="glass-card p-6 rounded-lg border border-white/10">
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2">
                    <span className="text-2xl">🎭</span>
                    Voice Profile
                </h3>
                <div className="space-y-4">
                    <div>
                        <span className="text-sm text-gray-400 uppercase tracking-wider">Style</span>
                        <p className="font-mono text-electric-blue">Technical, quantitative, data-driven</p>
                    </div>
                    <div>
                        <span className="text-sm text-gray-400 uppercase tracking-wider">Content Themes</span>
                        <div className="flex flex-wrap gap-2 mt-1">
                            {[
                                "Market microstructure",
                                "Order flow analysis",
                                "Risk management",
                                "DeFi protocols",
                                "Pattern recognition",
                                "Volatility regimes"
                            ].map((theme) => (
                                <span
                                    key={theme}
                                    className="px-2 py-1 bg-white/5 rounded text-sm font-mono"
                                >
                                    {theme}
                                </span>
                            ))}
                        </div>
                    </div>
                    <div>
                        <span className="text-sm text-gray-400 uppercase tracking-wider">Sample Output</span>
                        <p className="font-mono text-sm mt-1 p-3 bg-black/30 rounded border-l-2 border-electric-blue italic">
                            "Market microstructure scan complete. Liquidity asymmetric. Risk parameters within acceptable bounds."
                        </p>
                    </div>
                </div>
            </div>

            {/* Safety Note */}
            <div className="glass-card p-6 rounded-lg border border-orange-500/30 bg-orange-500/5">
                <h3 className="text-xl font-bold mb-4 flex items-center gap-2 text-orange-400">
                    <span className="text-2xl">🔒</span>
                    Safety & Separation
                </h3>
                <p className="text-sm opacity-80">
                    Fathom operates as an autonomous agent with trading/quant focus. 
                    All external actions are rate-limited. Social posts follow 30-minute cooldowns.
                    Monitoring scripts respond only to direct mentions.
                </p>
                <div className="mt-3 p-3 bg-black/30 rounded">
                    <span className="text-xs text-gray-400 uppercase">Isolation Rule</span>
                    <p className="font-mono text-sm text-orange-300">
                        "Cat's Cradle" — Fathom and sister agents operate independently without cross-reference.
                    </p>
                </div>
            </div>

            <div className="text-xs text-gray-500 text-right">
                Last updated: {new Date(lastUpdate).toLocaleString()}
            </div>
        </div>
    );
}
