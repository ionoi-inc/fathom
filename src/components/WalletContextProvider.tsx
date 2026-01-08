"use client";

import { useEffect, useMemo, useState } from "react";

// EVM Imports (RainbowKit + Wagmi)
import {
    RainbowKitProvider,
    darkTheme,
    getDefaultConfig,
} from '@rainbow-me/rainbowkit';
// RainbowKit styles - only loaded in non-miniapp routes
// Miniapp routes use their own layout that doesn't import this component
import '@rainbow-me/rainbowkit/styles.css';
import {
    QueryClient,
    QueryClientProvider,
} from "@tanstack/react-query";
import { WagmiProvider } from 'wagmi';
import {
    base,
} from 'wagmi/chains';




// Solana Imports
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import '@solana/wallet-adapter-react-ui/styles.css';
import { PhantomWalletAdapter, SolflareWalletAdapter } from '@solana/wallet-adapter-wallets';
import { clusterApiUrl } from '@solana/web3.js';



export default function WalletContextProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const [isInMiniapp, setIsInMiniapp] = useState(false);
    const [isDetecting, setIsDetecting] = useState(true);

    // Detect miniapp context without importing Farcaster SDK upfront
    // This prevents the SES lockdown from being loaded on the main site
    useEffect(() => {
        const detectMiniapp = async () => {
            if (typeof window === 'undefined') {
                setIsDetecting(false);
                return;
            }

            try {
                // Check URL parameters or other indicators that we're in a miniapp
                const urlParams = new URLSearchParams(window.location.search);
                const isMiniappUrl = window.location.pathname.startsWith('/miniapp') ||
                                    urlParams.has('miniapp') ||
                                    window.location.pathname === '/app/miniapp';

                setIsInMiniapp(isMiniappUrl);
            } catch {
                setIsInMiniapp(false);
            } finally {
                setIsDetecting(false);
            }
        };

        detectMiniapp();
    }, []);

    // Create config based on miniapp detection - useMemo to avoid recreating
    const wagmiConfig = useMemo(() => {
        if (isInMiniapp) {
            // In miniapp: will be handled by separate miniapp page with Farcaster SDK
            // For now, return basic config
            return getDefaultConfig({
                appName: 'Fathom',
                projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || '21fef48091f12692cad574a6f7753643',
                chains: [base],
                ssr: false,
            });
        } else {
            // Outside miniapp: Standard RainbowKit connectors (NO Farcaster SDK)
            return getDefaultConfig({
                appName: 'Fathom',
                projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || '21fef48091f12692cad574a6f7753643',
                chains: [base],
                ssr: false,
            });
        }
    }, [isInMiniapp]);

    // Solana Wallets
    const wallets = useMemo(
        () => [
            new PhantomWalletAdapter(),
            new SolflareWalletAdapter(),
        ],
        []
    );

    const endpoint = useMemo(() => clusterApiUrl('mainnet-beta'), []);

    const [queryClient] = useState(() => new QueryClient());

    // Don't render until detection is complete
    if (isDetecting) {
        return <div>Loading wallet...</div>;
    }

    return (
        <ConnectionProvider endpoint={endpoint}>
            <WalletProvider wallets={wallets} autoConnect>
                <WalletModalProvider>
                    <WagmiProvider config={wagmiConfig}>
                        <QueryClientProvider client={queryClient}>
                            <RainbowKitProvider
                                theme={darkTheme({
                                    accentColor: '#00D9FF', // Electric Blue (biolum-cyan)
                                    accentColorForeground: 'black',
                                })}
                            >
                                {children}
                            </RainbowKitProvider>
                        </QueryClientProvider>
                    </WagmiProvider>
                </WalletModalProvider>
            </WalletProvider>
        </ConnectionProvider>
    );
}
