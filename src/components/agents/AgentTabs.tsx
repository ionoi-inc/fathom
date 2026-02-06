"use client";

import Link from "next/link";
import { useLocale } from "next-intl";
import { usePathname } from "next/navigation";

export default function AgentTabs() {
    const locale = useLocale();
    const pathname = usePathname();

    // Match order with AgentsDropdown (excluding Paper Trade which is separate)
    const tabs = [
        { id: 'copy-trade', label: 'COPY TRADE', path: `/${locale}/copy-trade` },
        { id: 'sentiment', label: 'SENTIMENT', path: `/${locale}/copy-trade/sentiment` },
        { id: 'curators', label: 'CURATORS', path: `/${locale}/copy-trade/curators` },
        { id: 'intelligence', label: 'INTELLIGENCE', path: `/${locale}/copy-trade/intelligence` },
        { id: 'backtest', label: 'BACKTEST', path: `/${locale}/copy-trade/backtest` },
        { id: 'risk', label: 'RISK', path: `/${locale}/copy-trade/risk` },
        { id: 'factors', label: 'FACTOR ANALYSIS', path: `/${locale}/copy-trade/factors` },
    ];

    const isActive = (tabPath: string, tabId: string) => {
        if (tabId === 'copy-trade') {
            return pathname === tabPath || pathname === `/${locale}/copy-trade`;
        }
        return pathname === tabPath;
    };

    return (
        <div className="flex gap-2 border-b border-white/10 mb-6 overflow-x-auto scrollbar-hide">
            {tabs.map(tab => {
                const active = isActive(tab.path, tab.id);
                return (
                    <Link
                        key={tab.id}
                        href={tab.path}
                        className={`px-4 py-3 text-sm font-mono transition-colors whitespace-nowrap relative ${active
                                ? 'text-electric-blue'
                                : 'text-gray-400 hover:text-white'
                            }`}
                    >
                        {tab.label}
                        {active && (
                            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-electric-blue" />
                        )}
                    </Link>
                );
            })}
        </div>
    );
}

