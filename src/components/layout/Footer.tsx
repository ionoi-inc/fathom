"use client";

import CopyButton from "@/components/ui/CopyButton";
import { FATHOM_TOKEN_ADDRESS } from "@/lib/constants";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";

interface SystemStatus {
    online: boolean;
    latency: number;
    activeAgents: number;
}

// Global singleton to prevent multiple polling instances
let globalPollingInterval: NodeJS.Timeout | null = null;
let globalInitialTimeout: NodeJS.Timeout | null = null;
let globalIsFetching = false;
let globalConsecutiveFailures = 0;
let lastFetchTime = 0;
const MIN_FETCH_INTERVAL_MS = 300000; // Minimum 5 minutes between any fetches
const POLLING_INTERVAL_MS = 300000; // Poll every 5 minutes
const globalStatusCallbacks = new Set<(status: SystemStatus) => void>();

// Define fetchStatus outside component to prevent recreation
const fetchStatus = async () => {
    // Don't fetch if already fetching, too many failures, or too soon since last fetch
    const timeSinceLastFetch = Date.now() - lastFetchTime;
    if (globalIsFetching || globalConsecutiveFailures >= 3 || timeSinceLastFetch < MIN_FETCH_INTERVAL_MS) {
        return;
    }

    globalIsFetching = true;
    lastFetchTime = Date.now();

    try {
        const startTime = performance.now();
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000);

        const response = await fetch('/api/system/status', {
            signal: controller.signal
        });

        clearTimeout(timeoutId);
        const endTime = performance.now();
        const networkLatency = Math.round(endTime - startTime);

        if (response.ok) {
            const data = await response.json();
            if (data.status !== 'backend_unavailable' && data.status !== 'unknown') {
                const status: SystemStatus = {
                    ...data,
                    latency: networkLatency
                };
                // Update all registered components
                globalStatusCallbacks.forEach(callback => callback(status));
                globalConsecutiveFailures = 0;
            } else {
                globalConsecutiveFailures++;
            }
        } else {
            globalConsecutiveFailures++;
        }
    } catch {
        globalConsecutiveFailures++;
    } finally {
        globalIsFetching = false;
    }

    // Stop polling after 3 failures
    if (globalConsecutiveFailures >= 3 && globalPollingInterval) {
        clearInterval(globalPollingInterval);
        globalPollingInterval = null;
    }
};

// Start polling if not already started
const startPolling = () => {
    if (!globalPollingInterval && !globalInitialTimeout) {
        // Initial fetch after 30 seconds to avoid immediate hammering
        globalInitialTimeout = setTimeout(() => {
            fetchStatus();
            globalInitialTimeout = null;
        }, 30000);
        // Poll every 5 minutes
        globalPollingInterval = setInterval(fetchStatus, POLLING_INTERVAL_MS);
    }
};

// Stop polling when no components are using it
const stopPolling = () => {
    if (globalStatusCallbacks.size === 0) {
        if (globalPollingInterval) {
            clearInterval(globalPollingInterval);
            globalPollingInterval = null;
        }
        if (globalInitialTimeout) {
            clearTimeout(globalInitialTimeout);
            globalInitialTimeout = null;
        }
    }
};

export default function Footer() {
    const locale = useLocale();
    const t = useTranslations('Footer');
    const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);

    useEffect(() => {
        // Register this component's setState callback
        globalStatusCallbacks.add(setSystemStatus);

        // Start polling if not already started
        startPolling();

        return () => {
            // Unregister this component's callback
            globalStatusCallbacks.delete(setSystemStatus);
            // Stop polling if no components are using it
            stopPolling();
        };
    }, []);

    return (
        <footer className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-void-black/95 backdrop-blur-md py-2">
            <div className="flex justify-between items-center px-6 w-full text-[10px] md:text-xs font-mono text-gray-500 uppercase tracking-wider">

                {/* Left: System Status */}
                <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2">
                        <span className="text-white font-bold tracking-widest hidden sm:inline">{t('system_name')}</span>
                        <span className="relative flex h-2 w-2">
                            {systemStatus?.online !== false && (
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-electric-blue opacity-75"></span>
                            )}
                            <span className={`relative inline-flex rounded-full h-2 w-2 ${systemStatus?.online !== false ? 'bg-electric-blue' : 'bg-red-500'}`}></span>
                        </span>
                        <span className={systemStatus?.online !== false ? 'text-electric-blue' : 'text-red-500'}>
                            {systemStatus?.online !== false ? t('online') : t('offline')}
                        </span>
                    </div>

                    <div className="hidden md:flex items-center gap-2 text-gray-600">
                        <span>{t('latency')}: {systemStatus?.latency ? `${systemStatus.latency}ms` : '--'}</span>
                        <span className="mx-2">|</span>
                        <span>{t('agents_active')}: {systemStatus?.activeAgents ?? '--'} {t('active_count')}</span>
                    </div>
                </div>

                {/* Center: Uplinks (Visible on larger screens) */}
                <div className="hidden lg:flex gap-8">
                    <a
                        href="https://babylon.market"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gray-400 hover:text-burn-orange transition-colors flex items-center gap-1 group font-bold"
                    >
                        <span>{t('babylon_uplink')}</span>
                        <svg className="w-3 h-3 group-hover:-translate-y-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                        </svg>
                    </a>

                    <a
                        href="https://clanker.world/clanker/0x945320509683cFC75190684A8D258e8711353B07"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gray-400 hover:text-electric-blue transition-colors flex items-center gap-1 group font-bold"
                    >
                        <span>{t('clanker_market')}</span>
                        <svg className="w-3 h-3 group-hover:-translate-y-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                    </a>

                    <a
                        href="https://retake.tv/ionoi.eth"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gray-400 hover:text-biolum-green transition-colors flex items-center gap-1 group font-bold"
                    >
                        <span>{t('retake_stream')}</span>
                        <svg className="w-3 h-3 group-hover:-translate-y-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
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
                    <Link href={`/${locale}/documentation`} className="text-gray-400 hover:text-white transition-colors">
                        {t('docs')}
                    </Link>
                    <Link href={`/${locale}/terms`} className="text-gray-400 hover:text-white transition-colors">
                        {t('terms')}
                    </Link>
                    <Link href={`/${locale}/privacy`} className="text-gray-400 hover:text-white transition-colors">
                        {t('privacy')}
                    </Link>
                    <span className="text-gray-700">v0.9.3</span>
                    <a
                        href="https://bot-usert74p62.seafloor.bot/ring/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-gray-400 hover:text-biolum-cyan transition-colors"
                        title="The Claw Ring"
                    >
                        🐾
                    </a>
                </div>
            </div>
        </footer>
    );
}

