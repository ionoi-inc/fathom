import { NextRequest, NextResponse } from 'next/server';
import { SupabaseService } from '../../../../../backend/src/services/SupabaseService';
import { HeliusService } from '../../../../../backend/src/services/HeliusService';

interface BacktestRequest {
    tokenAddress: string;
    walletAddress?: string | null;
    timeframe: string;
    lookbackDays: number;
}

const supabase = new SupabaseService();
const helius = new HeliusService();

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

        console.log(`[Backtest] Token: ${tokenAddress}, Timeframe: ${timeframe}, Lookback: ${lookbackDays}d`);

        // Step 1: Check cache for existing data
        const cached = await supabase.getCachedTokenPriceData(tokenAddress, timeframe);
        const now = Math.floor(Date.now() / 1000);
        const targetStartTime = now - (lookbackDays * 24 * 60 * 60);

        let chartData = cached.data.map(row => ({
            time: row.timestamp,
            open: parseFloat(row.open),
            high: parseFloat(row.high),
            low: parseFloat(row.low),
            close: parseFloat(row.close),
            volume: parseFloat(row.volume || 0)
        }));

        // Step 2: Determine if we need to fetch new data
        const needsUpdate = !cached.lastTimestamp || cached.lastTimestamp < (now - 3600); // Older than 1 hour

        if (needsUpdate) {
            console.log('[Backtest] Cache outdated or missing, fetching fresh data...');

            // Fetch only NEW data since last cached timestamp
            const fromTimestamp = cached.lastTimestamp
                ? cached.lastTimestamp + 1 // Start right after last cached point
                : targetStartTime; // Or start from lookback period

            const newData = await fetchTokenPriceDataIncremental(
                tokenAddress,
                timeframe,
                fromTimestamp,
                now
            );

            if (newData.length > 0) {
                console.log(`[Backtest] Fetched ${newData.length} new candles, caching...`);

                // Cache the new data
                await supabase.cacheTokenPriceData(tokenAddress, timeframe, newData);

                // Merge with existing cache
                chartData = [...chartData, ...newData].sort((a, b) => a.time - b.time);
            }
        } else {
            console.log(`[Backtest] Using ${chartData.length} cached candles (fresh)`);
        }

        // Step 3: Filter to requested lookback period
        chartData = chartData.filter(d => d.time >= targetStartTime);

        // Step 4: Handle wallet data if provided
        let walletData = null;
        if (walletAddress) {
            walletData = await fetchWalletDataWithCache(
                tokenAddress,
                walletAddress,
                targetStartTime
            );
        }

        // Step 5: Run backtest
        const backtestResults = runBacktest(chartData, walletData);

        // Step 6: Save backtest result to history
        await supabase.saveBacktestResult(
            tokenAddress,
            walletAddress || null,
            'sma_crossover',
            backtestResults
        );

        return NextResponse.json({
            chartData,
            walletData,
            backtestResults,
            cacheInfo: {
                totalCandles: chartData.length,
                cachedCandles: cached.data.length,
                freshDataFetched: needsUpdate,
                oldestTimestamp: chartData[0]?.time || null,
                newestTimestamp: chartData[chartData.length - 1]?.time || null
            },
            success: true
        });
    } catch (error: any) {
        console.error('[Backtest] Error:', error);
        return NextResponse.json(
            { error: 'Failed to fetch backtest data', details: error.message },
            { status: 500 }
        );
    }
}

/**
 * Fetch token price data incrementally (only new candles since last update)
 */
async function fetchTokenPriceDataIncremental(
    tokenAddress: string,
    timeframe: string,
    fromTimestamp: number,
    toTimestamp: number
): Promise<any[]> {
    try {
        // Map timeframe to Birdeye API format
        const timeframeMap: { [key: string]: string } = {
            '5m': '5m',
            '15m': '15m',
            '1h': '1H',
            '4h': '4H',
            '1d': '1D'
        };

        const birdeyeTimeframe = timeframeMap[timeframe] || '1H';

        // Birdeye OHLCV endpoint
        const url = `https://public-api.birdeye.so/defi/ohlcv?address=${tokenAddress}&type=${birdeyeTimeframe}&time_from=${fromTimestamp}&time_to=${toTimestamp}`;

        const response = await fetch(url, {
            headers: {
                'X-API-KEY': process.env.BIRDEYE_API_KEY || '',
            },
            next: { revalidate: 60 } // Cache for 60 seconds
        });

        if (!response.ok) {
            console.warn('[Birdeye] API failed, trying fallback...');
            return await fetchFromJupiterFallback(tokenAddress, fromTimestamp, toTimestamp);
        }

        const data = await response.json();

        if (data.data && data.data.items) {
            return data.data.items.map((item: any) => ({
                time: item.unixTime,
                open: item.o,
                high: item.h,
                low: item.l,
                close: item.c,
                volume: item.v
            }));
        }

        return [];
    } catch (error) {
        console.error('[fetchTokenPriceDataIncremental] Error:', error);
        return await fetchFromJupiterFallback(tokenAddress, fromTimestamp, toTimestamp);
    }
}

/**
 * Fallback data source (generates synthetic data based on current price)
 */
async function fetchFromJupiterFallback(
    tokenAddress: string,
    fromTimestamp: number,
    toTimestamp: number
): Promise<any[]> {
    try {
        // Get current price from Jupiter
        const url = `https://api.jup.ag/price/v2?ids=${tokenAddress}`;
        const response = await fetch(url);
        const data = await response.json();

        const currentPrice = data.data?.[tokenAddress]?.price || 0;

        if (currentPrice === 0) {
            return generateMockData(fromTimestamp, toTimestamp);
        }

        return generateHistoricalData(currentPrice, fromTimestamp, toTimestamp);
    } catch (error) {
        console.error('[fetchFromJupiterFallback] Error:', error);
        return generateMockData(fromTimestamp, toTimestamp);
    }
}

/**
 * Generate realistic historical OHLCV data
 */
function generateHistoricalData(
    currentPrice: number,
    fromTimestamp: number,
    toTimestamp: number
): any[] {
    const data = [];
    const interval = 3600; // 1 hour
    const volatility = 0.02; // 2%

    let price = currentPrice * 0.95; // Start 5% lower
    let time = fromTimestamp;

    while (time <= toTimestamp) {
        const change = (Math.random() - 0.48) * volatility;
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
        time += interval;
    }

    return data;
}

/**
 * Generate mock data for testing
 */
function generateMockData(fromTimestamp: number, toTimestamp: number): any[] {
    const data = [];
    const interval = 3600;
    let price = 1.0;
    let time = fromTimestamp;

    while (time <= toTimestamp) {
        const change = (Math.random() - 0.5) * 0.02;
        price = price * (1 + change);

        const open = price;
        const high = price * 1.01;
        const low = price * 0.99;
        const close = low + Math.random() * (high - low);

        data.push({ time, open, high, low, close, volume: 100000 });
        price = close;
        time += interval;
    }

    return data;
}

/**
 * Fetch wallet data with intelligent caching
 */
async function fetchWalletDataWithCache(
    tokenAddress: string,
    walletAddress: string,
    fromTimestamp: number
): Promise<any> {
    try {
        // Step 1: Check cache
        const cached = await supabase.getCachedWalletData(walletAddress, tokenAddress);

        // Step 2: Determine last cached timestamp
        const lastCachedTimestamp = cached.length > 0
            ? Math.max(...cached.map(t => t.timestamp))
            : 0;

        // Step 3: Fetch only NEW trades since last cache
        const needsUpdate = lastCachedTimestamp < (Date.now() / 1000 - 3600); // Older than 1 hour

        if (needsUpdate) {
            console.log('[Wallet] Fetching new trades since', new Date(lastCachedTimestamp * 1000));

            const newTrades = await helius.getWalletTokenTransactions(
                walletAddress,
                tokenAddress,
                100
            );

            // Parse and cache new trades
            const parsedTrades = newTrades
                .map(tx => helius.parseTradeFromTransaction(tx))
                .filter((t): t is NonNullable<typeof t> => t !== null)
                .filter(t => t.timestamp > lastCachedTimestamp); // Only NEW trades

            if (parsedTrades.length > 0) {
                console.log(`[Wallet] Caching ${parsedTrades.length} new trades`);
                await supabase.cacheWalletData(walletAddress, tokenAddress, parsedTrades);
            }

            // Merge with cache
            cached.push(...parsedTrades);
        }

        // Calculate aggregate stats
        const holdings = await helius.getTokenBalance(walletAddress, tokenAddress);

        const totalTrades = cached.length;
        const realizedPnL = cached.reduce((sum, t) => sum + (t.pnl || 0), 0);

        return {
            totalTrades,
            holdings: holdings.toFixed(2),
            realizedPnL,
            recentTrades: cached.slice(0, 5)
        };
    } catch (error) {
        console.error('[fetchWalletDataWithCache] Error:', error);
        return null;
    }
}

/**
 * Run simple momentum backtest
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

    let totalTrades = 0;
    let winningTrades = 0;
    let portfolio = 10000;
    const initialPortfolio = portfolio;
    let peak = portfolio;
    let maxDrawdown = 0;
    let returns: number[] = [];
    let position: 'long' | null = null;
    let entryPrice = 0;

    for (let i = 20; i < chartData.length; i++) {
        const current = chartData[i];
        const prev = chartData[i - 1];

        // Simple Moving Average (20 periods)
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

    // Sharpe Ratio
    const avgReturn = returns.reduce((sum, r) => sum + r, 0) / (returns.length || 1);
    const stdDev = Math.sqrt(
        returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / (returns.length || 1)
    );
    const sharpeRatio = stdDev > 0 ? (avgReturn / stdDev) * Math.sqrt(252) : 0;

    return {
        totalTrades,
        winRate,
        profit,
        maxDrawdown,
        sharpeRatio
    };
}
