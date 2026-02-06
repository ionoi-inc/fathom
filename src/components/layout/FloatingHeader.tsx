"use client";

// CRITICAL: Use WebConnectButton instead of direct ConnectButton import
// This prevents RainbowKit from being bundled into miniapp routes
import WebConnectButton from "@/components/wallets/WebConnectButton";
import SocialsDropdown from "./SocialsDropdown";
import FinanceDropdown from "./FinanceDropdown";
import AgentsDropdown from "./AgentsDropdown";
import { navItems } from "../docs/DocsSidebar";
import { useState, useRef, useEffect } from "react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";

export default function FloatingHeader() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const locale = useLocale();
    const pathname = usePathname();
    const t = useTranslations('Navigation');
    const [depth, setDepth] = useState(0);
    const [showDepthTooltip, setShowDepthTooltip] = useState(false);
    const [scrollDepth, setScrollDepth] = useState(0);

    const isActive = (path: string) => {
        return pathname?.includes(path);
    };

    const isDocsActive = (href: string) => {
        const fullPath = `/${locale}${href}`;
        return pathname === fullPath || pathname?.startsWith(fullPath + "/");
    };

    const isInDocs = pathname?.includes('/documentation');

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

    // Depth calculation for depth meter
    useEffect(() => {
        const calculateDepth = () => {
            const scrollY = window.scrollY;
            const documentHeight = document.documentElement.scrollHeight - window.innerHeight;
            const scrollPercent = documentHeight > 0 ? Math.min(scrollY / documentHeight, 1) : 0;

            // Base depth from scroll (0-8000 fathoms)
            const scrollDepthValue = Math.floor(scrollPercent * 8000);
            setScrollDepth(scrollDepthValue);

            // Add small time-based component for subtle movement (0-500 fathoms)
            const timeDepth = Math.floor((Date.now() % 3600000) / 3600000 * 500);

            // Total depth calculation
            const totalDepth = scrollDepthValue + timeDepth;
            setDepth(totalDepth);
        };

        const handleScroll = () => {
            calculateDepth();
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        calculateDepth();

        const interval = setInterval(calculateDepth, 500);

        return () => {
            window.removeEventListener('scroll', handleScroll);
            clearInterval(interval);
        };
    }, []);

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
                        href={`/${locale}`}
                        className={`text-sm font-mono transition-colors ${pathname === `/${locale}` || pathname === `/${locale}/` ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        Home
                    </Link>
                    <Link
                        href={`/${locale}/mint`}
                        className={`text-sm font-mono transition-colors ${pathname?.includes('/mint') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        Mint
                    </Link>
                    <Link
                        href={`/${locale}/staking`}
                        className={`text-sm font-mono transition-colors ${pathname?.includes('/staking') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        Staking
                    </Link>
                    <AgentsDropdown />
                    <FinanceDropdown />
                </nav>

                {/* Right: Actions (Desktop) */}
                <div className="hidden md:flex items-center gap-4">
                    {/* Depth Meter */}
                    <div className="relative">
                        <div
                            className="font-mono text-biolum-cyan text-xs tracking-widest opacity-90 cursor-help px-3 py-1.5 bg-void-black/80 backdrop-blur-md border border-biolum-cyan/30 rounded-lg"
                            onMouseEnter={() => setShowDepthTooltip(true)}
                            onMouseLeave={() => setShowDepthTooltip(false)}
                        >
                            DEPTH: <span className="text-white font-bold">{depth.toLocaleString()}</span>
                            {showDepthTooltip && (
                                <div className="absolute bottom-full right-0 mb-2 px-3 py-2 bg-void-black/95 border border-biolum-cyan/50 rounded-lg text-xs text-biolum-cyan whitespace-nowrap backdrop-blur-md z-50">
                                    Scroll: {scrollDepth.toLocaleString()} | Time: {(depth - scrollDepth).toLocaleString()}
                                </div>
                            )}
                        </div>
                    </div>
                    <SocialsDropdown />

                    <div className="flex items-center gap-2 min-h-[40px]">
                        <WebConnectButton showBalance={false} />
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
                    className={`md:hidden absolute top-full left-0 right-0 mt-4 bg-black/98 backdrop-blur-2xl border border-white/20 rounded-2xl shadow-2xl overflow-hidden transition-all duration-300 ${isMenuOpen
                        ? "opacity-100 visible translate-y-0"
                        : "opacity-0 invisible -translate-y-4"
                        }`}
                >
                    <nav className="flex flex-col p-4 gap-2 max-h-[calc(100vh-120px)] overflow-y-auto custom-scrollbar pb-8">
                        <Link
                            href={`/${locale}`}
                            className={`px-4 py-3 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${pathname === `/${locale}` || pathname === `/${locale}/` ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                            onClick={() => setIsMenuOpen(false)}
                        >
                            Home
                        </Link>
                        <Link
                            href={`/${locale}/mint`}
                            className={`px-4 py-3 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${pathname?.includes('/mint') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                            onClick={() => setIsMenuOpen(false)}
                        >
                            Mint
                        </Link>
                        <Link
                            href={`/${locale}/staking`}
                            className={`px-4 py-3 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${pathname?.includes('/staking') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                            onClick={() => setIsMenuOpen(false)}
                        >
                            Staking
                        </Link>

                        {/* Social Links (Moved up for mobile visibility) */}
                        <div className="px-4 py-2 flex items-center justify-between gap-4 bg-white/5 rounded-xl">
                            <SocialsDropdown />
                        </div>

                        <div className="border-t border-white/10 my-2" />

                        {/* Agents Dropdown */}
                        <div className="px-4 py-2">
                            <div className="text-xs text-gray-500 mb-2 font-mono">{t('agents')}</div>
                            <Link
                                href={`/${locale}/agents-dashboard`}
                                className={`block px-4 py-2 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/agents-dashboard') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                                onClick={() => setIsMenuOpen(false)}
                            >
                                Agents Dashboard
                            </Link>
                            <Link
                                href={`/${locale}/copy-trade/curators`}
                                className={`block px-4 py-2 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/copy-trade/curators') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                                onClick={() => setIsMenuOpen(false)}
                            >
                                Curators
                            </Link>
                            <Link
                                href={`/${locale}/copy-trade/backtest`}
                                className={`block px-4 py-2 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/copy-trade/backtest') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                                onClick={() => setIsMenuOpen(false)}
                            >
                                Backtest
                            </Link>
                            <Link
                                href={`/${locale}/system-status`}
                                className={`block px-4 py-2 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/system-status') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                                onClick={() => setIsMenuOpen(false)}
                            >
                                Status
                            </Link>
                        </div>

                        {/* Finance Dropdown */}
                        <div className="px-4 py-2">
                            <div className="text-xs text-gray-500 mb-2 font-mono">Finance</div>
                            <Link
                                href={`/${locale}/dashboard`}
                                className={`block px-4 py-2 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/dashboard') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                                onClick={() => setIsMenuOpen(false)}
                            >
                                {t('trade')}
                            </Link>
                            <Link
                                href={`/${locale}/portfolio`}
                                className={`block px-4 py-2 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/portfolio') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                                onClick={() => setIsMenuOpen(false)}
                            >
                                {t('portfolio')}
                            </Link>
                        </div>

                        <div className="border-t border-white/10 my-2" />

                        {/* Documentation Links - Only show if in docs section */}
                        {isInDocs && (
                            <>
                                <div className="px-4 py-2">
                                    <div className="text-xs text-gray-500 mb-2 font-mono">Documentation</div>
                                    <div className="max-h-64 overflow-y-auto space-y-1">
                                        {navItems.slice(0, 8).map((item) => {
                                            const fullHref = `/${locale}${item.href}`;
                                            const active = isDocsActive(item.href);
                                            return (
                                                <Link
                                                    key={item.href}
                                                    href={fullHref}
                                                    className={`flex items-center gap-2 px-4 py-2 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${active ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                                                    onClick={() => setIsMenuOpen(false)}
                                                >
                                                    <span className="w-4 h-4 flex-shrink-0">{item.icon}</span>
                                                    <span className="truncate">{item.title}</span>
                                                </Link>
                                            );
                                        })}
                                        {navItems.length > 8 && (
                                            <Link
                                                href={`/${locale}/documentation`}
                                                className="flex items-center gap-2 px-4 py-2 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors text-gray-400"
                                                onClick={() => setIsMenuOpen(false)}
                                            >
                                                <span className="text-xs">View All...</span>
                                            </Link>
                                        )}
                                    </div>
                                </div>
                                <div className="border-t border-white/10 my-2" />
                            </>
                        )}

                        <div className="px-4 py-2 flex flex-col gap-2">
                            <WebConnectButton showBalance={false} />
                        </div>
                    </nav>
                </div>
            </div>
        </header>
    );
}
