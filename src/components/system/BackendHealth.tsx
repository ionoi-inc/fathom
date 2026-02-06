"use client";

import { useEffect, useState } from "react";

const isLocal = typeof window !== 'undefined' && (
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname.includes('ngrok') ||
    window.location.hostname.includes('local')
);

interface ServiceStatus {
    status: 'OK' | 'ERROR' | 'WARNING';
    lastHeartbeat: number;
    ageSeconds: number;
    message?: string;
}

interface ErrorRecord {
    id: string;
    timestamp: number;
    service: string;
    message: string;
    stack?: string;
    resolved: boolean;
}

interface HealthReport {
    systemStatus: 'OK' | 'WARNING' | 'ERROR';
    timestamp: number;
    activeAlerts: number;
    services: Record<string, ServiceStatus>;
    recentErrors: ErrorRecord[];
}

export default function BackendHealth() {
    const [report, setReport] = useState<HealthReport | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchHealth = async () => {
        try {
            const response = await fetch('/api/system/health');
            if (response.ok) {
                const data = await response.json();
                setReport(data);
            }
        } catch (error) {
            console.error("Failed to fetch health report:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchHealth();
        const interval = setInterval(fetchHealth, 10000); // Poll every 10s for errors
        return () => clearInterval(interval);
    }, []);

    if (loading) return <div className="text-gray-400 animate-pulse">Loading health data...</div>;
    if (!report) return <div className="text-red-500">Failed to load health report.</div>;

    return (
        <div className="space-y-6">
            {/* Header Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className={`p-4 rounded-lg border ${report.systemStatus === 'OK' ? 'border-green-500/30 bg-green-500/10' :
                        report.systemStatus === 'WARNING' ? 'border-yellow-500/30 bg-yellow-500/10' :
                            'border-red-500/30 bg-red-500/10'
                    }`}>
                    <h3 className="text-sm text-gray-400 uppercase tracking-widest">System Status</h3>
                    <div className={`text-2xl font-bold mt-1 ${report.systemStatus === 'OK' ? 'text-green-400' :
                            report.systemStatus === 'WARNING' ? 'text-yellow-400' :
                                'text-red-400'
                        }`}>
                        {report.systemStatus}
                    </div>
                </div>

                <div className="p-4 rounded-lg border border-white/10 bg-void-black/50">
                    <h3 className="text-sm text-gray-400 uppercase tracking-widest">Active Alerts</h3>
                    <div className="text-2xl font-bold mt-1 text-white">{report.activeAlerts}</div>
                </div>

                <div className="p-4 rounded-lg border border-white/10 bg-void-black/50">
                    <h3 className="text-sm text-gray-400 uppercase tracking-widest">Last Update</h3>
                    <div className="text-2xl font-bold mt-1 text-white">
                        {new Date(report.timestamp).toLocaleTimeString()}
                    </div>
                </div>
            </div>

            {/* Services Table */}
            <div className="bg-void-black/30 border border-white/10 rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-white/10">
                    <h3 className="text-lg font-bold text-white">Service Heartbeats</h3>
                </div>
                <table className="w-full text-left text-sm text-gray-400">
                    <thead className="bg-white/5 uppercase font-mono">
                        <tr>
                            <th className="px-6 py-3">Service</th>
                            <th className="px-6 py-3">Status</th>
                            <th className="px-6 py-3">Heartbeat</th>
                            <th className="px-6 py-3">Message</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {Object.entries(report.services)
                            .filter(([name]) => {
                                // Hide bot services in local/dev environment
                                if (isLocal) {
                                    const botNames = ['TelegramBot', 'FarcasterBot', 'DiscordBot', 'Telegram', 'Farcaster', 'Discord'];
                                    return !botNames.some(botName => name.toLowerCase().includes(botName.toLowerCase()));
                                }
                                return true;
                            })
                            .map(([name, status]) => (
                            <tr key={name} className="hover:bg-white/5">
                                <td className="px-6 py-4 font-medium text-white">{name}</td>
                                <td className="px-6 py-4">
                                    <span className={`px-2 py-1 rounded text-xs font-bold ${status.status === 'OK' ? 'bg-green-500/20 text-green-400' :
                                            status.status === 'WARNING' ? 'bg-yellow-500/20 text-yellow-400' :
                                                'bg-red-500/20 text-red-400'
                                        }`}>
                                        {status.status}
                                    </span>
                                </td>
                                <td className="px-6 py-4">
                                    {status.ageSeconds}s ago
                                </td>
                                <td className="px-6 py-4 text-gray-500 italic">
                                    {status.message || '-'}
                                </td>
                            </tr>
                        ))}
                        {Object.keys(report.services).length === 0 && (
                            <tr>
                                <td colSpan={4} className="px-6 py-8 text-center text-gray-600">
                                    No services reporting yet.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Error Log */}
            <div className="bg-void-black/30 border border-white/10 rounded-lg overflow-hidden">
                <div className="px-6 py-4 border-b border-white/10 flex justify-between items-center">
                    <h3 className="text-lg font-bold text-white">Recent Error Log</h3>
                    <button
                        onClick={fetchHealth}
                        className="text-xs text-electric-blue hover:text-white transition-colors uppercase tracking-wider"
                    >
                        Refresh
                    </button>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm text-gray-400">
                        <thead className="bg-white/5 uppercase font-mono">
                            <tr>
                                <th className="px-6 py-3">Time</th>
                                <th className="px-6 py-3">Service</th>
                                <th className="px-6 py-3">Message</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 font-mono text-xs">
                            {report.recentErrors.map((error) => (
                                <tr key={error.id} className="hover:bg-white/5 group">
                                    <td className="px-6 py-4 whitespace-nowrap text-gray-500">
                                        {new Date(error.timestamp).toLocaleTimeString()}
                                    </td>
                                    <td className="px-6 py-4 text-electric-blue">
                                        {error.service}
                                    </td>
                                    <td className="px-6 py-4 text-red-300">
                                        <div className="font-bold">{error.message}</div>
                                        {error.stack && (
                                            <div className="mt-1 text-gray-600 hidden group-hover:block whitespace-pre-wrap">
                                                {error.stack.slice(0, 200)}...
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {report.recentErrors.length === 0 && (
                                <tr>
                                    <td colSpan={3} className="px-6 py-8 text-center text-green-500/50">
                                        No recent errors recorded. System healthy.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
