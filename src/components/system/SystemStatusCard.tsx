"use client";

import { useState, useEffect } from "react";

interface SystemStatus {
    online: boolean;
    latency: number;
    activeAgents: number;
    services: {
        discord: { active: boolean; configured: boolean };
        farcaster: { active: boolean; configured: boolean };
        monitoring: { active: boolean; targets: number };
        copyTrading: { active: boolean; enabled: boolean };
    };
    targets: number;
    uptime: number;
    timestamp: number;
}

interface SystemStatusCardProps {
    status: SystemStatus | null;
}

export default function SystemStatusCard({ status }: SystemStatusCardProps) {
    const [isLocal, setIsLocal] = useState(false);

    useEffect(() => {
        // Check if we're on localhost
        setIsLocal(
            typeof window !== 'undefined' &&
            (window.location.hostname === 'localhost' ||
             window.location.hostname === '127.0.0.1' ||
             window.location.hostname.includes('ngrok') ||
             window.location.hostname.includes('local'))
        );
    }, []);
    if (!status) {
        return (
            <div className="bg-gradient-to-br from-electric-blue/10 to-purple-500/10 border border-electric-blue/30 p-6 rounded-lg">
                <p className="text-gray-400">No status data available</p>
            </div>
        );
    }

    const formatUptime = (ms: number) => {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        const days = Math.floor(hours / 24);

        if (days > 0) return `${days}d ${hours % 24}h`;
        if (hours > 0) return `${hours}h ${minutes % 60}m`;
        if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
        return `${seconds}s`;
    };

    return (
        <div className="bg-gradient-to-br from-electric-blue/10 to-purple-500/10 border border-electric-blue/30 p-6 rounded-lg">
            <h2 className="text-2xl font-bold text-electric-blue mb-6">SYSTEM STATUS</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                {/* Online Status */}
                <div className="bg-black/40 border border-white/10 p-4 rounded">
                    <div className="flex items-center gap-2 mb-2">
                        <span className={`relative flex h-3 w-3 ${status.online ? 'bg-electric-blue' : 'bg-red-500'} rounded-full`}>
                            {status.online && (
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-electric-blue opacity-75"></span>
                            )}
                        </span>
                        <span className="text-sm text-gray-400 uppercase">Status</span>
                    </div>
                    <p className="text-xl font-bold text-white">{status.online ? 'ONLINE' : 'OFFLINE'}</p>
                </div>

                {/* Latency */}
                <div className="bg-black/40 border border-white/10 p-4 rounded">
                    <p className="text-sm text-gray-400 uppercase mb-2">Latency</p>
                    <p className="text-xl font-bold text-white">{status.latency}ms</p>
                </div>

                {/* Active Agents */}
                <div className="bg-black/40 border border-white/10 p-4 rounded">
                    <p className="text-sm text-gray-400 uppercase mb-2">Active Agents</p>
                    <p className="text-xl font-bold text-white">{status.activeAgents}</p>
                </div>

                {/* Uptime */}
                <div className="bg-black/40 border border-white/10 p-4 rounded">
                    <p className="text-sm text-gray-400 uppercase mb-2">Uptime</p>
                    <p className="text-xl font-bold text-white">{formatUptime(status.uptime)}</p>
                </div>
            </div>

            {/* Services Status */}
            <div className="mt-6">
                <h3 className="text-lg font-semibold text-white mb-4">SERVICES</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {/* Hide Discord and Farcaster bots in local/dev environment */}
                    {!isLocal && (
                        <>
                            <div className="bg-black/40 border border-white/10 p-3 rounded">
                                <p className="text-xs text-gray-400 uppercase mb-1">Discord Bot</p>
                                <p className={`text-sm font-bold ${status.services?.discord?.active ? 'text-green-400' : status.services?.discord?.configured ? 'text-yellow-400' : 'text-gray-500'}`}>
                                    {status.services?.discord?.active ? 'ACTIVE' : status.services?.discord?.configured ? 'CONFIGURED (Not Running)' : 'NOT CONFIGURED'}
                                </p>
                            </div>

                            <div className="bg-black/40 border border-white/10 p-3 rounded">
                                <p className="text-xs text-gray-400 uppercase mb-1">Farcaster Bot</p>
                                <p className={`text-sm font-bold ${status.services?.farcaster?.active ? 'text-green-400' : status.services?.farcaster?.configured ? 'text-yellow-400' : 'text-gray-500'}`}>
                                    {status.services?.farcaster?.active ? 'ACTIVE' : status.services?.farcaster?.configured ? 'CONFIGURED (Not Running)' : 'NOT CONFIGURED'}
                                </p>
                            </div>
                        </>
                    )}

                    <div className="bg-black/40 border border-white/10 p-3 rounded">
                        <p className="text-xs text-gray-400 uppercase mb-1">Monitoring</p>
                        <p className={`text-sm font-bold ${status.services?.monitoring?.active ? 'text-green-400' : 'text-gray-500'}`}>
                            {status.services?.monitoring?.active ? `ACTIVE (${status.services?.monitoring?.targets || 0} targets)` : 'INACTIVE'}
                        </p>
                    </div>

                    <div className="bg-black/40 border border-white/10 p-3 rounded">
                        <p className="text-xs text-gray-400 uppercase mb-1">Copy Trading</p>
                        <p className={`text-sm font-bold ${status.services?.copyTrading?.active ? 'text-green-400' : 'text-gray-500'}`}>
                            {status.services?.copyTrading?.active ? 'ACTIVE' : 'INACTIVE'}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

