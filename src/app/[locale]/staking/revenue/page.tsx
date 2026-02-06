"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import { useTranslations } from "next-intl";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";

interface McapStatus {
    currentMcap: number;
    tier: 'inactive' | 'tier1' | 'tier2' | 'tier3';
    sharePercentage: number;
    burnEnabled: boolean;
    stakingEnabled: boolean;
    lastChecked: number;
    nextThreshold?: {
        target: number;
        remaining: number;
    };
}

interface ThresholdStatus {
    mcap: McapStatus;
    scheduler: any;
    thresholds: {
        tier1: number;
        tier2: number;
        tier3: number;
    };
    distribution: {
        burnEnabled: boolean;
        stakingEnabled: boolean;
        burnPercentage: number;
        stakingPercentage: number;
        treasuryPercentage: number;
    };
}

export default function RevenueStatusPage() {
    const t = useTranslations("HomePage");
    const [status, setStatus] = useState<ThresholdStatus | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchStatus = async () => {
        try {
            const response = await fetch('/api/fee-claim/threshold-status');
            if (!response.ok) throw new Error('Failed to fetch status');
            const data = await response.json();
            setStatus(data);
            setError(null);
        } catch (err: any) {
            setError(err.message);
            console.error('Error fetching status:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchStatus();
        // Poll every 15 seconds
        const interval = setInterval(fetchStatus, 15000);
        return () => clearInterval(interval);
    }, []);

    const mcapTiers = [
        { label: "Tier 1", threshold: 25000, share: "16.67%", color: "text-blue-400", bgColor: "bg-blue-500/10", borderColor: "border-blue-500/30" },
        { label: "Tier 2", threshold: 50000, share: "20%", color: "text-purple-400", bgColor: "bg-purple-500/10", borderColor: "border-purple-500/30" },
        { label: "Tier 3", threshold: 100000, share: "33.33%", color: "text-biolum-cyan", bgColor: "bg-cyan-500/10", borderColor: "border-cyan-500/30" },
    ];

    const getTierInfo = (tier: string) => {
        switch (tier) {
            case 'tier1': return mcapTiers[0];
            case 'tier2': return mcapTiers[1];
            case 'tier3': return mcapTiers[2];
            default: return { label: "Inactive", threshold: 0, share: "0%", color: "text-gray-500", bgColor: "bg-gray-500/10", borderColor: "border-gray-500/30" };
        }
    };

    if (loading) {
        return (
            <main className="min-h-screen bg-void-black text-white relative overflow-hidden font-sans">
                <FloatingHeader />
                <div className="pt-32 px-6 max-w-7xl mx-auto pb-20 flex items-center justify-center">
                    <div className="animate-spin w-8 h-8 border-4 border-biolum-cyan border-t-transparent rounded-full" />
                </div>
            </main>
        );
    }

    if (error || !status) {
        return (
            <main className="min-h-screen bg-void-black text-white relative overflow-hidden font-sans">
                <FloatingHeader />
                <div className="pt-32 px-6 max-w-7xl mx-auto pb-20">
                    <div className="text-center text-red-400">
                        <p>Error loading status: {error || 'Unknown error'}</p>
                    </div>
                </div>
            </main>
        );
    }

    const { mcap, distribution } = status;
    const currentTier = getTierInfo(mcap.tier);
    const progressPercent = Math.min((mcap.currentMcap / 100000) * 100, 100);

    return (
        <main className="min-h-screen bg-void-black text-white relative overflow-hidden font-sans">
            {/* Background Ambience */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-blue-900/20 via-void-black to-void-black -z-10" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,_var(--tw-gradient-stops))] from-biolum-cyan/5 via-transparent to-transparent -z-10" />

            <FloatingHeader />

            <div className="pt-32 px-6 max-w-7xl mx-auto pb-20">
                {/* Header */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mb-12"
                >
                    <h1 className="text-5xl md:text-7xl font-bold tracking-tighter mb-4">
                        REVENUE <span className="text-biolum-cyan">STATUS</span>
                    </h1>
                    <p className="text-gray-400 font-mono text-lg max-w-2xl">
                        Monitor MCAP thresholds and fee distribution status. Burn and staking distributions are enabled when MCAP reaches $25,000+.
                    </p>
                </motion.div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* MCAP Status Card */}
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="glass-panel p-8 rounded-2xl border-white/10"
                    >
                        <h3 className="text-2xl font-bold mb-6 flex items-center gap-3">
                            <span className={`w-2 h-2 rounded-full ${mcap.burnEnabled ? 'bg-biolum-cyan animate-pulse' : 'bg-gray-500'}`} />
                            MARKET CAP STATUS
                        </h3>

                        <div className="space-y-6">
                            {/* Current MCAP */}
                            <div className="p-4 rounded-xl bg-white/5 border border-white/5">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="text-xs text-gray-500 font-mono">Current Market Cap</span>
                                    <span className="text-2xl font-bold text-white">${mcap.currentMcap.toLocaleString()}</span>
                                </div>
                                <div className="w-full h-2 bg-void-black rounded-full overflow-hidden mt-3">
                                    <motion.div
                                        initial={{ width: 0 }}
                                        animate={{ width: `${progressPercent}%` }}
                                        className="h-full bg-biolum-cyan shadow-[0_0_10px_rgba(0,217,255,0.5)]"
                                    />
                                </div>
                                <div className="flex justify-between text-[10px] font-mono text-gray-500 mt-1">
                                    <span>$0</span>
                                    <span>$100K</span>
                                </div>
                            </div>

                            {/* Current Tier */}
                            <div className={`p-4 rounded-xl ${currentTier.bgColor} border ${currentTier.borderColor}`}>
                                <div className="flex justify-between items-center">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-1.5 h-1.5 rounded-full ${currentTier.bgColor.replace('/10', '')}`} />
                                        <span className={`text-sm font-bold ${currentTier.color}`}>{currentTier.label}</span>
                                    </div>
                                    <span className={`text-lg font-bold ${currentTier.color}`}>{currentTier.share} SHARE</span>
                                </div>
                            </div>

                            {/* Next Threshold */}
                            {mcap.nextThreshold && (
                                <div className="p-4 rounded-xl bg-white/5 border border-white/5">
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-xs text-gray-500 font-mono">Next Threshold</span>
                                        <span className="text-sm font-bold text-white">${mcap.nextThreshold.target.toLocaleString()}</span>
                                    </div>
                                    <div className="text-xs text-gray-400 font-mono">
                                        ${mcap.nextThreshold.remaining.toLocaleString()} remaining
                                    </div>
                                </div>
                            )}

                            {/* Last Checked */}
                            <div className="text-xs text-gray-500 font-mono">
                                Last checked: {new Date(mcap.lastChecked).toLocaleString()}
                            </div>
                        </div>
                    </motion.div>

                    {/* Distribution Status Card */}
                    <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="glass-panel p-8 rounded-2xl border-white/10"
                    >
                        <h3 className="text-2xl font-bold mb-6 flex items-center gap-3">
                            <span className="w-2 h-2 rounded-full bg-biolum-green animate-pulse" />
                            DISTRIBUTION STATUS
                        </h3>

                        <div className="space-y-6">
                            {/* Burn Status */}
                            <div className={`p-4 rounded-xl border ${distribution.burnEnabled ? 'bg-red-500/10 border-red-500/30' : 'bg-gray-500/10 border-gray-500/30'}`}>
                                <div className="flex justify-between items-center mb-2">
                                    <div className="flex items-center gap-3">
                                        <span className={`w-2 h-2 rounded-full ${distribution.burnEnabled ? 'bg-red-500 animate-pulse' : 'bg-gray-500'}`} />
                                        <span className="font-bold">Burn Distribution</span>
                                    </div>
                                    <span className={`text-sm font-bold ${distribution.burnEnabled ? 'text-red-400' : 'text-gray-500'}`}>
                                        {distribution.burnEnabled ? 'ENABLED' : 'DISABLED'}
                                    </span>
                                </div>
                                <div className="text-xs text-gray-400 font-mono">
                                    {distribution.burnPercentage}% of LP fees
                                </div>
                            </div>

                            {/* Staking Status */}
                            <div className={`p-4 rounded-xl border ${distribution.stakingEnabled ? 'bg-purple-500/10 border-purple-500/30' : 'bg-gray-500/10 border-gray-500/30'}`}>
                                <div className="flex justify-between items-center mb-2">
                                    <div className="flex items-center gap-3">
                                        <span className={`w-2 h-2 rounded-full ${distribution.stakingEnabled ? 'bg-purple-500 animate-pulse' : 'bg-gray-500'}`} />
                                        <span className="font-bold">Staking Distribution</span>
                                    </div>
                                    <span className={`text-sm font-bold ${distribution.stakingEnabled ? 'text-purple-400' : 'text-gray-500'}`}>
                                        {distribution.stakingEnabled ? 'ENABLED' : 'DISABLED'}
                                    </span>
                                </div>
                                <div className="text-xs text-gray-400 font-mono">
                                    {distribution.stakingPercentage}% of LP fees
                                </div>
                            </div>

                            {/* Treasury Status */}
                            <div className="p-4 rounded-xl bg-white/5 border border-white/5">
                                <div className="flex justify-between items-center mb-2">
                                    <span className="font-bold">Treasury</span>
                                    <span className="text-sm font-bold text-white">ALWAYS ACTIVE</span>
                                </div>
                                <div className="text-xs text-gray-400 font-mono">
                                    {distribution.treasuryPercentage}% of LP fees
                                </div>
                            </div>

                            {/* Distribution Split */}
                            <div className="p-4 rounded-xl bg-white/5 border border-white/5">
                                <div className="text-xs text-gray-500 font-mono mb-3">CURRENT SPLIT</div>
                                <div className="space-y-2">
                                    <div className="flex justify-between">
                                        <span className="text-sm">Burn</span>
                                        <span className="text-sm font-bold">{distribution.burnPercentage}%</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-sm">Staking</span>
                                        <span className="text-sm font-bold">{distribution.stakingPercentage}%</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-sm">Treasury</span>
                                        <span className="text-sm font-bold">{distribution.treasuryPercentage}%</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    {/* Tier Progression */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="lg:col-span-2 glass-panel p-8 rounded-2xl border-white/10"
                    >
                        <h3 className="text-xl font-bold mb-6">REVENUE SHARING TIERS</h3>
                        <div className="space-y-3">
                            {mcapTiers.map((tier, idx) => {
                                const isActive = mcap.currentMcap >= tier.threshold;
                                return (
                                    <div
                                        key={idx}
                                        className={`flex items-center justify-between p-4 rounded-lg border transition-all ${
                                            isActive
                                                ? `${tier.bgColor} ${tier.borderColor}`
                                                : 'bg-transparent border-white/5 opacity-40'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`w-1.5 h-1.5 rounded-full ${isActive ? tier.bgColor.replace('/10', '') : 'bg-gray-700'}`} />
                                            <span className={`text-sm font-bold ${isActive ? 'text-white' : 'text-gray-500'}`}>
                                                {tier.label}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-4 text-right">
                                            <span className="text-[10px] font-mono text-gray-500">
                                                ${tier.threshold.toLocaleString()}+
                                            </span>
                                            <span className={`text-sm font-bold ${isActive ? tier.color : 'text-gray-600'}`}>
                                                {tier.share} SHARE
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </motion.div>
                </div>
            </div>
        </main>
    );
}
