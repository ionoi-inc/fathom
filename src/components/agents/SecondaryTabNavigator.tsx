"use client";

interface Tab {
    id: string;
    label: string;
}

interface SecondaryTabNavigatorProps {
    tabs: Tab[];
    activeTab: string;
    onTabChange: (tabId: string) => void;
    className?: string;
}

export default function SecondaryTabNavigator({ tabs, activeTab, onTabChange, className = "" }: SecondaryTabNavigatorProps) {
    return (
        <div className={`flex gap-2 border-b border-white/5 mb-4 overflow-x-auto scrollbar-hide ${className}`}>
            {tabs.map(tab => {
                const active = activeTab === tab.id;
                return (
                    <button
                        key={tab.id}
                        onClick={() => onTabChange(tab.id)}
                        className={`px-3 py-2 text-xs font-mono transition-colors whitespace-nowrap relative ${
                            active
                                ? 'text-electric-blue'
                                : 'text-gray-500 hover:text-gray-300'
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
    );
}
