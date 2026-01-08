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
    // Base Network DEX Pool Addresses (will need to be updated with actual deployed pools)
    UNISWAP_V3_POOL = '0x0000000000000000000000000000000000000000'; // TODO: Update with actual pool
    WETH_ADDRESS = '0x4200000000000000000000000000000000000006'; // Base WETH
    constructor(baseRpcUrl) {
        this.baseRpcUrl = baseRpcUrl;
        this.provider = new ethers_1.ethers.JsonRpcProvider(baseRpcUrl);
    }
    /**
     * Get current FATHOM price in USD
     */
    async getCurrentPrice() {
        try {
            // For now, use a mock implementation until pools are live
            // In production, this will query Uniswap V3 pool
            return await this.fetchPriceFromDEX();
        }
        catch (error) {
            console.error('[FathomPriceService] Error fetching current price:', error.message);
            // Fallback to CoinGecko/DexScreener API if on-chain fails
            return await this.fetchPriceFromAPI();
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
     * Fetch price from DexScreener API (fallback)
     */
    async fetchPriceFromAPI() {
        try {
            // DexScreener API for Base tokens
            const response = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${constants_1.FATHOM_TOKEN_ADDRESS}`);
            if (!response.ok) {
                throw new Error(`API returned ${response.status}`);
            }
            const data = await response.json();
            if (data.pairs && data.pairs.length > 0) {
                // Find the pair with highest liquidity
                const bestPair = data.pairs.reduce((max, pair) => pair.liquidity.usd > (max.liquidity?.usd || 0) ? pair : max);
                return parseFloat(bestPair.priceUsd);
            }
            throw new Error('No pairs found');
        }
        catch (error) {
            console.error('[FathomPriceService] API fetch failed:', error.message);
            // Return mock price for development
            return 0.05; // $0.05 mock price
        }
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
