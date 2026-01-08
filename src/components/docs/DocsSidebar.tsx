"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import { FileText, BookOpen, Code, Settings, X, Menu } from "lucide-react";
import { useState, useEffect } from "react";

interface NavItem {
  title: string;
  href: string;
  icon: React.ReactNode;
}

const navItems: NavItem[] = [
  {
    title: "Home",
    href: "/documentation",
    icon: <FileText className="w-4 h-4" />,
  },
  {
    title: "Vision",
    href: "/documentation/vision",
    icon: <FileText className="w-4 h-4" />,
  },
  {
    title: "Prediction Markets Guide",
    href: "/documentation/guide/prediction-markets",
    icon: <BookOpen className="w-4 h-4" />,
  },
  {
    title: "Copy Trading Guide",
    href: "/documentation/guide/copy-trading",
    icon: <BookOpen className="w-4 h-4" />,
  },
  {
    title: "Curators Guide",
    href: "/documentation/guide/curators",
    icon: <BookOpen className="w-4 h-4" />,
  },
  {
    title: "Paper Trading Guide",
    href: "/documentation/guide/paper-trading",
    icon: <BookOpen className="w-4 h-4" />,
  },
  {
    title: "Staking Guide",
    href: "/documentation/guide/staking",
    icon: <BookOpen className="w-4 h-4" />,
  },
  {
    title: "Governance Guide",
    href: "/documentation/guide/governance",
    icon: <BookOpen className="w-4 h-4" />,
  },
  {
    title: "Architecture",
    href: "/documentation/reference/architecture",
    icon: <Code className="w-4 h-4" />,
  },
  {
    title: "System Docs",
    href: "/documentation/reference/system-docs",
    icon: <Settings className="w-4 h-4" />,
  },
  {
    title: "Tokenomics",
    href: "/documentation/reference/tokenomics",
    icon: <FileText className="w-4 h-4" />,
  },
  {
    title: "ElizaOS Integration",
    href: "/documentation/guide/eliza-integration",
    icon: <BookOpen className="w-4 h-4" />,
  },
  {
    title: "NFT Minting Guide",
    href: "/documentation/guide/nft-minting",
    icon: <BookOpen className="w-4 h-4" />,
  },
];

export function DocsSidebar({ currentPath }: { currentPath?: string }) {
  const pathname = usePathname();
  const locale = useLocale();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const isActive = (href: string) => {
    const fullPath = `/${locale}${href}`;
    return pathname === fullPath || pathname?.startsWith(fullPath + "/");
  };

  // Close mobile menu when route changes
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  return (
    <>
      {/* Mobile menu button */}
      <button
        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2.5 bg-black/90 backdrop-blur-sm border border-white/20 rounded-lg text-white hover:bg-white/10 active:bg-white/20 transition-colors shadow-lg"
        aria-label="Toggle navigation"
      >
        {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
      </button>

      {/* Mobile overlay */}
      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/80 z-40"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`w-64 sm:w-72 border-r border-white/10 bg-black/95 backdrop-blur-md lg:bg-black/20 p-4 sm:p-6 fixed left-0 top-0 h-screen lg:h-[calc(100vh-5rem)] lg:top-20 overflow-y-auto z-40 transition-transform lg:transform-none ${
          isMobileMenuOpen ? "transform translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <nav className="space-y-1 sm:space-y-2 pt-16 sm:pt-20 lg:pt-0">
          <div className="mb-6">
            <h2 className="text-xs font-bold text-electric-blue uppercase tracking-wider mb-4">
              Documentation
            </h2>
          </div>
          {navItems.map((item) => {
            const fullHref = `/${locale}${item.href}`;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={fullHref}
                className={`flex items-center gap-2 sm:gap-3 px-2 sm:px-3 py-2 rounded text-xs sm:text-sm transition-colors ${
                  active
                    ? "bg-electric-blue/20 text-electric-blue border-l-2 border-electric-blue"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                }`}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {item.icon}
                <span className="truncate leading-tight">{item.title}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}

