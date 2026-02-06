"use client";

import { useEffect, useState } from "react";
import SystemStatusCard from "@/components/system/SystemStatusCard";
import WalletMonitor from "@/components/system/WalletMonitor";
import FeeTracker from "@/components/system/FeeTracker";
import PendingFeesDisplay from "@/components/system/PendingFeesDisplay";
import FloatingHeader from "@/components/layout/FloatingHeader";
import SocialPresenceStatus from "@/components/system/SocialPresenceStatus";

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

import BackendHealth from "@/components/system/BackendHealth";

export default function SystemStatusPage() {
    const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'overview' | 'backend' | 'social'>('overview');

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
        <main className="min-h-screen bg-void-black text-white relative overflow-hidden font-sans">
            <div className="fixed inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-void-black to-void-black -z-10" />
            <div className="fixed inset-0 bg-[url('/grid.svg')] opacity-10 bg-center -z-10" />

            <FloatingHeader />

            <div className="container mx-auto px-6 py-20 pt-32">
                <div className="mb-8">
                    <h1 className="text-4xl md:text-6xl font-bold mb-4 text-transparent bg-clip-text bg-gradient-to-b from-white to-white/50">
                        SYSTEM STATUS
                    </h1>
                    <p className="text-electric-blue text-lg font-mono uppercase tracking-widest mb-6">
                        REAL-TIME METRICS & MONITORING
                    </p>

                    {/* Tab Navigation */}
                    <div className="flex space-x-4 border-b border-white/10">
                        <button
                            onClick={() => setActiveTab('overview')}
                            className={`pb-3 px-2 text-sm font-bold tracking-wider uppercase transition-colors relative ${activeTab === 'overview' ? 'text-white' : 'text-gray-500 hover:text-white'
                                }`}
                        >
                            Overview
                            {activeTab === 'overview' && (
                                <div className="absolute bottom-0 left-0 w-full h-0.5 bg-electric-blue shadow-[0_0_10px_rgba(50,255,255,0.7)]" />
                            )}
                        </button>
                        <button
                            onClick={() => setActiveTab('backend')}
                            className={`pb-3 px-2 text-sm font-bold tracking-wider uppercase transition-colors relative ${activeTab === 'backend' ? 'text-white' : 'text-gray-500 hover:text-white'
                                }`}
                        >
                            Backend Health
                            {activeTab === 'backend' && (
                                <div className="absolute bottom-0 left-0 w-full h-0.5 bg-red-500 shadow-[0_0_10px_rgba(255,50,50,0.7)]" />
                            )}
                        </button>
                        <button
                            onClick={() => setActiveTab('social')}
                            className={`pb-3 px-2 text-sm font-bold tracking-wider uppercase transition-colors relative ${activeTab === 'social' ? 'text-white' : 'text-gray-500 hover:text-white'
                                }`}
                        >
                            Social Presence
                            {activeTab === 'social' && (
                                <div className="absolute bottom-0 left-0 w-full h-0.5 bg-purple-500 shadow-[0_0_10px_rgba(168,85,247,0.7)]" />
                            )}
                        </button>
                    </div>
                </div>

                {activeTab === 'overview' ? (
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
                            <WalletMonitor />
                            <FeeTracker />
                            <PendingFeesDisplay />
                        </div>
                    )
                ) : activeTab === 'backend' ? (
                    <BackendHealth />
                ) : (
                    <SocialPresenceStatus />
                )}
            </div>
        </main>
    );
}

