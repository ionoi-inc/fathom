
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner'; // Assuming we strictly add this or use console for MVP

export interface AgentSignal {
    id: string;
    timestamp: Date;
    type: 'BUY' | 'SELL' | 'SWAP';
    tokenIn?: string;
    tokenOut?: string;
    amount?: number;
    confidence: number;
    reason: string;
    source: 'AGENT' | 'BABYLON' | 'COMMUNITY';
}

export function useCopyTrade() {
    // Note: Solana wallet hooks removed - project migrated to Base (EVM)
    // This hook is kept for compatibility but Solana trading functionality is disabled
    const [signals] = useState<AgentSignal[]>([]);
    const [copyTradingEnabled, setCopyTradingEnabled] = useState(false);

    // Fetch recent signals (in production, this would use WebSocket or polling)
    useEffect(() => {
        // Mock: In production, connect to signal service via WebSocket or API
        const fetchSignals = async () => {
            // Placeholder - would fetch from backend API
            // const response = await fetch('/api/signals');
            // const data = await response.json();
            // setSignals(data);
        };

        if (copyTradingEnabled) {
            fetchSignals();
            const interval = setInterval(fetchSignals, 30000); // Poll every 30s
            return () => clearInterval(interval);
        }
    }, [copyTradingEnabled]);

    const executeSwap = useCallback(async (_base64Tx: string): Promise<string | null> => {
        // Note: Solana swap execution disabled - project migrated to Base (EVM)
        // For Base/EVM swaps, use wagmi's useWriteContract or similar
        console.warn("[useCopyTrade] executeSwap called but Solana trading is disabled (migrated to Base/EVM)");
        toast.error("Solana trading is disabled. This project now uses Base (EVM).");
        return null;
    }, []);

    const executeCopyTrade = useCallback(async (_signal: AgentSignal, _amount?: number) => {
        // Note: Solana copy trading disabled - project migrated to Base (EVM)
        console.warn("[useCopyTrade] executeCopyTrade called but Solana trading is disabled (migrated to Base/EVM)");
        throw new Error("Copy trading on Solana is disabled. This project now uses Base (EVM).");
    }, []);

    return {
        executeSwap,
        executeCopyTrade,
        signals,
        copyTradingEnabled,
        setCopyTradingEnabled,
    };
}
