'use client';

import dynamic from 'next/dynamic';
import React from 'react';

/**
 * CRITICAL SEPARATION: This provider is ONLY for website routes ([locale]/*), NEVER for miniapp routes (/miniapp/*)
 *
 * Miniapp routes use MiniAppProviders from @/components/miniapp/MiniAppProviders
 *
 * This wrapper uses dynamic imports to prevent WalletContextProvider from being bundled into miniapp routes.
 * However, if this component is imported anywhere in miniapp routes, it will still load WalletContextProvider.
 *
 * NEVER import this component in:
 * - /src/app/miniapp/** files
 * - /src/components/miniapp/** files
 * - Any component used by miniapp routes
 */
const WalletContextProvider = dynamic(
    () => import('./WalletContextProvider'),
    { ssr: false }
);

export default function ClientWalletProvider({
    children
}: {
    children: React.ReactNode
}) {
    return (
        <WalletContextProvider>
            {children}
        </WalletContextProvider>
    );
}
