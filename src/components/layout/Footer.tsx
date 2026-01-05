"use client";

import CopyButton from "@/components/ui/CopyButton";
import { FATHOM_TOKEN_ADDRESS } from "@/lib/constants";
import { useLocale } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";

interface SystemStatus {
    online: boolean;
    latency: number;
    activeAgents: number;
}

export default function Footer() {
    const locale = useLocale();
    const currentYear = new Date().getFullYear();
    const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);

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
                }
            } catch (error) {
                // Silently fail - keep showing default or last known status
                console.error("Failed to fetch system status:", error);
            }
        };

        fetchStatus();
        const interval = setInterval(fetchStatus, 15000); // Poll every 15 seconds

        return () => clearInterval(interval);
    }, []);

    return (
        <footer className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-void-black/95 backdrop-blur-md py-2">
            <div className="flex justify-between items-center px-6 w-full text-[10px] md:text-xs font-mono text-gray-500 uppercase tracking-wider">

                {/* Left: System Status */}
                <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2">
                        <span className="text-white font-bold tracking-widest hidden sm:inline">FATHOM_SYS</span>
                        <span className="relative flex h-2 w-2">
                            {systemStatus?.online !== false && (
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-electric-blue opacity-75"></span>
                            )}
                            <span className={`relative inline-flex rounded-full h-2 w-2 ${systemStatus?.online !== false ? 'bg-electric-blue' : 'bg-red-500'}`}></span>
                        </span>
                        <span className={systemStatus?.online !== false ? 'text-electric-blue' : 'text-red-500'}>
                            {systemStatus?.online !== false ? 'ONLINE' : 'OFFLINE'}
                        </span>
                    </div>

                    <div className="hidden md:flex items-center gap-2 text-gray-600">
                        <span>LATENCY: {systemStatus?.latency ? `${systemStatus.latency}ms` : '--'}</span>
                        <span className="mx-2">|</span>
                        <span>AGENTS: {systemStatus?.activeAgents ?? '--'} ACTIVE</span>
                    </div>
                </div>

                {/* Center: Uplinks (Visible on larger screens) */}
                <div className="hidden lg:flex gap-8">
                    <a
                        href="https://babylon.market"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-burn-orange transition-colors flex items-center gap-1 group"
                    >
                        <span>BABYLON_UPLINK</span>
                        <svg className="w-3 h-3 group-hover:-translate-y-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                        </svg>
                    </a>
                </div>

                {/* Right: Quick Links */}
                <div className="flex items-center gap-3 md:gap-4">
                    <div className="hidden lg:flex items-center gap-2">
                        <CopyButton
                            text={FATHOM_TOKEN_ADDRESS}
                            address={FATHOM_TOKEN_ADDRESS}
                            showAddress={true}
                            className="px-3 py-1.5 text-xs"
                        />
                    </div>
                    <Link href={`/${locale}/docs`} className="hover:text-white transition-colors">
                        DOCS
                    </Link>
                    <Link href={`/${locale}/terms`} className="hover:text-white transition-colors">
                        TERMS
                    </Link>
                    <span className="text-gray-700">v0.9.3</span>
                </div>
            </div>
        </footer>
    );
}

