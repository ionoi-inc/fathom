"use client";

import { useState, useEffect } from "react";

interface Tab {
    id: string;
    label: string;
}

interface DashboardTabNavigatorProps {
    tabs: Tab[];
    activeTab: string;
    onTabChange: (tabId: string) => void;
}

export default function DashboardTabNavigator({ tabs, activeTab, onTabChange }: DashboardTabNavigatorProps) {
    // Support URL hash navigation
    useEffect(() => {
        const hash = window.location.hash.slice(1); // Remove #
        if (hash && tabs.some(tab => tab.id === hash)) {
            onTabChange(hash);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // Only run on mount

    const handleTabClick = (tabId: string) => {
        onTabChange(tabId);
        // Update URL hash without scrolling
        window.history.replaceState(null, '', `#${tabId}`);
    };

    return (
        <div className="w-full border-b border-white/10 mb-6">
            <div className="flex gap-2 overflow-x-auto scrollbar-hide">
                {tabs.map(tab => {
                    const active = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => handleTabClick(tab.id)}
                            className={`px-4 py-3 text-sm font-mono transition-colors whitespace-nowrap relative flex-shrink-0 ${
                                active
                                    ? 'text-electric-blue'
                                    : 'text-gray-400 hover:text-white'
                            }`}
                        >
                            {tab.label}
                            {active && (
                                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-electric-blue" />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
