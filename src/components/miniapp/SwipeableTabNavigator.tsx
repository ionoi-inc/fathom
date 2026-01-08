'use client';

import { useEffect, useRef, useState } from 'react';

export type TabVariant = 'fixed-top' | 'floating' | 'integrated';

interface SwipeableTabNavigatorProps {
    tabs: { id: string; label: string }[];
    activeTab: string;
    onTabChange: (tabId: string) => void;
    variant?: TabVariant;
    children: React.ReactNode;
}

export function SwipeableTabNavigator({
    tabs,
    activeTab,
    onTabChange,
    variant = 'integrated',
    children,
}: SwipeableTabNavigatorProps) {
    const [touchStart, setTouchStart] = useState<number | null>(null);
    const [touchEnd, setTouchEnd] = useState<number | null>(null);
    const [showHint, setShowHint] = useState(true);
    const containerRef = useRef<HTMLDivElement>(null);
    const activeIndex = tabs.findIndex((tab) => tab.id === activeTab);

    // Hide hint after first interaction
    useEffect(() => {
        const timer = setTimeout(() => setShowHint(false), 3000);
        return () => clearTimeout(timer);
    }, []);

    const minSwipeDistance = 50;

    const onTouchStart = (e: React.TouchEvent) => {
        setTouchEnd(null);
        setTouchStart(e.targetTouches[0].clientX);
        setShowHint(false);
    };

    const onTouchMove = (e: React.TouchEvent) => {
        setTouchEnd(e.targetTouches[0].clientX);
    };

    const onTouchEnd = () => {
        if (!touchStart || !touchEnd) return;

        const distance = touchStart - touchEnd;
        const isLeftSwipe = distance > minSwipeDistance;
        const isRightSwipe = distance < -minSwipeDistance;

        if (isLeftSwipe && activeIndex < tabs.length - 1) {
            onTabChange(tabs[activeIndex + 1].id);
        }
        if (isRightSwipe && activeIndex > 0) {
            onTabChange(tabs[activeIndex - 1].id);
        }
    };

    const handlePrevious = () => {
        if (activeIndex > 0) {
            onTabChange(tabs[activeIndex - 1].id);
        }
    };

    const handleNext = () => {
        if (activeIndex < tabs.length - 1) {
            onTabChange(tabs[activeIndex + 1].id);
        }
    };

    const renderFixedTop = () => (
        <div className="sticky top-0 z-50 bg-black/80 backdrop-blur-md border-b border-white/10">
            <div className="flex items-center justify-between px-4 py-3">
                <button
                    onClick={handlePrevious}
                    disabled={activeIndex === 0}
                    className="p-2 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white/5 transition-colors"
                >
                    <svg className="w-5 h-5 text-electric-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                </button>
                <div className="flex gap-2">
                    {tabs.map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => onTabChange(tab.id)}
                            className={`px-4 py-2 rounded-lg font-mono text-sm transition-all ${
                                activeTab === tab.id
                                    ? 'bg-electric-blue text-black font-bold'
                                    : 'text-gray-400 hover:text-white'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
                <button
                    onClick={handleNext}
                    disabled={activeIndex === tabs.length - 1}
                    className="p-2 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white/5 transition-colors"
                >
                    <svg className="w-5 h-5 text-electric-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                </button>
            </div>
        </div>
    );

    const renderFloating = () => (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 z-50">
            <div className="bg-black/60 backdrop-blur-md border border-white/10 rounded-full px-4 py-2 flex items-center gap-2 shadow-2xl">
                <button
                    onClick={handlePrevious}
                    disabled={activeIndex === 0}
                    className="p-1 rounded-full disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white/10 transition-colors"
                >
                    <svg className="w-4 h-4 text-electric-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                </button>
                <div className="flex gap-1">
                    {tabs.map((tab, idx) => (
                        <button
                            key={tab.id}
                            onClick={() => onTabChange(tab.id)}
                            className={`px-3 py-1 rounded-full font-mono text-xs transition-all ${
                                activeTab === tab.id
                                    ? 'bg-electric-blue text-black font-bold'
                                    : Math.abs(idx - activeIndex) <= 1
                                    ? 'text-gray-300'
                                    : 'text-gray-600'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
                <button
                    onClick={handleNext}
                    disabled={activeIndex === tabs.length - 1}
                    className="p-1 rounded-full disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white/10 transition-colors"
                >
                    <svg className="w-4 h-4 text-electric-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                </button>
            </div>
        </div>
    );

    const renderIntegrated = () => (
        <div className="mb-6">
            <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-3">
                    <button
                        onClick={handlePrevious}
                        disabled={activeIndex === 0}
                        className="p-2 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white/5 transition-colors"
                    >
                        <svg className="w-5 h-5 text-electric-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                        </svg>
                    </button>
                    <div className="flex gap-2 items-center">
                        {tabs.map((tab, idx) => {
                            const isActive = activeTab === tab.id;
                            const distance = Math.abs(idx - activeIndex);
                            const scale = isActive ? 1 : distance === 1 ? 0.85 : 0.7;
                            const opacity = isActive ? 1 : distance === 1 ? 0.7 : 0.4;

                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => onTabChange(tab.id)}
                                    className={`px-4 py-2 rounded-lg font-mono text-sm font-bold transition-all duration-300 ${
                                        isActive
                                            ? 'bg-electric-blue text-black shadow-[0_0_20px_rgba(0,240,255,0.5)]'
                                            : 'text-gray-400 hover:text-white'
                                    }`}
                                    style={{
                                        transform: `scale(${scale})`,
                                        opacity,
                                    }}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>
                    <button
                        onClick={handleNext}
                        disabled={activeIndex === tabs.length - 1}
                        className="p-2 rounded-lg disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white/5 transition-colors"
                    >
                        <svg className="w-5 h-5 text-electric-blue" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                    </button>
                </div>
                {/* Dot indicators */}
                <div className="flex justify-center gap-2">
                    {tabs.map((tab, idx) => (
                        <div
                            key={tab.id}
                            className={`h-2 rounded-full transition-all ${
                                activeTab === tab.id ? 'w-6 bg-electric-blue' : 'w-2 bg-white/20'
                            }`}
                        />
                    ))}
                </div>
            </div>
            {showHint && (
                <div className="text-center text-xs text-gray-500 mt-2 animate-fade-in-out">
                    ← Swipe to navigate →
                </div>
            )}
        </div>
    );

    return (
        <div
            ref={containerRef}
            className="min-h-screen"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
        >
            {variant === 'fixed-top' && renderFixedTop()}
            {variant === 'floating' && renderFloating()}
            {variant === 'integrated' && renderIntegrated()}
            <div className={variant === 'floating' ? 'pt-20' : ''}>{children}</div>
        </div>
    );
}

