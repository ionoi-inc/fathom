"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import LanguageSwitcher from "./LanguageSwitcher";
import { useState, useRef, useEffect } from "react";
import { useLocale } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";

export default function FloatingHeader() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const locale = useLocale();
    const pathname = usePathname();

    const isActive = (path: string) => {
        return pathname?.includes(path);
    };

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
            }
        }

        if (isMenuOpen) {
            document.addEventListener("mousedown", handleClickOutside);
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "";
        }

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.body.style.overflow = "";
        };
    }, [isMenuOpen]);

    return (
        <header className="fixed top-6 left-0 right-0 z-50 px-6 flex justify-center pointer-events-none">
            <div className="bg-void-black/80 backdrop-blur-md border border-white/10 rounded-full px-6 py-3 flex items-center justify-between pointer-events-auto shadow-2xl w-full max-w-5xl gap-4 relative">

                {/* Left: Branding */}
                <Link href="/" className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full overflow-hidden flex-shrink-0">
                        <Image
                            src="/images/tinymonkey.png"
                            alt="Fathom Logo"
                            width={32}
                            height={32}
                            className="w-full h-full object-cover"
                            priority
                        />
                    </div>
                    <h1 className="text-lg font-bold tracking-tighter text-white hidden sm:block">
                        FATHOM
                    </h1>
                </Link>

                {/* Center: Navigation (Desktop) */}
                <nav className="hidden md:flex items-center gap-6">
                    <Link
                        href={`/${locale}/dashboard`}
                        className={`text-sm font-mono transition-colors ${isActive('/dashboard') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        TRADE
                    </Link>
                    <Link
                        href={`/${locale}/copy-trade`}
                        className={`text-sm font-mono transition-colors ${isActive('/copy-trade') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        AGENTS
                    </Link>
                    <Link
                        href={`/${locale}/portfolio`}
                        className={`text-sm font-mono transition-colors ${isActive('/portfolio') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        PORTFOLIO
                    </Link>
                    <Link
                        href={`/${locale}/docs`}
                        className={`text-sm font-mono transition-colors ${isActive('/docs') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        DOCS
                    </Link>
                    <Link
                        href={`/${locale}/system-status`}
                        className={`text-sm font-mono transition-colors ${isActive('/system-status') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        SYSTEM STATUS
                    </Link>
                </nav>

                {/* Right: Actions (Desktop) */}
                <div className="hidden md:flex items-center gap-4">
                    <LanguageSwitcher />

                    <div className="flex items-center gap-2 min-h-[40px]">
                        <ConnectButton showBalance={false} />
                    </div>
                </div>

                {/* Mobile: Hamburger Button */}
                <button
                    onClick={() => setIsMenuOpen(!isMenuOpen)}
                    className="md:hidden flex flex-col justify-center items-center w-10 h-10 gap-1.5 focus:outline-none hover:opacity-80 transition-opacity"
                    aria-label="Toggle menu"
                    aria-expanded={isMenuOpen}
                >
                    <span
                        className={`block w-6 h-0.5 bg-white transition-all duration-300 ease-out ${isMenuOpen ? "rotate-45 translate-y-2" : ""
                            }`}
                    />
                    <span
                        className={`block w-6 h-0.5 bg-white transition-all duration-300 ease-out ${isMenuOpen ? "opacity-0 scale-0" : "opacity-100 scale-100"
                            }`}
                    />
                    <span
                        className={`block w-6 h-0.5 bg-white transition-all duration-300 ease-out ${isMenuOpen ? "-rotate-45 -translate-y-2" : ""
                            }`}
                    />
                </button>

                {/* Mobile: Menu Overlay */}
                <div
                    ref={menuRef}
                    className={`md:hidden absolute top-full left-0 right-0 mt-4 bg-void-black/95 backdrop-blur-xl border border-white/10 rounded-2xl shadow-2xl overflow-hidden transition-all duration-300 ${isMenuOpen
                        ? "opacity-100 visible translate-y-0"
                        : "opacity-0 invisible -translate-y-4"
                        }`}
                >
                    <nav className="flex flex-col p-4 gap-2">
                        {/* Links ... */}
                        <Link
                            href={`/${locale}/dashboard`}
                            className="px-4 py-3 text-sm font-mono text-electric-blue hover:bg-white/5 rounded-lg transition-colors"
                            onClick={() => setIsMenuOpen(false)}
                        >
                            TRADE
                        </Link>
                        <Link
                            href={`/${locale}/copy-trade`}
                            className="px-4 py-3 text-sm font-mono text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                            onClick={() => setIsMenuOpen(false)}
                        >
                            AGENTS
                        </Link>
                        <Link
                            href={`/${locale}/portfolio`}
                            className="px-4 py-3 text-sm font-mono text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                            onClick={() => setIsMenuOpen(false)}
                        >
                            PORTFOLIO
                        </Link>
                        <Link
                            href={`/${locale}/docs`}
                            className="px-4 py-3 text-sm font-mono text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                            onClick={() => setIsMenuOpen(false)}
                        >
                            DOCS
                        </Link>
                        <Link
                            href={`/${locale}/system-status`}
                            className="px-4 py-3 text-sm font-mono text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                            onClick={() => setIsMenuOpen(false)}
                        >
                            SYSTEM STATUS
                        </Link>

                        <div className="border-t border-white/10 my-2" />

                        <div className="px-4 py-2 flex flex-col gap-2">
                            <ConnectButton showBalance={false} />
                        </div>

                        <div className="px-4 py-2">
                            <LanguageSwitcher />
                        </div>
                    </nav>
                </div>
            </div>
        </header>
    );
}
