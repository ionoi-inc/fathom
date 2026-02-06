"use client";

import { useMemo, useState, useEffect } from "react";

// CRITICAL: NO top-level imports from @rainbow-me/rainbowkit
// All RainbowKit imports are done dynamically inside the component to prevent
// RainbowKit from being bundled into miniapp routes
// This is the ONLY way to ensure complete separation

import {
    QueryClient,
    QueryClientProvider,
} from "@tanstack/react-query";
import { WagmiProvider, createConfig } from 'wagmi';
import {
    base,
} from 'wagmi/chains';
import { http } from 'wagmi';
import AutoSwitchChain from './AutoSwitchChain';

// Solana Imports
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
// CRITICAL: Solana CSS import removed - it's now imported in the website layout only
// This prevents Solana wallet adapter CSS from being bundled into miniapp routes
import { PhantomWalletAdapter, SolflareWalletAdapter } from '@solana/wallet-adapter-wallets';
import { clusterApiUrl } from '@solana/web3.js';



/**
 * Wallet provider for regular webpage (non-miniapp routes).
 * Uses RainbowKit with standard connectors.
 *
 * CRITICAL SEPARATION: This component is ONLY used in the regular webpage layout ([locale]/*), NEVER in miniapp routes (/miniapp/*).
 * Miniapp routes use MiniAppWalletProvider instead.
 *
 * IMPORTANT: getDefaultConfig is called inside useMemo, so it only executes when this component renders.
 * However, the CSS imports above will be bundled by Next.js. This is acceptable as long as this component
 * is never imported or rendered in miniapp routes.
 */
export default function WalletContextProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    // SAFETY CHECK: Prevent this component from rendering in miniapp routes
    // This is a defense-in-depth measure - the component should never be imported in miniapp routes
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/miniapp')) {
        console.error('[WalletContextProvider] CRITICAL: This component should NEVER be used in miniapp routes! Use MiniAppWalletProvider instead.');
        // Return children without wallet providers to prevent WalletConnect initialization
        return <>{children}</>;
    }

    // CRITICAL: Dynamically import RainbowKit ONLY when component renders
    // This prevents RainbowKit from being bundled into miniapp routes
    // Top-level imports would cause RainbowKit to be evaluated even if component never renders
    const [rainbowKitModules, setRainbowKitModules] = useState<{
        RainbowKitProvider: any;
        darkTheme: any;
        getDefaultConfig: any;
    } | null>(null);

    useEffect(() => {
        // Dynamically import RainbowKit only when this component actually mounts
        // This ensures it's NOT included in miniapp bundle
        import('@rainbow-me/rainbowkit').then((mod) => {
            setRainbowKitModules({
                RainbowKitProvider: mod.RainbowKitProvider,
                darkTheme: mod.darkTheme,
                getDefaultConfig: mod.getDefaultConfig,
            });
        }).catch((err) => {
            console.error('[WalletContextProvider] Failed to load RainbowKit:', err);
        });
    }, []);

    // CRITICAL: getDefaultConfig is called INSIDE the component, not at module level
    // This ensures WalletConnect only initializes when this component actually renders
    // Standard RainbowKit config for regular webpage (NO Farcaster SDK)
    // NOTE: To fix "Origin not found on Allowlist" error, add your domain to WalletConnect/Reown:
    // 1. Go to https://cloud.reown.com
    // 2. Select your project (ID: 21fef48091f12692cad574a6f7753643)
    // 3. Navigate to App Settings -> Allowed Domains
    // 4. Add: https://fathomtheabyss.xyz
    // NOTE: This is separate from Privy - both services need the domain allowlisted
    const wagmiConfig = useMemo(() => {
        if (!rainbowKitModules) {
            // Temporary config while RainbowKit loads - minimal config with no connectors
            return createConfig({
                chains: [base],
                connectors: [],
                transports: {
                    [base.id]: http(),
                },
                ssr: false,
            });
        }
        return rainbowKitModules.getDefaultConfig({
            appName: 'Fathom',
            projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || '21fef48091f12692cad574a6f7753643',
            chains: [base],
            ssr: false,
        });
    }, [rainbowKitModules]);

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

    // Don't render RainbowKit providers until RainbowKit is loaded
    // wagmiConfig is always valid (uses temporary config if RainbowKit not loaded)
    if (!rainbowKitModules) {
        return (
            <ConnectionProvider endpoint={endpoint}>
                <WalletProvider wallets={wallets} autoConnect>
                    <WalletModalProvider>
                        <WagmiProvider config={wagmiConfig}>
                            <QueryClientProvider client={queryClient}>
                                {children}
                            </QueryClientProvider>
                        </WagmiProvider>
                    </WalletModalProvider>
                </WalletProvider>
            </ConnectionProvider>
        );
    }

    const { RainbowKitProvider, darkTheme } = rainbowKitModules;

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
                                <AutoSwitchChain />
                                {children}
                            </RainbowKitProvider>
                        </QueryClientProvider>
                    </WagmiProvider>
                </WalletModalProvider>
            </WalletProvider>
        </ConnectionProvider>
    );
}
