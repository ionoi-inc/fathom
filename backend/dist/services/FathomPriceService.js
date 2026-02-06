"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FathomPriceService = void 0;
const ethers_1 = require("ethers");
const constants_1 = require("./constants");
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
class FathomPriceService {
    provider;
    baseRpcUrl;
    historicalData = new Map(); // timeframe -> candles
    // Price cache with 15-minute TTL
    priceCache = null;
    PRICE_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
    // Base Network DEX Pool Addresses (will need to be updated with actual deployed pools)
    UNISWAP_V3_POOL = '0x0000000000000000000000000000000000000000'; // TODO: Update with actual pool
    WETH_ADDRESS = '0x4200000000000000000000000000000000000006'; // Base WETH
    BASE_CHAIN_ID = 8453;
    constructor(baseRpcUrl) {
        this.baseRpcUrl = baseRpcUrl;
        this.provider = new ethers_1.ethers.JsonRpcProvider(baseRpcUrl);
    }
    /**
     * Get current FATHOM price in USD (with 15-minute caching)
     */
    async getCurrentPrice() {
        // Check cache first
        if (this.priceCache && (Date.now() - this.priceCache.timestamp) < this.PRICE_CACHE_TTL_MS) {
            return this.priceCache.price;
        }
        // Try DexScreener first (free, fast)
        try {
            const price = await this.fetchPriceFromDexScreener();
            this.priceCache = { price, timestamp: Date.now() };
            return price;
        }
        catch (error) {
            console.warn('[FathomPriceService] DexScreener failed, trying 0x API...');
        }
        // Fallback to 0x API swap simulation
        try {
            const price = await this.fetchPriceFrom0xAPI();
            this.priceCache = { price, timestamp: Date.now() };
            return price;
        }
        catch (error) {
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
    async getFathomPriceUSD() {
        return this.getCurrentPrice();
    }
    /**
     * Get FATHOM total supply
     */
    async getTotalSupply() {
        return 1000000000; // 1 Billion FTHM
    }
    /**
     * Get current FATHOM Market Cap in USD
     * Uses market cap from DexScreener (actual circulating supply) if available,
     * otherwise falls back to price × total supply
     */
    async getMarketCap() {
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
    async getFathomPriceUSDAtTimestamp(timestamp) {
        // For historical prices, we'd need to query historical data
        // For now, use current price as approximation
        // TODO: Implement proper historical price lookup
        try {
            return await this.getCurrentPrice();
        }
        catch (error) {
            return null;
        }
    }
    /**
     * Fetch price from Uniswap V3 pool on Base
     */
    async fetchPriceFromDEX() {
        try {
            const poolContract = new ethers_1.ethers.Contract(this.UNISWAP_V3_POOL, UNISWAP_V3_POOL_ABI, this.provider);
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
        }
        catch (error) {
            console.error('[FathomPriceService] DEX fetch failed:', error.message);
            throw error;
        }
    }
    /**
     * Fetch price from DexScreener API (primary method)
     * Also caches market cap for direct use
     */
    marketCapCache = null;
    MARKET_CAP_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
    async fetchPriceFromDexScreener() {
        try {
            const response = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${constants_1.FATHOM_TOKEN_ADDRESS}`);
            if (!response.ok) {
                throw new Error(`API returned ${response.status}`);
            }
            const data = await response.json();
            if (data.pairs && data.pairs.length > 0) {
                // Find the pair with highest liquidity
                const bestPair = data.pairs.reduce((max, pair) => (pair.liquidity?.usd || 0) > (max.liquidity?.usd || 0) ? pair : max);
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
        }
        catch (error) {
            console.error('[FathomPriceService] DexScreener fetch failed:', error.message);
            throw error;
        }
    }
    /**
     * Fetch price via 0x API swap simulation (fallback)
     */
    async fetchPriceFrom0xAPI() {
        try {
            // Simulate swap: 1 WETH → FATHOM
            const sellAmount = '1000000000000000000'; // 1 WETH (18 decimals)
            const oxApiKey = process.env.OX_API_KEY || '';
            const params = new URLSearchParams({
                sellToken: this.WETH_ADDRESS,
                buyToken: constants_1.FATHOM_TOKEN_ADDRESS,
                sellAmount,
                chainId: this.BASE_CHAIN_ID.toString(),
                slippagePercentage: '1'
            });
            const url = `https://api.0x.org/swap/v1/quote?${params.toString()}`;
            const headers = { 'accept': 'application/json' };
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
            const ethPriceResponse = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd');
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
        }
        catch (error) {
            console.error('[FathomPriceService] 0x API fetch failed:', error.message);
            throw error;
        }
    }
    /**
     * Fetch price from DexScreener API (fallback - kept for backward compatibility)
     */
    async fetchPriceFromAPI() {
        return this.fetchPriceFromDexScreener();
    }
    /**
     * Get current price data with metadata
     */
    async getPriceData() {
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
    async getCandles(timeframe, limit = 100) {
        const cacheKey = `${timeframe}_${limit}`;
        // Return cached if available
        if (this.historicalData.has(cacheKey)) {
            return this.historicalData.get(cacheKey);
        }
        // Fetch from API or generate mock data
        const candles = await this.fetchHistoricalCandles(timeframe, limit);
        this.historicalData.set(cacheKey, candles);
        return candles;
    }
    /**
     * Fetch historical candles from DexScreener or generate mock
     */
    async fetchHistoricalCandles(timeframe, limit) {
        // For MVP, generate mock candles with realistic patterns
        // In production, would fetch from DexScreener API or build custom indexer
        return this.generateMockCandles(timeframe, limit);
    }
    /**
     * Generate mock candles for testing (realistic price action)
     */
    generateMockCandles(timeframe, limit) {
        const candles = [];
        const basePrice = 0.05; // $0.05 starting price
        let currentPrice = basePrice;
        const timeframeMs = {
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
    async getPriceAt(timestamp) {
        const candles = await this.getCandles('1h', 24);
        const closestCandle = candles.reduce((prev, curr) => Math.abs(curr.timestamp - timestamp) < Math.abs(prev.timestamp - timestamp) ? curr : prev);
        return closestCandle ? closestCandle.close : null;
    }
    /**
     * Get 24h trading volume
     */
    async get24hVolume() {
        const candles = await this.getCandles('1h', 24);
        return candles.reduce((sum, candle) => sum + candle.volume, 0);
    }
    /**
     * Get total liquidity across all pools
     */
    async getTotalLiquidity() {
        try {
            // Would query pool contracts in production
            // Mock for now
            return 500000; // $500k liquidity
        }
        catch (error) {
            return 0;
        }
    }
    /**
     * Convert Uniswap V3 sqrtPriceX96 to actual price
     */
    sqrtPriceX96ToPrice(sqrtPriceX96, token0, token1) {
        const Q96 = BigInt(2) ** BigInt(96);
        const price = Number(sqrtPriceX96) ** 2 / Number(Q96) ** 2;
        // Adjust for token decimals and order (FATHOM vs WETH)
        const isFathomToken0 = token0.toLowerCase() === constants_1.FATHOM_TOKEN_ADDRESS.toLowerCase();
        return isFathomToken0 ? price : 1 / price;
    }
    /**
     * Calculate token data for QuantFactorService
     */
    async getTokenDataForFactors() {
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
    clearCache() {
        this.historicalData.clear();
    }
}
exports.FathomPriceService = FathomPriceService;
