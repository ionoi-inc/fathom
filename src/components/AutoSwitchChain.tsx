"use client";

import { useAccount, useSwitchChain } from 'wagmi';
import { base } from 'wagmi/chains';
import { useEffect } from 'react';

/**
 * Automatically switches wallet to Base network when connected on wrong chain
 * This component should be placed inside WagmiProvider
 */
export default function AutoSwitchChain() {
    const { isConnected, chain } = useAccount();
    const { switchChain, isPending: isSwitching } = useSwitchChain();

    useEffect(() => {
        // Only auto-switch if wallet is connected and on wrong chain
        if (isConnected && chain && chain.id !== base.id && !isSwitching) {
            // Check if the wallet supports Base network
            if (switchChain) {
                console.log(`[AutoSwitchChain] Wallet on chain ${chain.id}, switching to Base (${base.id})...`);
                try {
                    switchChain({ chainId: base.id });
                } catch (error: any) {
                    // Silently handle errors (user might reject the switch)
                    console.warn('[AutoSwitchChain] Failed to switch chain:', error?.message || error);
                }
            }
        }
    }, [isConnected, chain, switchChain, isSwitching]);

    return null; // This component doesn't render anything
}
