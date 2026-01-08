"use client";

import { useEffect, useState } from "react";
import SystemStatusCard from "@/components/system/SystemStatusCard";
import WalletMonitor from "@/components/system/WalletMonitor";
import FeeTracker from "@/components/system/FeeTracker";
import FloatingHeader from "@/components/layout/FloatingHeader";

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

export default function SystemStatusPage() {
    const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchStatus = async () => {
            const startTime = performance.now();
            try {
                const response = await fetch('/api/system/status');
                const endTime = performance.now();
                const networkLatency = Math.round(endTime - startTime);

                if (response.ok) {
                    const data = await response.json();
                    // Override server latency with actual network latency
                    setSystemStatus({
                        ...data,
                        latency: networkLatency
                    });
                } else {
                    console.error("Failed to fetch system status:", response.status);
                }
            } catch (error) {
                console.error("Failed to fetch system status:", error);
            } finally {
                setLoading(false);
            }
        };

        // Fetch once on mount
        fetchStatus();

        // Poll every 5 minutes - status doesn't need to update constantly
        const interval = setInterval(fetchStatus, 300000); // Every 5 minutes

        return () => clearInterval(interval);
    }, []);

    return (
        <main className="min-h-screen bg-void-black text-white relative overflow-hidden font-sans">
            {/* Background Ambience */}
            <div className="fixed inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-void-black to-void-black -z-10" />
            <div className="fixed inset-0 bg-[url('/grid.svg')] opacity-10 bg-center -z-10" />

            <FloatingHeader />

            <div className="container mx-auto px-6 py-20 pt-32">
                <div className="mb-12">
                    <h1 className="text-4xl md:text-6xl font-bold mb-4 text-transparent bg-clip-text bg-gradient-to-b from-white to-white/50">
                        SYSTEM STATUS
                    </h1>
                    <p className="text-electric-blue text-lg font-mono uppercase tracking-widest">
                        REAL-TIME METRICS & MONITORING
                    </p>
                </div>

                {loading ? (
                    <div className="text-center py-20">
                        <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-electric-blue"></div>
                        <p className="mt-4 text-gray-400">Loading system status...</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* System Status Card */}
                        <div className="lg:col-span-2">
                            <SystemStatusCard status={systemStatus} />
                        </div>

                        {/* Wallet Monitor */}
                        <WalletMonitor />

                        {/* Fee Tracker */}
                        <FeeTracker />
                    </div>
                )}
            </div>
        </main>
    );
}

