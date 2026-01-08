'use client';

import dynamic from 'next/dynamic';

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

export default function MiniAppProviders({ children }: { children: React.ReactNode }) {
    return (
        <FarcasterMiniAppProvider>
            <MiniAppWalletProvider>
                {children}
            </MiniAppWalletProvider>
        </FarcasterMiniAppProvider>
    );
}

