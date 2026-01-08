"use client";

import { useEffect, useMemo, useState } from "react";

// EVM Imports (RainbowKit + Wagmi)
import {
    RainbowKitProvider,
    darkTheme,
} from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import {
    QueryClient,
    QueryClientProvider,
} from "@tanstack/react-query";
import { WagmiProvider, createConfig, http } from 'wagmi';
import { base } from 'wagmi/chains';

// Solana Imports
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import '@solana/wallet-adapter-react-ui/styles.css';
import { PhantomWalletAdapter, SolflareWalletAdapter } from '@solana/wallet-adapter-wallets';
import { clusterApiUrl } from '@solana/web3.js';

/**
 * Wallet provider specifically for Farcaster miniapp.
 * Includes Farcaster SDK and connector.
 *
 * Follows official Farcaster docs: https://miniapps.farcaster.xyz/docs/guides/wallets
 */
export default function MiniAppWalletProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const [farcasterConnector, setFarcasterConnector] = useState<(() => unknown) | null>(null);

    // Dynamically import Farcaster connector to avoid bundling SDK in main chunk
    useEffect(() => {
        import('@farcaster/miniapp-wagmi-connector').then((module) => {
            setFarcasterConnector(() => module.farcasterMiniApp);
        });
    }, []);

    // Wagmi config with Farcaster connector for miniapp
    // Per official docs: https://miniapps.farcaster.xyz/docs/guides/wallets
    // The Farcaster connector automatically uses SDK's provider for RPC calls
    // We provide http() transport as per docs - the connector handles the actual RPC
    const wagmiConfig = useMemo(() => {
        if (!farcasterConnector) {
            return createConfig({
                chains: [base],
                connectors: [],
                transports: {
                    [base.id]: http(),
                },
                ssr: false,
            });
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const connector = farcasterConnector() as any; // Farcaster connector type from @farcaster/miniapp-wagmi-connector

        // Per Farcaster docs: include http() transport
        // The connector will use SDK's provider when active, avoiding CSP violations
        return createConfig({
            chains: [base],
            transports: {
                [base.id]: http(),
            },
            connectors: [connector],
            ssr: false,
        });
    }, [farcasterConnector]);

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

    return (
        <ConnectionProvider endpoint={endpoint}>
            <WalletProvider wallets={wallets} autoConnect>
                <WalletModalProvider>
                    <WagmiProvider config={wagmiConfig}>
                        <QueryClientProvider client={queryClient}>
                            <RainbowKitProvider
                                theme={darkTheme({
                                    accentColor: '#00D9FF',
                                    accentColorForeground: 'black',
                                    borderRadius: 'small',
                                    fontStack: 'system',
                                    overlayBlur: 'small',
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
