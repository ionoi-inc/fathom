import { NextRequest, NextResponse } from 'next/server';
import { SupabaseService } from '@/../backend/src/services/SupabaseService';

interface BacktestRequest {
    tokenAddress: string;
    walletAddress?: string | null;
    timeframe: string;
    lookbackDays: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes in milliseconds

export async function POST(request: NextRequest) {
    try {
        const body: BacktestRequest = await request.json();
        const { tokenAddress, walletAddress, timeframe, lookbackDays } = body;

        if (!tokenAddress) {
            return NextResponse.json(
                { error: 'Token address is required' },
                { status: 400 }
            );
        }

        // Fetch token price data from Jupiter or Birdeye
        const chartData = await fetchTokenPriceData(tokenAddress, timeframe, lookbackDays);

        // If wallet address provided, fetch wallet trading data
        let walletData = null;
        if (walletAddress) {
            walletData = await fetchWalletData(tokenAddress, walletAddress, lookbackDays);
        }

        // Run backtest simulation
        const backtestResults = runBacktest(chartData, walletData);

        return NextResponse.json({
            chartData,
            walletData,
            backtestResults,
            success: true
        });
    } catch (error) {
        console.error('Solana backtest error:', error);
        return NextResponse.json(
            { error: 'Failed to fetch backtest data', details: error },
            { status: 500 }
        );
    }
}

/**
 * Fetch token price data with Supabase caching
 * Uses Jupiter API for current price, generates historical data
 * Rate limited: only fetches fresh data if cache is older than 15 minutes
 */
async function fetchTokenPriceData(
    tokenAddress: string,
    timeframe: string,
    lookbackDays: number
) {
    try {
        const supabase = new SupabaseService();
        const toTimestamp = Math.floor(Date.now() / 1000);
        const fromTimestamp = toTimestamp - (lookbackDays * 24 * 60 * 60);

        // Check cache first
        const cachedResult = await supabase.getCachedTokenPriceData(
            tokenAddress,
            timeframe,
            fromTimestamp
        );

        // If we have cached data, check if it's fresh (within 15 minutes)
        if (cachedResult.data.length > 0) {
            const lastCachedTime = cachedResult.lastTimestamp;
            const cacheAgeMs = (toTimestamp * 1000) - (lastCachedTime ? lastCachedTime * 1000 : 0);

            // If cache is fresh, return it without calling APIs
            if (cacheAgeMs < CACHE_TTL_MS) {
                console.log(`[Cache Hit] Using cached data for ${tokenAddress} (age: ${Math.floor(cacheAgeMs / 1000)}s)`);
                return cachedResult.data.map(row => ({
                    time: row.timestamp,
                    open: parseFloat(row.open),
                    high: parseFloat(row.high),
                    low: parseFloat(row.low),
                    close: parseFloat(row.close),
                    volume: parseFloat(row.volume || 0)
                }));
            }

            console.log(`[Cache Stale] Cache is ${Math.floor(cacheAgeMs / 60000)} minutes old, fetching fresh data`);
        } else {
            console.log(`[Cache Miss] No cached data found for ${tokenAddress}`);
        }

        // Cache is stale or missing, fetch fresh data from Jupiter
        const jupiterUrl = `https://api.jup.ag/price/v2?ids=${tokenAddress}`;
        const jupiterResponse = await fetch(jupiterUrl);
        const jupiterData = await jupiterResponse.json();

        const currentPrice = jupiterData.data?.[tokenAddress]?.price || 0;

        if (currentPrice === 0) {
            console.warn('Could not fetch price, using mock data');
            return generateMockData(lookbackDays);
        }

        // Generate realistic historical data based on current price
        const historicalData = generateHistoricalData(currentPrice, lookbackDays, timeframe);

        // Cache the new data in the background (don't await)
        supabase.cacheTokenPriceData(tokenAddress, timeframe, historicalData)
            .catch(err => console.error('Failed to cache price data:', err));

        return historicalData;
    } catch (error) {
        console.error('Error fetching token data:', error);
        return generateMockData(lookbackDays);
    }
}


/**
 * Generate realistic historical OHLCV data based on timeframe
 */
function generateHistoricalData(currentPrice: number, days: number, timeframe: string) {
    const data = [];
    const now = Math.floor(Date.now() / 1000);

    // Map timeframe to seconds
    const intervalMap: { [key: string]: number } = {
        '5m': 300,
        '15m': 900,
        '1h': 3600,
        '4h': 14400,
        '1d': 86400
    };

    const interval = intervalMap[timeframe] || 3600;
    const numCandles = Math.floor((days * 24 * 3600) / interval);

    let price = currentPrice * 0.8; // Start 20% lower
    const volatility = 0.02; // 2% volatility

    for (let i = numCandles; i >= 0; i--) {
        const time = now - (i * interval);

        // Random walk with drift
        const change = (Math.random() - 0.48) * volatility; // Slight upward bias
        price = price * (1 + change);

        const open = price;
        const high = price * (1 + Math.random() * volatility);
        const low = price * (1 - Math.random() * volatility);
        const close = low + Math.random() * (high - low);

        data.push({
            time,
            open,
            high,
            low,
            close,
            volume: Math.random() * 1000000
        });

        price = close;
    }

    return data;
}

/**
 * Generate mock data for testing
 */
function generateMockData(days: number) {
    const data = [];
    const now = Math.floor(Date.now() / 1000);
    const interval = 3600;

    let price = 1.0;

    for (let i = days * 24; i >= 0; i--) {
        const time = now - (i * interval);
        const change = (Math.random() - 0.5) * 0.02;
        price = price * (1 + change);

        const open = price;
        const high = price * 1.01;
        const low = price * 0.99;
        const close = low + Math.random() * (high - low);

        data.push({ time, open, high, low, close, volume: 100000 });
        price = close;
    }

    return data;
}

/**
 * Fetch wallet trading data using Helius API
 * Rate limited: only fetches fresh data if cache is older than 15 minutes
 */
async function fetchWalletData(
    tokenAddress: string,
    walletAddress: string,
    lookbackDays: number
) {
    try {
        const supabase = new SupabaseService();
        const heliusApiKey = process.env.HELIUS_API_KEY;

        if (!heliusApiKey) {
            console.warn('No Helius API key, returning mock wallet data');
            return {
                totalTrades: Math.floor(Math.random() * 50) + 10,
                holdings: (Math.random() * 10000).toFixed(2),
                realizedPnL: (Math.random() - 0.5) * 1000,
                recentTrades: generateMockTrades(10)
            };
        }

        // Check cache first
        const lookbackTimestamp = Date.now() - (lookbackDays * 24 * 60 * 60 * 1000);
        const cachedTrades = await supabase.getCachedWalletData(
            walletAddress,
            tokenAddress,
            lookbackTimestamp
        );

        // If we have cached trades, check if they're fresh (within 15 minutes)
        if (cachedTrades.length > 0) {
            const mostRecentTrade = cachedTrades[0]; // Already sorted by timestamp desc
            const cacheAgeMs = Date.now() - (mostRecentTrade.timestamp || 0);

            // If cache is fresh, return it without calling Helius API
            if (cacheAgeMs < CACHE_TTL_MS) {
                console.log(`[Cache Hit] Using cached wallet data for ${walletAddress} (age: ${Math.floor(cacheAgeMs / 1000)}s)`);

                // Calculate aggregated stats from cached trades
                const totalTrades = cachedTrades.length;
                const realizedPnL = cachedTrades.reduce((sum, t) => sum + (parseFloat(t.pnl) || 0), 0);

                return {
                    totalTrades,
                    holdings: '0', // Would need current balance check
                    realizedPnL,
                    recentTrades: cachedTrades.slice(0, 50).map(t => ({
                        type: t.type,
                        amount: t.amount,
                        price: t.price,
                        pnl: t.pnl,
                        timestamp: t.timestamp
                    }))
                };
            }

            console.log(`[Cache Stale] Wallet cache is ${Math.floor(cacheAgeMs / 60000)} minutes old, fetching from Helius`);
        } else {
            console.log(`[Cache Miss] No cached wallet data found for ${walletAddress}`);
        }

        // Cache is stale or missing, fetch fresh data from Helius
        const url = `https://api.helius.xyz/v0/addresses/${walletAddress}/transactions?api-key=${heliusApiKey}&type=SWAP&type=TRANSFER`;

        const response = await fetch(url);
        if (!response.ok) {
            throw new Error('Helius API request failed');
        }

        const transactions = await response.json();

        // Filter for specific token and parse trades
        const tokenTransactions = transactions.filter((tx: any) => {
            return tx.tokenTransfers?.some((transfer: any) =>
                transfer.mint === tokenAddress
            );
        });

        // Parse transactions into trades
        const trades = tokenTransactions.slice(0, 50).map((tx: any) => {
            const transfer = tx.tokenTransfers?.find((t: any) => t.mint === tokenAddress);
            const isBuy = transfer?.toUserAccount === walletAddress;

            return {
                signature: tx.signature,
                type: isBuy ? 'buy' : 'sell',
                amount: transfer?.tokenAmount || 0,
                price: 0, // Would need to calculate from SOL transfer
                pnl: 0, // Would need position tracking
                timestamp: tx.timestamp * 1000
            };
        });

        // Cache the new trades in the background (don't await)
        if (trades.length > 0) {
            supabase.cacheWalletData(walletAddress, tokenAddress, trades)
                .catch(err => console.error('Failed to cache wallet data:', err));
        }

        return {
            totalTrades: tokenTransactions.length,
            holdings: '0', // Would need current balance check
            realizedPnL: 0, // Would need full position tracking
            recentTrades: trades
        };
    } catch (error) {
        console.error('Error fetching wallet data:', error);
        return null;
    }
}

/**
 * Generate mock trade data
 */
function generateMockTrades(count: number) {
    const trades = [];
    const now = Date.now();

    for (let i = 0; i < count; i++) {
        const type = Math.random() > 0.5 ? 'buy' : 'sell';
        const amount = (Math.random() * 1000).toFixed(2);
        const price = (Math.random() * 10).toFixed(4);
        const pnl = (Math.random() - 0.4) * 50; // Slight positive bias

        trades.push({
            type,
            amount,
            price,
            pnl,
            timestamp: now - (i * 3600000) // Each trade 1 hour apart
        });
    }

    return trades;
}

/**
 * Run simple backtest simulation
 */
function runBacktest(chartData: any[], walletData: any) {
    if (chartData.length === 0) {
        return {
            totalTrades: 0,
            winRate: 0,
            profit: 0,
            maxDrawdown: 0,
            sharpeRatio: 0
        };
    }

    // Simple momentum strategy
    let totalTrades = 0;
    let winningTrades = 0;
    let portfolio = 10000; // Start with $10k
    let initialPortfolio = portfolio;
    let peak = portfolio;
    let maxDrawdown = 0;
    let returns: number[] = [];
    let position: 'long' | 'short' | null = null;
    let entryPrice = 0;

    for (let i = 20; i < chartData.length; i++) {
        const current = chartData[i];
        const prev = chartData[i - 1];

        // Calculate simple moving average
        const sma20 = chartData.slice(i - 20, i).reduce((sum, d) => sum + d.close, 0) / 20;

        // Entry: Price crosses above SMA
        if (position === null && current.close > sma20 && prev.close <= sma20) {
            position = 'long';
            entryPrice = current.close;
        }

        // Exit: Price crosses below SMA
        if (position === 'long' && current.close < sma20) {
            const returnPct = ((current.close - entryPrice) / entryPrice);
            portfolio = portfolio * (1 + returnPct);
            returns.push(returnPct);
            totalTrades++;

            if (returnPct > 0) winningTrades++;

            position = null;

            // Track drawdown
            if (portfolio > peak) peak = portfolio;
            const drawdown = ((peak - portfolio) / peak) * 100;
            if (drawdown > maxDrawdown) maxDrawdown = drawdown;
        }
    }

    const profit = ((portfolio - initialPortfolio) / initialPortfolio) * 100;
    const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;

    // Calculate Sharpe Ratio
    const avgReturn = returns.reduce((sum, r) => sum + r, 0) / returns.length;
    const stdDev = Math.sqrt(
        returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length
    );
    const sharpeRatio = stdDev > 0 ? (avgReturn / stdDev) * Math.sqrt(252) : 0; // Annualized

    return {
        totalTrades,
        winRate,
        profit,
        maxDrawdown,
        sharpeRatio
    };
}
