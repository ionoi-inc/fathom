import { FATHOM_TOKEN_ADDRESS } from '@/lib/constants';
import { useCallback, useEffect, useRef, useState } from 'react';
import { erc20Abi, formatUnits } from 'viem';
import { useAccount, useBalance, useReadContract } from 'wagmi';
import { base } from 'wagmi/chains';

interface AlchemyTokenBalance {
    contractAddress: string;
    tokenBalance: string;
}

interface AlchemyTokenMetadata {
    name: string;
    symbol: string;
    decimals: number;
    logo?: string;
}

interface AlchemyResponse<T> {
    jsonrpc: string;
    id: number;
    result: T;
}

export interface TokenAsset {
    mint: string;
    symbol: string;
    name: string;
    amount: number;
    decimals: number;
    valueUsd?: number;
    image?: string;
    chain: 'SOL' | 'EVM';
}

export interface TransactionRecord {
    signature: string;
    type: 'SWAP' | 'TRANSFER' | 'UNKNOWN';
    date: string;
    amount: string;
    chain?: 'SOL' | 'EVM';
    status: 'SUCCESS' | 'FAIL';
}

export interface PortfolioData {
    tokens: TokenAsset[];
    history: TransactionRecord[];
    totalValueUsd: number;
    loading: boolean;
    error: string | null;
    refresh: () => Promise<void>;
}

export function usePortfolio(): PortfolioData {
    // EVM Hooks (ENABLED) - Frontend is EVM/Base Primary
    const { address: evmAddress, isConnected: isEvmConnected } = useAccount();

    // Native ETH/Base Balance
    const { data: evmNativeBalance } = useBalance({
        address: evmAddress,
        chainId: base.id,
        query: { enabled: !!evmAddress }
    });

    // Fathom Token Balance
    const { data: fathomBalanceData } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: evmAddress ? [evmAddress] : undefined,
        chainId: base.id,
        query: { enabled: !!evmAddress }
    });

    const [alchemyTokens, setAlchemyTokens] = useState<TokenAsset[]>([]);
    const [history, setHistory] = useState<TransactionRecord[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    // Track which address we last fetched for to prevent re-fetching on same address
    const fetchedAddressRef = useRef<string | null>(null);

    // --- EFFECT: Fetch Alchemy Data (Strictly Dependent on Address Only) ---
    useEffect(() => {
        // Reset state on address change
        if (evmAddress !== fetchedAddressRef.current) {
            setAlchemyTokens([]);
            setHistory([]);
        }

        async function loadAlchemyData() {
            if (!isEvmConnected || !evmAddress) return;
            // Prevent duplicate fetch for same address
            if (fetchedAddressRef.current === evmAddress) return;

            fetchedAddressRef.current = evmAddress;
            setLoading(true);
            setError(null);

            try {
                const fetchedAssets: TokenAsset[] = [];
                // Call our Next.js API route which proxies to Alchemy
                const response = await fetch('/api/alchemy/token-balances', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ address: evmAddress })
                });

                if (response.ok) {
                    const data = await response.json() as AlchemyResponse<{ tokenBalances: AlchemyTokenBalance[] }>;
                    if (data.result && data.result.tokenBalances) {
                        const tokenAddresses = data.result.tokenBalances
                            .filter((tb: AlchemyTokenBalance) => BigInt(tb.tokenBalance || '0x0') > BigInt(0))
                            .map((tb: AlchemyTokenBalance) => tb.contractAddress);

                        // Chunk metadata requests to avoid hammering the API route
                        const chunkArray = (arr: string[], size: number) =>
                            Array.from({ length: Math.ceil(arr.length / size) }, (v, i) =>
                                arr.slice(i * size, i * size + size)
                            );

                        // Process in chunks of 5
                        const chunks = chunkArray(tokenAddresses, 5);
                        for (const chunk of chunks) {
                            const chunkPromises = chunk.map(async (address) => {
                                try {
                                    const metaResponse = await fetch('/api/alchemy/token-metadata', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ address })
                                    });

                                    if (metaResponse.ok) {
                                        const metaData = await metaResponse.json() as AlchemyResponse<AlchemyTokenMetadata>;
                                        if (metaData.result) {
                                            const tokenBalance = data.result.tokenBalances.find(
                                                (tb) => tb.contractAddress.toLowerCase() === address.toLowerCase()
                                            );
                                            const decimals = metaData.result.decimals || 18;
                                            const amount = Number(formatUnits(BigInt(tokenBalance?.tokenBalance || '0x0'), decimals));

                                            return {
                                                mint: address,
                                                symbol: metaData.result.symbol || 'UNKNOWN',
                                                name: metaData.result.name || 'Unknown Token',
                                                amount: amount,
                                                decimals: decimals,
                                                chain: 'EVM' as const,
                                                image: metaData.result.logo || undefined
                                            };
                                        }
                                    }
                                } catch (e) {
                                    console.warn(`[Portfolio] Metadata fetch failed for ${address}`, e);
                                }
                                return null;
                            });
                            const resolvedChunk = (await Promise.all(chunkPromises)).filter(Boolean) as TokenAsset[];
                            fetchedAssets.push(...resolvedChunk);
                        }
                    }
                }
                setAlchemyTokens(fetchedAssets);
            } catch (err: unknown) {
                const errorMessage = err instanceof Error ? err.message : 'Failed to fetch portfolio';
                console.error("[Portfolio] Alchemy fetch error:", errorMessage);
                setError(errorMessage);
            } finally {
                setLoading(false);
            }
        }

        loadAlchemyData();
    }, [evmAddress, isEvmConnected]); // DEPENDENCIES LOCKED: Only re-run if address/conn changes

    // --- DERIVED STATE: Combine Wagmi + Alchemy ---
    // This runs on every render but is cheap
    const tokens: TokenAsset[] = [];

    // 1. Add Native ETH (from Wagmi)
    if (evmNativeBalance) {
        tokens.push({
            mint: 'native-base-eth',
            symbol: evmNativeBalance.symbol,
            name: 'Ethereum (Base)',
            amount: Number(evmNativeBalance.formatted),
            decimals: evmNativeBalance.decimals,
            chain: 'EVM',
            image: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'
        });
    }

    // 2. Add FATHOM (from Wagmi)
    if (fathomBalanceData) {
        const amount = Number(formatUnits(fathomBalanceData as bigint, 18));
        // Avoid duplicate if Alchemy also picked it up
        const hasFathomInAlchemy = alchemyTokens.some(t => t.mint.toLowerCase() === FATHOM_TOKEN_ADDRESS.toLowerCase());

        if (amount > 0 && !hasFathomInAlchemy) {
            tokens.push({
                mint: FATHOM_TOKEN_ADDRESS,
                symbol: 'FTHM',
                name: 'Fathom',
                amount: amount,
                decimals: 18,
                chain: 'EVM',
                image: '/fathom-token.png'
            });
        }
    }

    // 3. Add Alchemy Tokens
    tokens.push(...alchemyTokens);

    // 4. Final Filter & Sort
    const MIN_NATIVE_BALANCE = 0.0001;
    const MIN_TOKEN_BALANCE = 0.001;

    const filteredAndSortedTokens = tokens
        .filter(asset => {
            if (asset.mint === 'native-base-eth') return asset.amount >= MIN_NATIVE_BALANCE;
            // Always show FATHOM
            if (asset.mint.toLowerCase() === FATHOM_TOKEN_ADDRESS.toLowerCase()) return asset.amount > 0;
            // Filter dust
            return asset.amount >= MIN_TOKEN_BALANCE;
        })
        .sort((a, b) => {
            if (a.mint === 'native-base-eth') return -1;
            if (b.mint === 'native-base-eth') return 1;
            if (a.mint.toLowerCase() === FATHOM_TOKEN_ADDRESS.toLowerCase()) return -1;
            if (b.mint.toLowerCase() === FATHOM_TOKEN_ADDRESS.toLowerCase()) return 1;
            return b.amount - a.amount;
        });

    const refresh = useCallback(async () => {
        // Manual reset logic...
        fetchedAddressRef.current = null;
        // In a real app we would force a re-run of the effect or specific logic
    }, []);

    const totalValueUsd = 0; // Placeholder until price feed is integrated

    return {
        tokens: filteredAndSortedTokens,
        history,
        totalValueUsd,
        loading,
        error,
        refresh
    };
}
