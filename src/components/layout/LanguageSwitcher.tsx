"use client";

import { useLocale } from "next-intl";
import { useState } from "react";

export default function LanguageSwitcher() {
    const localActive = useLocale();
    const [isOpen, setIsOpen] = useState(false);

    // All supported languages including Italian
    const languages = [
        { code: 'en', label: 'ENG' },
        { code: 'fr', label: 'FRA' },
        { code: 'es', label: 'ESP' },
        { code: 'zh', label: 'CHN' },
        { code: 'it', label: 'ITA' },
    ];

    const onSelectChange = (nextLocale: string) => {
        if (nextLocale === localActive) {
            setIsOpen(false);
            return;
        }

        setIsOpen(false);

        // Get current pathname and extract path without locale
        const currentPath = window.location.pathname;
        // Remove locale prefix (e.g., /en, /fr, /es, /zh, /it)
        const pathWithoutLocale = currentPath.replace(/^\/(en|fr|es|zh|it)/, '') || '/';

        // Build new path with new locale
        const newPath = `/${nextLocale}${pathWithoutLocale === '/' ? '' : pathWithoutLocale}`;

        // Add search params and hash if they exist
        const search = window.location.search;
        const hash = window.location.hash;
        const fullPath = `${newPath}${search}${hash}`;

        // Navigate to new locale (full page reload ensures proper locale change)
        window.location.href = fullPath;
    };

    return (
        <div className="relative">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-void-black/50 border border-white/10 hover:border-electric-blue/50 transition-colors text-xs font-mono text-gray-400 hover:text-white"
            >
                <span>{languages.find(l => l.code === localActive)?.label || 'ENG'}</span>
                <span className="text-[10px]">▼</span>
            </button>

            {isOpen && (
                <div className="absolute top-full mt-2 right-0 w-24 bg-void-black border border-white/10 rounded-lg shadow-xl overflow-hidden z-50">
                    {languages.map((lang) => (
                        <button
                            key={lang.code}
                            onClick={() => onSelectChange(lang.code)}
                            className={`w-full text-left px-4 py-2 text-xs font-mono hover:bg-white/5 transition-colors ${localActive === lang.code ? 'text-electric-blue' : 'text-gray-400'
                                }`}
                        >
                            {lang.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
