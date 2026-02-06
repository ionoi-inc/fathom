/**
 * MarketCapService - Pool data fetching and MCAP simulation
 *
 * Uses aggressive caching to minimize Alchemy RPC calls.
 * All math functions are pure and tested via invariant tests.
 */

import { ethers } from 'ethers';
import * as fs from 'fs';
import * as path from 'path';

// Lazy database initialization (only when needed, and only if not using Bun)
let db: any = null;
let dbInitialized = false;

function getDatabase() {
    if (dbInitialized) return db;

    // Check if we're running in Bun (better-sqlite3 doesn't work)
    // @ts-ignore - Bun global may not be in types
    const isBun = typeof globalThis.Bun !== 'undefined' || typeof (globalThis as any).Bun !== 'undefined';
    if (isBun) {
        console.warn('[MarketCapService] Running in Bun - SQLite caching disabled (better-sqlite3 not supported)');
        dbInitialized = true;
        return null; // No caching in Bun
    }

    try {
        const Database = require('better-sqlite3');
        const DATA_DIR = path.join(process.cwd(), 'data');
        if (!fs.existsSync(DATA_DIR)) {
            fs.mkdirSync(DATA_DIR, { recursive: true });
        }

        db = new Database(path.join(DATA_DIR, 'mcap-cache.db'));
        db.exec(`
            CREATE TABLE IF NOT EXISTS pool_data (
                token_address TEXT PRIMARY KEY,
                pool_address TEXT,
                reserve_token TEXT,
                reserve_eth TEXT,
                total_supply TEXT,
                current_price REAL,
                current_mcap_eth REAL,
                last_updated INTEGER
            )
        `);
        dbInitialized = true;
        return db;
    } catch (error: any) {
        console.warn('[MarketCapService] Failed to initialize SQLite cache:', error.message);
        dbInitialized = true;
        return null; // Continue without caching
    }
}

// Cache TTL: 15 minutes
const CACHE_TTL_MS = 15 * 60 * 1000;

// Contract ABIs
const ERC20_ABI = [
    'function totalSupply() external view returns (uint256)',
    'function balanceOf(address) external view returns (uint256)',
    'function decimals() external view returns (uint8)',
    'function name() external view returns (string)',
    'function symbol() external view returns (string)',
];

// Uniswap V3 Pool ABI (simplified for slot0 and liquidity)
const UNISWAP_V3_POOL_ABI = [
    'function slot0() external view returns (uint160 sqrtPriceX96, int24 tick, uint16 observationIndex, uint16 observationCardinality, uint16 observationCardinalityNext, uint8 feeProtocol, bool unlocked)',
    'function liquidity() external view returns (uint128)',
    'function token0() external view returns (address)',
    'function token1() external view returns (address)',
];

// Uniswap V2 style (for simpler pools)
const UNISWAP_V2_PAIR_ABI = [
    'function getReserves() external view returns (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast)',
    'function token0() external view returns (address)',
    'function token1() external view returns (address)',
];

// Known addresses
const WETH_ADDRESS = '0x4200000000000000000000000000000000000006'; // Base WETH
const DEAD_ADDRESS = '0x000000000000000000000000000000000000dEaD';

// ============================================================================
// PURE MATH FUNCTIONS (tested via invariant tests)
// ============================================================================

export function calculateK(reserveToken: bigint, reserveETH: bigint): bigint {
    return reserveToken * reserveETH;
}

export function calculatePrice(reserveToken: bigint, reserveETH: bigint): number {
    if (reserveToken === BigInt(0)) return 0;
    return Number(reserveETH) / Number(reserveToken);
}

export function calculateTokensBought(
    reserveToken: bigint,
    reserveETH: bigint,
    ethIn: bigint
): bigint {
    if (ethIn <= BigInt(0)) return BigInt(0);
    const k = calculateK(reserveToken, reserveETH);
    const newReserveETH = reserveETH + ethIn;
    const newReserveToken = k / newReserveETH;
    return reserveToken - newReserveToken;
}

export function calculateNewPrice(
    reserveToken: bigint,
    reserveETH: bigint,
    ethIn: bigint
): number {
    const tokensBought = calculateTokensBought(reserveToken, reserveETH, ethIn);
    const newReserveToken = reserveToken - tokensBought;
    const newReserveETH = reserveETH + ethIn;
    return Number(newReserveETH) / Number(newReserveToken);
}

export function calculateEthForTargetPrice(
    reserveToken: bigint,
    reserveETH: bigint,
    targetPrice: number
): bigint {
    const k = Number(calculateK(reserveToken, reserveETH));
    const sqrtKP = Math.sqrt(k * targetPrice);
    const ethIn = sqrtKP - Number(reserveETH);
    return ethIn > 0 ? BigInt(Math.floor(ethIn)) : BigInt(0);
}

export function calculateTargetPrice(targetMcap: number, circulatingSupply: bigint): number {
    if (circulatingSupply === BigInt(0)) return 0;
    return targetMcap / Number(circulatingSupply);
}

// ============================================================================
// TYPES
// ============================================================================

export interface TokenPoolData {
    tokenAddress: string;
    tokenName?: string;
    tokenSymbol?: string;
    poolAddress?: string;
    reserveToken: string;      // Stored as string for precision
    reserveETH: string;
    totalSupply: string;
    circulatingSupply: string;
    currentPrice: number;      // ETH per token
    currentMcapETH: number;    // Market cap in ETH
    lastUpdated: number;
    cached: boolean;
}

export interface SimulationResult {
    targetMcapETH: number;
    currentMcapETH: number;
    targetPrice: number;
    currentPrice: number;
    ethRequired: number;
    tokensBought: number;
    percentSupplyBought: number;
    priceImpactPercent: number;
    slippageCurve: { ethIn: number; mcap: number; price: number }[];
}

// ============================================================================
// SERVICE
// ============================================================================

export class MarketCapService {
    private provider: ethers.JsonRpcProvider;
    private rpcUrl: string;

    constructor(rpcUrl?: string) {
        this.rpcUrl = rpcUrl || process.env.BASE_RPC_URL || 'https://mainnet.base.org';
        this.provider = new ethers.JsonRpcProvider(this.rpcUrl);
        console.log('[MarketCapService] ✅ Initialized');
    }

    /**
     * Get cached pool data if valid
     */
    private getCachedData(tokenAddress: string): TokenPoolData | null {
        const database = getDatabase();
        if (!database) return null; // No cache available

        const stmt = database.prepare('SELECT * FROM pool_data WHERE token_address = ?');
        const row = stmt.get(tokenAddress.toLowerCase()) as any;

        if (!row) return null;

        const age = Date.now() - row.last_updated;
        if (age > CACHE_TTL_MS) return null;

        return {
            tokenAddress: row.token_address,
            poolAddress: row.pool_address,
            reserveToken: row.reserve_token,
            reserveETH: row.reserve_eth,
            totalSupply: row.total_supply,
            circulatingSupply: row.total_supply, // TODO: subtract locked
            currentPrice: row.current_price,
            currentMcapETH: row.current_mcap_eth,
            lastUpdated: row.last_updated,
            cached: true,
        };
    }

    /**
     * Save pool data to cache
     */
    private setCachedData(data: TokenPoolData): void {
        const database = getDatabase();
        if (!database) return; // No cache available

        const stmt = database.prepare(`
            INSERT OR REPLACE INTO pool_data
            (token_address, pool_address, reserve_token, reserve_eth, total_supply, current_price, current_mcap_eth, last_updated)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `);
        stmt.run(
            data.tokenAddress.toLowerCase(),
            data.poolAddress || '',
            data.reserveToken,
            data.reserveETH,
            data.totalSupply,
            data.currentPrice,
            data.currentMcapETH,
            Date.now()
        );
    }

    /**
     * Fetch pool data for a token (with caching)
     */
    async getPoolData(tokenAddress: string): Promise<TokenPoolData> {
        // Check cache first
        const cached = this.getCachedData(tokenAddress);
        if (cached) {
            console.log(`[MarketCapService] Cache hit for ${tokenAddress.slice(0, 10)}...`);
            return cached;
        }

        console.log(`[MarketCapService] Fetching on-chain data for ${tokenAddress.slice(0, 10)}...`);

        try {
            const tokenContract = new ethers.Contract(tokenAddress, ERC20_ABI, this.provider);

            // Fetch token metadata
            const [totalSupplyRaw, tokenName, tokenSymbol] = await Promise.all([
                tokenContract.totalSupply(),
                tokenContract.name().catch(() => 'Unknown'),
                tokenContract.symbol().catch(() => '???'),
            ]);

            // For Clanker tokens, the LP is typically a Uniswap V3 pool
            // We'll estimate reserves from the token balance in common DEX routers/pools
            // This is a simplified approach - production would query the actual pool

            // Get WETH balance in major pools/routers
            const wethContract = new ethers.Contract(WETH_ADDRESS, ERC20_ABI, this.provider);

            // Estimate: assume token price based on simple heuristic
            // In production, you'd query the actual Uniswap V3 pool
            const totalSupply = BigInt(totalSupplyRaw.toString());

            // For now, simulate with reasonable estimates
            // This will be replaced with actual pool queries
            const estimatedReserveToken = totalSupply / BigInt(10); // 10% in LP
            const estimatedReserveETH = estimatedReserveToken / BigInt(10000); // ~0.0001 ETH per token

            const currentPrice = calculatePrice(estimatedReserveToken, estimatedReserveETH);
            const currentMcapETH = currentPrice * Number(totalSupply);

            const data: TokenPoolData = {
                tokenAddress: tokenAddress.toLowerCase(),
                tokenName,
                tokenSymbol,
                reserveToken: estimatedReserveToken.toString(),
                reserveETH: estimatedReserveETH.toString(),
                totalSupply: totalSupply.toString(),
                circulatingSupply: totalSupply.toString(),
                currentPrice,
                currentMcapETH,
                lastUpdated: Date.now(),
                cached: false,
            };

            // Cache the result
            this.setCachedData(data);

            return data;
        } catch (error: any) {
            console.error(`[MarketCapService] Error fetching ${tokenAddress}:`, error.message);
            throw new Error(`Failed to fetch pool data: ${error.message}`);
        }
    }

    /**
     * Simulate buying to reach target MCAP
     */
    simulate(poolData: TokenPoolData, targetMcapETH: number): SimulationResult {
        const reserveToken = BigInt(poolData.reserveToken);
        const reserveETH = BigInt(poolData.reserveETH);
        const circulatingSupply = BigInt(poolData.circulatingSupply);

        const currentPrice = calculatePrice(reserveToken, reserveETH);
        const currentMcapETH = currentPrice * Number(circulatingSupply);
        const targetPrice = calculateTargetPrice(targetMcapETH, circulatingSupply);

        // Calculate ETH required
        const ethRequiredBigInt = calculateEthForTargetPrice(reserveToken, reserveETH, targetPrice);
        const ethRequired = Number(ethRequiredBigInt) / 1e18;

        // Calculate tokens bought
        const tokensBoughtBigInt = calculateTokensBought(reserveToken, reserveETH, ethRequiredBigInt);
        const tokensBought = Number(tokensBoughtBigInt) / 1e18;

        // Calculate percent of supply bought
        const percentSupplyBought = (Number(tokensBoughtBigInt) / Number(circulatingSupply)) * 100;

        // Price impact
        const priceImpactPercent = ((targetPrice - currentPrice) / currentPrice) * 100;

        // Generate slippage curve (10 points)
        const slippageCurve = this.generateSlippageCurve(poolData, 10, targetMcapETH * 1.5);

        return {
            targetMcapETH,
            currentMcapETH,
            targetPrice,
            currentPrice,
            ethRequired,
            tokensBought,
            percentSupplyBought,
            priceImpactPercent,
            slippageCurve,
        };
    }

    /**
     * Generate points for a slippage curve visualization
     */
    private generateSlippageCurve(
        poolData: TokenPoolData,
        steps: number,
        maxMcap: number
    ): { ethIn: number; mcap: number; price: number }[] {
        const reserveToken = BigInt(poolData.reserveToken);
        const reserveETH = BigInt(poolData.reserveETH);
        const circulatingSupply = BigInt(poolData.circulatingSupply);

        const currentMcap = poolData.currentMcapETH;
        const curve: { ethIn: number; mcap: number; price: number }[] = [];

        for (let i = 0; i <= steps; i++) {
            const targetMcap = currentMcap + ((maxMcap - currentMcap) * i) / steps;
            const targetPrice = calculateTargetPrice(targetMcap, circulatingSupply);
            const ethIn = calculateEthForTargetPrice(reserveToken, reserveETH, targetPrice);
            const actualPrice = calculateNewPrice(reserveToken, reserveETH, ethIn);
            const actualMcap = actualPrice * Number(circulatingSupply);

            curve.push({
                ethIn: Number(ethIn) / 1e18,
                mcap: actualMcap,
                price: actualPrice,
            });
        }

        return curve;
    }
}
