"use client";

import { useMemo, useState, useEffect } from "react";

// EVM Imports (RainbowKit + Wagmi)
import '@rainbow-me/rainbowkit/styles.css';
import {
    getDefaultConfig,
    RainbowKitProvider,
    darkTheme,
} from '@rainbow-me/rainbowkit';
import { WagmiProvider } from 'wagmi';
import {
    mainnet,
    base,
    arbitrum,
    sepolia,
} from 'wagmi/chains';
import {
    QueryClientProvider,
    QueryClient,
} from "@tanstack/react-query";

// Wagmi Config - Base is the primary network
const config = getDefaultConfig({
    appName: 'Fathom',
    projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || '21fef48091f12692cad574a6f7753643',
    chains: [base], // Default to Base only for now to avoid confusion
    ssr: false, // Client-side only to prevent IndexedDB mismatch
});

const queryClient = new QueryClient();

// Solana Imports
import { ConnectionProvider, WalletProvider } from '@solana/wallet-adapter-react';
import { WalletModalProvider } from '@solana/wallet-adapter-react-ui';
import { PhantomWalletAdapter, SolflareWalletAdapter } from '@solana/wallet-adapter-wallets';
import '@solana/wallet-adapter-react-ui/styles.css';
import { clusterApiUrl } from '@solana/web3.js';

export default function WalletContextProvider({
    children,
}: {
    children: React.ReactNode;
}) {
    const [mounted, setMounted] = useState(false);

    // Solana Wallets
    const wallets = useMemo(
        () => [
            new PhantomWalletAdapter(),
            new SolflareWalletAdapter(),
        ],
        []
    );

    const endpoint = useMemo(() => clusterApiUrl('mainnet-beta'), []);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) return (
        <div className="flex items-center justify-center min-h-screen bg-void-black text-electric-blue font-mono">
            Initializing Secure Enclave...
        </div>
    );

    return (
        <ConnectionProvider endpoint={endpoint}>
            <WalletProvider wallets={wallets} autoConnect>
                <WalletModalProvider>
                    <WagmiProvider config={config}>
                        <QueryClientProvider client={queryClient}>
                            <RainbowKitProvider
                                theme={darkTheme({
                                    accentColor: '#39ff14', // Electric Green/Blue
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
