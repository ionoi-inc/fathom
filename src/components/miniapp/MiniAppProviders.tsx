'use client';

import dynamic from 'next/dynamic';

// Dynamically import Neynar provider with error handling (may not be installed or have missing deps)
const NeynarMiniAppProvider = dynamic(
    () => import('@neynar/react').then(mod => ({ default: mod.MiniAppProvider })).catch(() => {
        // If @neynar/react fails to load, return a passthrough component
        console.warn('[MiniAppProviders] @neynar/react not available, skipping Neynar provider');
        return { default: ({ children }: { children: React.ReactNode }) => <>{children}</> };
    }),
    { ssr: false }
);

// Dynamically import Farcaster providers with SSR disabled
// This ensures the SDK is only loaded on miniapp routes, not in the main bundle
const FarcasterMiniAppProvider = dynamic(
    () => import('@/components/FarcasterMiniAppProvider').then(mod => ({ default: mod.FarcasterMiniAppProvider })),
    { ssr: false }
);

const MiniAppWalletProvider = dynamic(
    () => import('@/components/MiniAppWalletProvider'),
    { ssr: false }
);

/**
 * MiniAppProviders - Wraps miniapp with necessary providers
 *
 * Uses Neynar's MiniAppProvider for notification management (per Neynar docs)
 * Falls back gracefully if @neynar/react is not available
 * Also includes our custom FarcasterMiniAppProvider for context access
 * and MiniAppWalletProvider for wallet connectivity
 */
export default function MiniAppProviders({ children }: { children: React.ReactNode }) {
    return (
        <NeynarMiniAppProvider>
            <FarcasterMiniAppProvider>
                <MiniAppWalletProvider>
                    {children}
                </MiniAppWalletProvider>
            </FarcasterMiniAppProvider>
        </NeynarMiniAppProvider>
    );
}

