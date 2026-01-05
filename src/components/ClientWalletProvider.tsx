'use client';

import dynamic from 'next/dynamic';
import React from 'react';

// Dynamically import the actual provider with SSR disabled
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
