import { ethers } from 'ethers';
import { FATHOM_TOKEN_ADDRESS } from './constants';

/**
 * OHLCV Candle data structure
 */
export interface Candle {
    timestamp: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

/**
 * Current price data with metadata
 */
export interface PriceData {
    price: number;
    volume24h: number;
    liquidity: number;
    priceChange24h: number;
    timestamp: number;
}

/**
 * Uniswap V3 Pool ABI (minimal - just what we need)
 */
const UNISWAP_V3_POOL_ABI = [
    'function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)',
    'function liquidity() external view returns (uint128)',
    'function token0() external view returns (address)',
    'function token1() external view returns (address)',
];

/**
 * FATHOM Price Oracle for Base Network
 * Fetches real-time price data from Uniswap V3 and Aerodrome DEXs
 */
export class FathomPriceService {
    private provider: ethers.Provider;
    private baseRpcUrl: string;
    private historicalData: Map<string, Candle[]> = new Map(); // timeframe -> candles

    // Price cache with 15-minute TTL
    private priceCache: { price: number; timestamp: number } | null = null;
    private readonly PRICE_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

    // Base Network DEX Pool Addresses (will need to be updated with actual deployed pools)
    private readonly UNISWAP_V3_POOL = '0x0000000000000000000000000000000000000000'; // TODO: Update with actual pool
    private readonly WETH_ADDRESS = '0x4200000000000000000000000000000000000006'; // Base WETH
    private readonly BASE_CHAIN_ID = 8453;

    constructor(baseRpcUrl: string) {
        this.baseRpcUrl = baseRpcUrl;
        this.provider = new ethers.JsonRpcProvider(baseRpcUrl);
    }

    /**
     * Get current FATHOM price in USD (with 15-minute caching)
     */
    async getCurrentPrice(): Promise<number> {
        // Check cache first
        if (this.priceCache && (Date.now() - this.priceCache.timestamp) < this.PRICE_CACHE_TTL_MS) {
            return this.priceCache.price;
        }

        // Try DexScreener first (free, fast)
        try {
            const price = await this.fetchPriceFromDexScreener();
            this.priceCache = { price, timestamp: Date.now() };
            return price;
        } catch (error: any) {
            console.warn('[FathomPriceService] DexScreener failed, trying 0x API...');
        }

        // Fallback to 0x API swap simulation
        try {
            const price = await this.fetchPriceFrom0xAPI();
            this.priceCache = { price, timestamp: Date.now() };
            return price;
        } catch (error: any) {
            console.error('[FathomPriceService] All price sources failed:', error.message);
            // Return cached price if available (even if stale)
            if (this.priceCache) {
                console.warn('[FathomPriceService] Using stale cached price');
                return this.priceCache.price;
            }
            // Last resort: return mock price
            return 0.05;
        }
    }

    /**
     * Get FATHOM price in USD (alias for getCurrentPrice)
     */
    async getFathomPriceUSD(): Promise<number> {
        return this.getCurrentPrice();
    }

    /**
     * Get FATHOM total supply
     */
    async getTotalSupply(): Promise<number> {
        return 1000000000; // 1 Billion FTHM
    }

    /**
     * Get current FATHOM Market Cap in USD
     * Uses market cap from DexScreener (actual circulating supply) if available,
     * otherwise falls back to price × total supply
     */
    async getMarketCap(): Promise<number> {
        // Check if we have a cached market cap from DexScreener
        if (this.marketCapCache && (Date.now() - this.marketCapCache.timestamp) < this.MARKET_CAP_CACHE_TTL_MS) {
            return this.marketCapCache.mcap;
        }

        // Fetch price (which will also cache market cap if available)
        const price = await this.getCurrentPrice();

        // If we got market cap from the fetch, use it
        if (this.marketCapCache && (Date.now() - this.marketCapCache.timestamp) < this.MARKET_CAP_CACHE_TTL_MS) {
            return this.marketCapCache.mcap;
        }

        // Fallback: calculate from price × total supply (less accurate)
        const supply = await this.getTotalSupply();
        return price * supply;
    }

    /**
     * Get FATHOM price at a specific timestamp (for historical calculations)
     * For now, uses current price as approximation (could be enhanced with historical data)
     */
    async getFathomPriceUSDAtTimestamp(timestamp: number): Promise<number | null> {
        // For historical prices, we'd need to query historical data
        // For now, use current price as approximation
        // TODO: Implement proper historical price lookup
        try {
            return await this.getCurrentPrice();
        } catch (error) {
            return null;
        }
    }

    /**
     * Fetch price from Uniswap V3 pool on Base
     */
    private async fetchPriceFromDEX(): Promise<number> {
        try {
            const poolContract = new ethers.Contract(
                this.UNISWAP_V3_POOL,
                UNISWAP_V3_POOL_ABI,
                this.provider
            );

            const [slot0, token0, token1] = await Promise.all([
                poolContract.slot0(),
                poolContract.token0(),
                poolContract.token1(),
            ]);

            const sqrtPriceX96 = slot0.sqrtPriceX96;

            // Calculate price from sqrtPriceX96
            // Price = (sqrtPriceX96 / 2^96)^2
            const price = this.sqrtPriceX96ToPrice(sqrtPriceX96, token0, token1);

            // If paired with WETH, multiply by ETH price to get USD value
            // For now, assume $2500 ETH price (would fetch in production)
            const ethPriceUSD = 2500;
            return price * ethPriceUSD;
        } catch (error: any) {
            console.error('[FathomPriceService] DEX fetch failed:', error.message);
            throw error;
        }
    }

    /**
     * Fetch price from DexScreener API (primary method)
     * Also caches market cap for direct use
     */
    private marketCapCache: { mcap: number; timestamp: number } | null = null;
    private readonly MARKET_CAP_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

    private async fetchPriceFromDexScreener(): Promise<number> {
        try {
            const response = await fetch(
                `https://api.dexscreener.com/latest/dex/tokens/${FATHOM_TOKEN_ADDRESS}`
            );

            if (!response.ok) {
                throw new Error(`API returned ${response.status}`);
            }

            const data = await response.json();

            if (data.pairs && data.pairs.length > 0) {
                // Find the pair with highest liquidity
                const bestPair = data.pairs.reduce((max: any, pair: any) =>
                    (pair.liquidity?.usd || 0) > (max.liquidity?.usd || 0) ? pair : max
                );

                const price = parseFloat(bestPair.priceUsd);
                if (isNaN(price) || price <= 0) {
                    throw new Error('Invalid price from DexScreener');
                }

                // Cache market cap from DexScreener (uses actual circulating supply)
                const mcap = bestPair.fdv || bestPair.marketCap;
                if (mcap && parseFloat(mcap) > 0) {
                    this.marketCapCache = {
                        mcap: parseFloat(mcap),
                        timestamp: Date.now()
                    };
                }

                return price;
            }

            throw new Error('No pairs found');
        } catch (error: any) {
            console.error('[FathomPriceService] DexScreener fetch failed:', error.message);
            throw error;
        }
    }

    /**
     * Fetch price via 0x API swap simulation (fallback)
     */
    private async fetchPriceFrom0xAPI(): Promise<number> {
        try {
            // Simulate swap: 1 WETH → FATHOM
            const sellAmount = '1000000000000000000'; // 1 WETH (18 decimals)
            const oxApiKey = process.env.OX_API_KEY || '';

            const params = new URLSearchParams({
                sellToken: this.WETH_ADDRESS,
                buyToken: FATHOM_TOKEN_ADDRESS,
                sellAmount,
                chainId: this.BASE_CHAIN_ID.toString(),
                slippagePercentage: '1'
            });

            const url = `https://api.0x.org/swap/v1/quote?${params.toString()}`;
            const headers: HeadersInit = { 'accept': 'application/json' };
            if (oxApiKey) {
                headers['0x-api-key'] = oxApiKey;
            }

            const response = await fetch(url, { headers });
            if (!response.ok) {
                throw new Error(`0x API returned ${response.status}`);
            }

            const data = await response.json();
            const buyAmount = data.buyAmount;
            if (!buyAmount) {
                throw new Error('No buyAmount in 0x response');
            }

            // Get ETH price
            const ethPriceResponse = await fetch(
                'https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd'
            );
            let ethPrice = 3000; // Default fallback
            if (ethPriceResponse.ok) {
                const ethData = await ethPriceResponse.json();
                ethPrice = ethData?.ethereum?.usd || 3000;
            }

            // Calculate FATHOM price: (1 WETH in USD) / (FATHOM received)
            const fathomReceived = parseFloat(buyAmount) / 1e18;
            const fathomPriceUSD = ethPrice / fathomReceived;

            if (isNaN(fathomPriceUSD) || fathomPriceUSD <= 0) {
                throw new Error('Invalid price calculation from 0x');
            }

            return fathomPriceUSD;
        } catch (error: any) {
            console.error('[FathomPriceService] 0x API fetch failed:', error.message);
            throw error;
        }
    }

    /**
     * Fetch price from DexScreener API (fallback - kept for backward compatibility)
     */
    private async fetchPriceFromAPI(): Promise<number> {
        return this.fetchPriceFromDexScreener();
    }

    /**
     * Get current price data with metadata
     */
    async getPriceData(): Promise<PriceData> {
        const currentPrice = await this.getCurrentPrice();
        const priceData24hAgo = await this.getPriceAt(Date.now() - 24 * 60 * 60 * 1000);

        const priceChange24h = priceData24hAgo
            ? ((currentPrice - priceData24hAgo) / priceData24hAgo) * 100
            : 0;

        return {
            price: currentPrice,
            volume24h: await this.get24hVolume(),
            liquidity: await this.getTotalLiquidity(),
            priceChange24h,
            timestamp: Date.now(),
        };
    }

    /**
     * Get historical OHLCV candles
     * @param timeframe - '1m', '5m', '15m', '1h', '1d'
     * @param limit - number of candles to return
     */
    async getCandles(timeframe: string, limit: number = 100): Promise<Candle[]> {
        const cacheKey = `${timeframe}_${limit}`;

        // Return cached if available
        if (this.historicalData.has(cacheKey)) {
            return this.historicalData.get(cacheKey)!;
        }

        // Fetch from API or generate mock data
        const candles = await this.fetchHistoricalCandles(timeframe, limit);
        this.historicalData.set(cacheKey, candles);

        return candles;
    }

    /**
     * Fetch historical candles from DexScreener or generate mock
     */
    private async fetchHistoricalCandles(timeframe: string, limit: number): Promise<Candle[]> {
        // For MVP, generate mock candles with realistic patterns
        // In production, would fetch from DexScreener API or build custom indexer
        return this.generateMockCandles(timeframe, limit);
    }

    /**
     * Generate mock candles for testing (realistic price action)
     */
    private generateMockCandles(timeframe: string, limit: number): Candle[] {
        const candles: Candle[] = [];
        const basePrice = 0.05; // $0.05 starting price
        let currentPrice = basePrice;

        const timeframeMs: Record<string, number> = {
            '1m': 60 * 1000,
            '5m': 5 * 60 * 1000,
            '15m': 15 * 60 * 1000,
            '1h': 60 * 60 * 1000,
            '1d': 24 * 60 * 60 * 1000,
        };

        const intervalMs = timeframeMs[timeframe] || timeframeMs['15m'];
        const now = Date.now();

        for (let i = limit - 1; i >= 0; i--) {
            const timestamp = now - i * intervalMs;

            // Simulate realistic price movements (random walk with trend)
            const volatility = 0.02; // 2% volatility
            const trend = 0.0001; // slight upward trend
            const change = (Math.random() - 0.5) * 2 * volatility + trend;

            const open = currentPrice;
            const close = currentPrice * (1 + change);
            const high = Math.max(open, close) * (1 + Math.random() * 0.01);
            const low = Math.min(open, close) * (1 - Math.random() * 0.01);
            const volume = Math.random() * 10000 + 5000; // Random volume

            candles.push({
                timestamp,
                open,
                high,
                low,
                close,
                volume,
            });

            currentPrice = close;
        }

        return candles;
    }

    /**
     * Get price at specific timestamp
     */
    private async getPriceAt(timestamp: number): Promise<number | null> {
        const candles = await this.getCandles('1h', 24);
        const closestCandle = candles.reduce((prev, curr) =>
            Math.abs(curr.timestamp - timestamp) < Math.abs(prev.timestamp - timestamp) ? curr : prev
        );

        return closestCandle ? closestCandle.close : null;
    }

    /**
     * Get 24h trading volume
     */
    private async get24hVolume(): Promise<number> {
        const candles = await this.getCandles('1h', 24);
        return candles.reduce((sum, candle) => sum + candle.volume, 0);
    }

    /**
     * Get total liquidity across all pools
     */
    private async getTotalLiquidity(): Promise<number> {
        try {
            // Would query pool contracts in production
            // Mock for now
            return 500000; // $500k liquidity
        } catch (error) {
            return 0;
        }
    }

    /**
     * Convert Uniswap V3 sqrtPriceX96 to actual price
     */
    private sqrtPriceX96ToPrice(sqrtPriceX96: bigint, token0: string, token1: string): number {
        const Q96 = BigInt(2) ** BigInt(96);
        const price = Number(sqrtPriceX96) ** 2 / Number(Q96) ** 2;

        // Adjust for token decimals and order (FATHOM vs WETH)
        const isFathomToken0 = token0.toLowerCase() === FATHOM_TOKEN_ADDRESS.toLowerCase();

        return isFathomToken0 ? price : 1 / price;
    }

    /**
     * Calculate token data for QuantFactorService
     */
    async getTokenDataForFactors(): Promise<{
        prices: number[];
        volumes: number[];
        timestamps: number[];
    }> {
        const candles = await this.getCandles('1h', 252); // ~10 days of hourly data

        return {
            prices: candles.map((c) => c.close),
            volumes: candles.map((c) => c.volume),
            timestamps: candles.map((c) => c.timestamp),
        };
    }

    /**
     * Clear cache (useful for testing)
     */
    clearCache(): void {
        this.historicalData.clear();
    }
}
