"use client";

import { useLocale } from "next-intl";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { useTranslations } from "next-intl";

export default function AgentsDropdown() {
    const locale = useLocale();
    const pathname = usePathname();
    const t = useTranslations('Navigation');
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }

        if (isOpen) {
            document.addEventListener("mousedown", handleClickOutside);
        }

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [isOpen]);

    const isActive = (path: string) => {
        return pathname?.includes(path);
    };

    const agentsItems = [
        {
            name: 'Agents Dashboard',
            href: `/${locale}/agents-dashboard`,
            active: isActive('/agents-dashboard'),
        },
        {
            name: 'Curators',
            href: `/${locale}/copy-trade/curators`,
            active: isActive('/copy-trade/curators'),
        },
        {
            name: 'Backtest',
            href: `/${locale}/copy-trade/backtest`,
            active: isActive('/copy-trade/backtest'),
        },
        {
            name: 'Status',
            href: `/${locale}/system-status`,
            active: isActive('/system-status'),
        },
    ];

    const isAnyActive = agentsItems.some(item => item.active);

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`text-sm font-mono transition-colors flex items-center gap-1 ${
                    isAnyActive
                        ? 'text-electric-blue border-b border-electric-blue/50'
                        : 'text-gray-400 hover:text-white'
                }`}
            >
                <span>{t('agents')}</span>
                <span className="text-[10px]">▼</span>
            </button>

            {isOpen && (
                <>
                    {/* Backdrop overlay */}
                    <div
                        className="fixed inset-0 z-40"
                        onClick={() => setIsOpen(false)}
                        aria-hidden="true"
                    />
                    <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 w-48 bg-black/95 backdrop-blur-md border border-white/20 rounded-lg shadow-2xl overflow-hidden z-50 max-h-96 overflow-y-auto">
                        {agentsItems.map((item) => (
                            <Link
                                key={item.href}
                                href={item.href}
                                onClick={() => setIsOpen(false)}
                                className={`block w-full text-left px-4 py-2.5 text-xs font-mono hover:bg-white/10 transition-colors ${
                                    item.active ? 'text-electric-blue' : 'text-gray-300 hover:text-white'
                                }`}
                            >
                                {item.name}
                            </Link>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}

