'use client';

import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';

/**
 * ConnectButton component ONLY for regular webpage (non-miniapp).
 * Dynamically imports RainbowKit's ConnectButton to avoid bundling it in miniapp routes.
 *
 * CRITICAL: This component should NEVER be used in miniapp routes (/miniapp/*).
 * Miniapp routes should use Farcaster connector via Wagmi hooks directly.
 */
const ConnectButton = dynamic(
    () => {
        // Runtime guard: Prevent loading RainbowKit in miniapp routes
        if (typeof window !== 'undefined' && window.location.pathname.startsWith('/miniapp')) {
            console.error('[WebConnectButton] CRITICAL: This component should NEVER be used in miniapp routes!');
            // Return a no-op component instead of loading RainbowKit
            return Promise.resolve({ default: () => null });
        }
        return import('@rainbow-me/rainbowkit').then((mod) => mod.ConnectButton);
    },
    { ssr: false }
);

// Type for ConnectButton props (matches RainbowKit's ConnectButton)
type ConnectButtonProps = {
    showBalance?: boolean;
    chainStatus?: 'full' | 'icon' | 'name' | 'none';
    accountStatus?: 'full' | 'avatar' | 'address';
    [key: string]: any;
};

export default function WebConnectButton(props: ConnectButtonProps) {
    // Additional runtime check
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/miniapp')) {
        console.error('[WebConnectButton] CRITICAL: This component should NEVER be used in miniapp routes!');
        return null;
    }
    return <ConnectButton {...props} />;
}

