"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import LanguageSwitcher from "./LanguageSwitcher";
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
                        {t('trade')}
                    </Link>
                    <Link
                        href={`/${locale}/copy-trade`}
                        className={`text-sm font-mono transition-colors ${isActive('/copy-trade') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        {t('agents')}
                    </Link>
                    <Link
                        href={`/${locale}/markets`}
                        className={`text-sm font-mono transition-colors ${isActive('/markets') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        {t('markets')}
                    </Link>
                    <Link
                        href={`/${locale}/portfolio`}
                        className={`text-sm font-mono transition-colors ${isActive('/portfolio') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        {t('portfolio')}
                    </Link>
                    <Link
                        href={`/${locale}/mint`}
                        className={`text-sm font-mono transition-colors ${isActive('/mint') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        {t('mint')}
                    </Link>
                    <Link
                        href={`/${locale}/docs`}
                        className={`text-sm font-mono transition-colors ${isActive('/docs') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        {t('docs')}
                    </Link>
                    <Link
                        href={`/${locale}/system-status`}
                        className={`text-sm font-mono transition-colors ${isActive('/system-status') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        {t('system_status')}
                    </Link>
                    <Link
                        href={`/${locale}/paper-trading`}
                        className={`text-sm font-mono transition-colors ${isActive('/paper-trading') ? 'text-electric-blue border-b border-electric-blue/50' : 'text-gray-400 hover:text-white'}`}
                    >
                        {t('paper_trade')}
                    </Link>
                </nav>

                {/* Right: Actions (Desktop) */}
                <div className="hidden md:flex items-center gap-4">
                    <div className="flex items-center gap-3 border-r border-white/10 pr-4 mr-1">
                        <a href="https://x.com/_fathom_abyss_" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                            </svg>
                        </a>
                        <a href="https://discord.gg/RV37Hqxp" target="_blank" rel="noopener noreferrer" className="text-gray-400 hover:text-white transition-colors">
                            <svg width="22" height="22" viewBox="0 0 127.14 96.36" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                                <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.11,77.11,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.89,105.89,0,0,0,126.6,80.22c1.24-23.28-5.83-49.05-18.9-72.15ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.25,60,73.25,53s5-12.74,11.44-12.74S96.23,46,96.12,53,91.08,65.69,84.69,65.69Z" />
                            </svg>
                        </a>
                    </div>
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
                    className={`md:hidden absolute top-full left-0 right-0 mt-4 bg-black/98 backdrop-blur-2xl border border-white/20 rounded-2xl shadow-2xl overflow-hidden transition-all duration-300 ${isMenuOpen
                        ? "opacity-100 visible translate-y-0"
                        : "opacity-0 invisible -translate-y-4"
                        }`}
                >
                    <nav className="flex flex-col p-4 gap-2">
                        <Link
                            href={`/${locale}/dashboard`}
                            className={`px-4 py-3 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/dashboard') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                            onClick={() => setIsMenuOpen(false)}
                        >
                            {t('trade')}
                        </Link>
                        <Link
                            href={`/${locale}/copy-trade`}
                            className={`px-4 py-3 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/copy-trade') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                            onClick={() => setIsMenuOpen(false)}
                        >
                            {t('agents')}
                        </Link>
                        <Link
                            href={`/${locale}/markets`}
                            className={`px-4 py-3 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/markets') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                            onClick={() => setIsMenuOpen(false)}
                        >
                            {t('markets')}
                        </Link>
                        <Link
                            href={`/${locale}/portfolio`}
                            className={`px-4 py-3 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/portfolio') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                            onClick={() => setIsMenuOpen(false)}
                        >
                            {t('portfolio')}
                        </Link>
                        <Link
                            href={`/${locale}/mint`}
                            className={`px-4 py-3 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/mint') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                            onClick={() => setIsMenuOpen(false)}
                        >
                            {t('mint')}
                        </Link>
                        <Link
                            href={`/${locale}/docs`}
                            className={`px-4 py-3 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/docs') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                            onClick={() => setIsMenuOpen(false)}
                        >
                            {t('docs')}
                        </Link>
                        <Link
                            href={`/${locale}/system-status`}
                            className={`px-4 py-3 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/system-status') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                            onClick={() => setIsMenuOpen(false)}
                        >
                            {t('system_status')}
                        </Link>
                        <Link
                            href={`/${locale}/paper-trading`}
                            className={`px-4 py-3 text-sm font-mono hover:bg-white/10 rounded-lg transition-colors ${isActive('/paper-trading') ? 'text-electric-blue bg-white/5' : 'text-white'}`}
                            onClick={() => setIsMenuOpen(false)}
                        >
                            {t('paper_trade')}
                        </Link>

                        <div className="border-t border-white/10 my-2" />

                        {/* Social Links */}
                        <div className="px-4 py-2 flex items-center gap-4 justify-center">
                            <a href="https://x.com/_fathom_abyss_" target="_blank" rel="noopener noreferrer" className="text-white hover:text-electric-blue transition-colors">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                                </svg>
                            </a>
                            <a href="https://discord.gg/RV37Hqxp" target="_blank" rel="noopener noreferrer" className="text-white hover:text-electric-blue transition-colors">
                                <svg width="22" height="22" viewBox="0 0 127.14 96.36" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.11,77.11,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.89,105.89,0,0,0,126.6,80.22c1.24-23.28-5.83-49.05-18.9-72.15ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.25,60,73.25,53s5-12.74,11.44-12.74S96.23,46,96.12,53,91.08,65.69,84.69,65.69Z" />
                                </svg>
                            </a>
                        </div>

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
