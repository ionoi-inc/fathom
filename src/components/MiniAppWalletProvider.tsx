"use client";

import { useEffect, useMemo, useState } from "react";

// EVM Imports (Wagmi only - NO RainbowKit for miniapp)
import {
    QueryClient,
    QueryClientProvider,
} from "@tanstack/react-query";
import { WagmiProvider, createConfig } from 'wagmi';
import { base } from 'wagmi/chains';
import { http } from 'viem';
import AutoSwitchChain from './AutoSwitchChain';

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
    // Per Farcaster docs: https://miniapps.farcaster.xyz/docs/guides/wallets
    useEffect(() => {
        import('@farcaster/miniapp-wagmi-connector').then((module) => {
            // farcasterMiniApp is a function that returns the connector
            setFarcasterConnector(() => module.farcasterMiniApp);
        });
    }, []);

    // Wagmi config with Farcaster connector for miniapp
    // Per official docs: https://miniapps.farcaster.xyz/docs/guides/wallets
    // The Farcaster connector automatically uses SDK's provider for RPC calls
    // We still provide http() transport as required by wagmi config, but when the connector is active,
    // all RPC calls go through the SDK's provider, preventing CSP violations
    const wagmiConfig = useMemo(() => {
        if (!farcasterConnector) {
            // Before connector loads, use minimal config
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

        // CRITICAL: The Farcaster connector handles ALL RPC via SDK automatically
        // When connector is active, it intercepts RPC calls and routes through SDK provider
        // The http() transport is only a fallback that won't be used when connector is connected
        return createConfig({
            chains: [base],
            transports: {
                [base.id]: http(),
            },
            connectors: [connector],
            ssr: false,
        });
    }, [farcasterConnector]);

    const [queryClient] = useState(() => new QueryClient());

    return (
        <WagmiProvider config={wagmiConfig}>
            <QueryClientProvider client={queryClient}>
                <AutoSwitchChain />
                {children}
            </QueryClientProvider>
        </WagmiProvider>
    );
}
