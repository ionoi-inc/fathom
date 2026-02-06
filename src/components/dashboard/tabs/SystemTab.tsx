"use client";

import SystemStatusCard from "@/components/system/SystemStatusCard";
import FeeTracker from "@/components/system/FeeTracker";
import PendingFeesDisplay from "@/components/system/PendingFeesDisplay";
import BackendHealth from "@/components/system/BackendHealth";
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

export default function SystemTab() {
    const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeView, setActiveView] = useState<'overview' | 'health'>('overview');

    useEffect(() => {
        const fetchStatus = async () => {
            const startTime = performance.now();
            try {
                const response = await fetch('/api/system/status');
                const endTime = performance.now();
                const networkLatency = Math.round(endTime - startTime);

                if (response.ok) {
                    const data = await response.json();
                    setSystemStatus({
                        ...data,
                        latency: networkLatency
                    });
                }
            } catch (error) {
                console.error("Failed to fetch system status:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchStatus();
        const interval = setInterval(fetchStatus, 300000);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="space-y-6">
            {/* View Toggle */}
            <div className="flex gap-2 border-b border-white/10 pb-4">
                <button
                    onClick={() => setActiveView('overview')}
                    className={`px-4 py-2 text-sm font-mono transition-colors relative ${
                        activeView === 'overview'
                            ? 'text-electric-blue'
                            : 'text-gray-400 hover:text-white'
                    }`}
                >
                    OVERVIEW
                    {activeView === 'overview' && (
                        <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-electric-blue" />
                    )}
                </button>
                <button
                    onClick={() => setActiveView('health')}
                    className={`px-4 py-2 text-sm font-mono transition-colors relative ${
                        activeView === 'health'
                            ? 'text-electric-blue'
                            : 'text-gray-400 hover:text-white'
                    }`}
                >
                    BACKEND HEALTH
                    {activeView === 'health' && (
                        <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-electric-blue" />
                    )}
                </button>
            </div>

            {activeView === 'overview' ? (
                loading ? (
                    <div className="text-center py-20">
                        <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-electric-blue"></div>
                        <p className="mt-4 text-gray-400">Loading system status...</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="lg:col-span-2">
                            <SystemStatusCard status={systemStatus} />
                        </div>
                        <FeeTracker />
                        <PendingFeesDisplay />
                    </div>
                )
            ) : (
                <BackendHealth />
            )}
        </div>
    );
}
