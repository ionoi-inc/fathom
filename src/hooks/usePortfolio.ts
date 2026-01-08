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
    const [prices, setPrices] = useState<Record<string, number>>({});
    const [history, setHistory] = useState<TransactionRecord[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    // Track which address we last fetched for to prevent re-fetching on same address
    const fetchedAddressRef = useRef<string | null>(null);

    const WETH_ADDRESS = '0x4200000000000000000000000000000000000006';
    const USDC_ADDRESS = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'; // Base USDC

    // USDC Balance (Wagmi Read) - Standardize critical assets
    const { data: usdcBalanceData } = useReadContract({
        address: USDC_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: evmAddress ? [evmAddress] : undefined,
        chainId: base.id,
        query: { enabled: !!evmAddress }
    });

    // --- EFFECT: Fetch Alchemy Data & Prices (Optimized) ---
    useEffect(() => {
        // Reset state on address change
        if (evmAddress !== fetchedAddressRef.current) {
            setAlchemyTokens([]);
            setHistory([]);
            setPrices({});
        }

        async function loadData() {
            if (!isEvmConnected || !evmAddress) return;
            // Prevent duplicate fetch for same address
            if (fetchedAddressRef.current === evmAddress) return;

            fetchedAddressRef.current = evmAddress;
            setLoading(true);
            setError(null);

            // CORE TOKENS WE ALWAYS NEED PRICES FOR
            const CORE_TOKENS = [WETH_ADDRESS, FATHOM_TOKEN_ADDRESS, USDC_ADDRESS];
            const tokensToPrice = new Set<string>(CORE_TOKENS);
            const fetchedAssets: TokenAsset[] = [];

            try {
                // Call our Next.js API route which proxies to Alchemy
                const response = await fetch('/api/alchemy/token-balances', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ address: evmAddress })
                });

                if (response.ok) {
                    const data = await response.json() as AlchemyResponse<{ tokenBalances: AlchemyTokenBalance[] }>;
                    if (data.result && data.result.tokenBalances) {
                        // 1. Filter tokens with balance > 0
                        const contentBalances = data.result.tokenBalances
                            .filter((tb: AlchemyTokenBalance) => BigInt(tb.tokenBalance || '0x0') > BigInt(0));

                        // Add discovered tokens to pricing set
                        contentBalances.forEach(tb => tokensToPrice.add(tb.contractAddress));

                        // 4. Fetch Metadata (Optimized: Filter DUST & Known Tokens)
                        const knownTokens = CORE_TOKENS.map(t => t.toLowerCase());

                        const unknownTokens = contentBalances
                            .map(tb => tb.contractAddress)
                            .filter(addr => !knownTokens.includes(addr.toLowerCase()));

                        // Allow fewer parallel requests (3) to be nice to API
                        const chunkArray = (arr: string[], size: number) =>
                            Array.from({ length: Math.ceil(arr.length / size) }, (v, i) =>
                                arr.slice(i * size, i * size + size)
                            );

                        const chunks = chunkArray(unknownTokens, 3);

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
                                            const tokenBalance = contentBalances.find(
                                                (tb) => tb.contractAddress.toLowerCase() === address.toLowerCase()
                                            );
                                            const decimals = metaData.result.decimals || 18;
                                            const amount = Number(formatUnits(BigInt(tokenBalance?.tokenBalance || '0x0'), decimals));

                                            if (amount < 0.000001) return null; // Ignore dust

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
                                    // Silent fail on metadata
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
                // Error handling but don't clear state if we have partials
                console.warn("[Portfolio] Alchemy fetch warning", err);
            } finally {
                // ALWAYS FETCH PRICES regardless of alchemy success
                try {
                    const priceRes = await fetch('/api/prices', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ addresses: Array.from(tokensToPrice) })
                    });
                    if (priceRes.ok) {
                        const priceData = await priceRes.json();
                        if (priceData.prices) {
                            setPrices(priceData.prices);
                        }
                    }
                } catch (priceErr) {
                    console.warn('[Portfolio] Failed to fetch prices', priceErr);
                }

                setLoading(false);
            }
        }

        loadData();
    }, [evmAddress, isEvmConnected]);

    // --- DERIVED STATE: Combine Wagmi + Alchemy & Apply Prices ---
    const tokens: TokenAsset[] = [];
    let calculatedTotal = 0;

    // Helper to get price safely
    // UPDATED: Coerce to Number to handle string/number mismatches
    const getPrice = (addr: string) => {
        const normalizedAddr = addr.toLowerCase();
        let val: string | number = 0;

        if (prices[normalizedAddr] !== undefined) val = prices[normalizedAddr];
        else if (prices[addr] !== undefined) val = prices[addr];
        else {
            const key = Object.keys(prices).find(k => k.toLowerCase() === normalizedAddr);
            if (key) val = prices[key];
        }

        return Number(val) || 0;
    };

    // 1. Add Native ETH (Wagmi)
    if (evmNativeBalance) {
        const ethPrice = getPrice(WETH_ADDRESS);
        const ethValue = Number(evmNativeBalance.formatted) * ethPrice;

        tokens.push({
            mint: 'native-base-eth',
            symbol: evmNativeBalance.symbol,
            name: 'Ethereum (Base)',
            amount: Number(evmNativeBalance.formatted),
            decimals: evmNativeBalance.decimals,
            chain: 'EVM',
            valueUsd: ethValue,
            image: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/info/logo.png'
        });
        calculatedTotal += ethValue;
    }

    // 2. Add USDC (Wagmi)
    if (usdcBalanceData) {
        const amount = Number(formatUnits(usdcBalanceData as bigint, 6)); // USDC has 6 decimals
        if (amount > 0) {
            const usdcPrice = getPrice(USDC_ADDRESS) || 1.00; // Fallback to peg
            const usdcValue = amount * usdcPrice;

            tokens.push({
                mint: USDC_ADDRESS,
                symbol: 'USDC',
                name: 'USD Coin',
                amount: amount,
                decimals: 6,
                chain: 'EVM',
                valueUsd: usdcValue,
                image: 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/ethereum/assets/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png'
            });
            calculatedTotal += usdcValue;
        }
    }

    // 3. Add FATHOM (Wagmi)
    if (fathomBalanceData) {
        const amount = Number(formatUnits(fathomBalanceData as bigint, 18));
        if (amount > 0) {
            const fthmPrice = getPrice(FATHOM_TOKEN_ADDRESS);
            const fthmValue = amount * fthmPrice;

            tokens.push({
                mint: FATHOM_TOKEN_ADDRESS,
                symbol: 'FTHM',
                name: 'Fathom',
                amount: amount,
                decimals: 18,
                chain: 'EVM',
                valueUsd: fthmValue,
                image: '/fathom-token.png'
            });
            calculatedTotal += fthmValue;
        }
    }

    // 4. Add Alchemy Tokens (ALL)
    alchemyTokens.forEach(token => {
        // Skip tokens we handle manually
        if (token.mint.toLowerCase() === FATHOM_TOKEN_ADDRESS.toLowerCase()) return;
        if (token.mint.toLowerCase() === USDC_ADDRESS.toLowerCase()) return;

        const price = getPrice(token.mint);
        const value = token.amount * price;

        // Update token with value
        const enrichedToken = { ...token, valueUsd: value };
        tokens.push(enrichedToken);
        calculatedTotal += value;
    });

    // 5. Final Sort
    const filteredAndSortedTokens = tokens
        .sort((a, b) => (b.valueUsd || 0) - (a.valueUsd || 0));

    const refresh = useCallback(async () => {
        fetchedAddressRef.current = null;
        // Trigger re-fetch logic if needed
    }, []);

    return {
        tokens: filteredAndSortedTokens,
        history,
        totalValueUsd: calculatedTotal,
        loading,
        error,
        refresh
    };
}
