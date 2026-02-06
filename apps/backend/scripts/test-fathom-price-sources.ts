/**
 * Test script to determine the best/cheapest source for FATHOM token price
 * Tests DexScreener, CoinGecko, and 0x API swap simulation
 *
 * Usage: npm run test:fathom-price
 */

const FATHOM_TOKEN_ADDRESS = '0x945320509683cfc75190684a8d258e8711353b07';
const WETH_ADDRESS = '0x4200000000000000000000000000000000000006';
const BASE_CHAIN_ID = 8453;

interface TestResult {
    source: string;
    success: boolean;
    price?: number;
    responseTimeMs: number;
    error?: string;
    cost?: string;
}

async function testDexScreener(): Promise<TestResult> {
    const startTime = Date.now();
    try {
        const response = await fetch(
            `https://api.dexscreener.com/latest/dex/tokens/${FATHOM_TOKEN_ADDRESS}`
        );
        const responseTime = Date.now() - startTime;

        if (!response.ok) {
            return {
                source: 'DexScreener',
                success: false,
                responseTimeMs: responseTime,
                error: `HTTP ${response.status}: ${response.statusText}`,
                cost: 'Free (public API)'
            };
        }

        const data = await response.json();

        if (data.pairs && data.pairs.length > 0) {
            // Find pair with highest liquidity
            const bestPair = data.pairs.reduce((max: any, pair: any) =>
                (pair.liquidity?.usd || 0) > (max.liquidity?.usd || 0) ? pair : max
            );

            const price = parseFloat(bestPair.priceUsd);
            if (isNaN(price) || price <= 0) {
                return {
                    source: 'DexScreener',
                    success: false,
                    responseTimeMs: responseTime,
                    error: 'Invalid price in response',
                    cost: 'Free (public API)'
                };
            }

            return {
                source: 'DexScreener',
                success: true,
                price,
                responseTimeMs: responseTime,
                cost: 'Free (public API)'
            };
        }

        return {
            source: 'DexScreener',
            success: false,
            responseTimeMs: responseTime,
            error: 'No pairs found in response',
            cost: 'Free (public API)'
        };
    } catch (error: any) {
        return {
            source: 'DexScreener',
            success: false,
            responseTimeMs: Date.now() - startTime,
            error: error.message,
            cost: 'Free (public API)'
        };
    }
}

async function testCoinGecko(): Promise<TestResult> {
    const startTime = Date.now();
    try {
        // CoinGecko doesn't have a direct token address lookup for Base tokens
        // We'd need a CoinGecko ID, which FATHOM likely doesn't have
        // Try searching by contract address on Base
        const response = await fetch(
            `https://api.coingecko.com/api/v3/coins/base/contract/${FATHOM_TOKEN_ADDRESS}`
        );
        const responseTime = Date.now() - startTime;

        if (!response.ok) {
            if (response.status === 404) {
                return {
                    source: 'CoinGecko',
                    success: false,
                    responseTimeMs: responseTime,
                    error: 'Token not listed on CoinGecko',
                    cost: 'Free (public API, rate limited)'
                };
            }
            return {
                source: 'CoinGecko',
                success: false,
                responseTimeMs: responseTime,
                error: `HTTP ${response.status}: ${response.statusText}`,
                cost: 'Free (public API, rate limited)'
            };
        }

        const data = await response.json();
        const price = data.market_data?.current_price?.usd;

        if (!price || isNaN(price) || price <= 0) {
            return {
                source: 'CoinGecko',
                success: false,
                responseTimeMs: responseTime,
                error: 'Price not available in response',
                cost: 'Free (public API, rate limited)'
            };
        }

        return {
            source: 'CoinGecko',
            success: true,
            price,
            responseTimeMs: responseTime,
            cost: 'Free (public API, rate limited)'
        };
    } catch (error: any) {
        return {
            source: 'CoinGecko',
            success: false,
            responseTimeMs: Date.now() - startTime,
            error: error.message,
            cost: 'Free (public API, rate limited)'
        };
    }
}

async function test0xSwapSimulation(): Promise<TestResult> {
    const startTime = Date.now();
    try {
        // Simulate swap: 1 WETH → FATHOM
        // This gives us the price: FATHOM per WETH, then convert to USD
        const sellAmount = '1000000000000000000'; // 1 WETH (18 decimals)
        const oxApiKey = process.env.OX_API_KEY || '';

        const params = new URLSearchParams({
            sellToken: WETH_ADDRESS,
            buyToken: FATHOM_TOKEN_ADDRESS,
            sellAmount,
            chainId: BASE_CHAIN_ID.toString(),
            slippagePercentage: '1' // 1% slippage for price estimation
        });

        const url = `https://api.0x.org/swap/v1/quote?${params.toString()}`;
        const headers: HeadersInit = {
            'accept': 'application/json'
        };
        if (oxApiKey) {
            headers['0x-api-key'] = oxApiKey;
        }

        const response = await fetch(url, { headers });
        const responseTime = Date.now() - startTime;

        if (!response.ok) {
            const errorText = await response.text().catch(() => '');
            return {
                source: '0x API (Swap Simulation)',
                success: false,
                responseTimeMs: responseTime,
                error: `HTTP ${response.status}: ${errorText.substring(0, 100)}`,
                cost: oxApiKey ? 'Free tier (with API key)' : 'May require API key'
            };
        }

        const data = await response.json();
        const buyAmount = data.buyAmount; // Amount of FATHOM we'd get for 1 WETH

        if (!buyAmount) {
            return {
                source: '0x API (Swap Simulation)',
                success: false,
                responseTimeMs: responseTime,
                error: 'No buyAmount in response',
                cost: oxApiKey ? 'Free tier (with API key)' : 'May require API key'
            };
        }

        // Get ETH price to convert to USD
        const ethPriceResponse = await fetch(
            'https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd'
        );
        let ethPrice = 3000; // Default fallback
        if (ethPriceResponse.ok) {
            const ethData = await ethPriceResponse.json();
            ethPrice = ethData?.ethereum?.usd || 3000;
        }

        // Calculate FATHOM price in USD
        // buyAmount is in FATHOM (18 decimals), sellAmount is 1 WETH
        // Price per FATHOM = (1 WETH in USD) / (FATHOM received)
        const fathomReceived = parseFloat(buyAmount) / 1e18; // Convert from wei
        const fathomPriceUSD = (ethPrice / fathomReceived);

        if (isNaN(fathomPriceUSD) || fathomPriceUSD <= 0) {
            return {
                source: '0x API (Swap Simulation)',
                success: false,
                responseTimeMs: responseTime,
                error: 'Invalid price calculation',
                cost: oxApiKey ? 'Free tier (with API key)' : 'May require API key'
            };
        }

        return {
            source: '0x API (Swap Simulation)',
            success: true,
            price: fathomPriceUSD,
            responseTimeMs: responseTime,
            cost: oxApiKey ? 'Free tier (with API key)' : 'May require API key'
        };
    } catch (error: any) {
        return {
            source: '0x API (Swap Simulation)',
            success: false,
            responseTimeMs: Date.now() - startTime,
            error: error.message,
            cost: 'May require API key'
        };
    }
}

async function main() {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('FATHOM Token Price Source Test');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log(`Token Address: ${FATHOM_TOKEN_ADDRESS}`);
    console.log(`Chain: Base (${BASE_CHAIN_ID})\n`);

    const results: TestResult[] = [];

    console.log('Testing DexScreener API...');
    const dexscreenerResult = await testDexScreener();
    results.push(dexscreenerResult);
    if (dexscreenerResult.success) {
        console.log(`  ✅ Success: $${dexscreenerResult.price?.toFixed(6)} (${dexscreenerResult.responseTimeMs}ms)`);
    } else {
        console.log(`  ❌ Failed: ${dexscreenerResult.error}`);
    }

    console.log('\nTesting CoinGecko API...');
    const coingeckoResult = await testCoinGecko();
    results.push(coingeckoResult);
    if (coingeckoResult.success) {
        console.log(`  ✅ Success: $${coingeckoResult.price?.toFixed(6)} (${coingeckoResult.responseTimeMs}ms)`);
    } else {
        console.log(`  ❌ Failed: ${coingeckoResult.error}`);
    }

    console.log('\nTesting 0x API Swap Simulation...');
    const oxResult = await test0xSwapSimulation();
    results.push(oxResult);
    if (oxResult.success) {
        console.log(`  ✅ Success: $${oxResult.price?.toFixed(6)} (${oxResult.responseTimeMs}ms)`);
    } else {
        console.log(`  ❌ Failed: ${oxResult.error}`);
    }

    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Summary');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    const successful = results.filter(r => r.success);
    const failed = results.filter(r => !r.success);

    if (successful.length > 0) {
        console.log('✅ Working Sources:');
        successful.forEach(r => {
            console.log(`  - ${r.source}: $${r.price?.toFixed(6)} (${r.responseTimeMs}ms, ${r.cost})`);
        });
    }

    if (failed.length > 0) {
        console.log('\n❌ Failed Sources:');
        failed.forEach(r => {
            console.log(`  - ${r.source}: ${r.error} (${r.cost})`);
        });
    }

    // Determine recommendation
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Recommendation');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    if (successful.length === 0) {
        console.log('⚠️  No working sources found. Manual price feed may be required.');
    } else {
        // Prefer DexScreener (free, fast), then 0x, then CoinGecko
        const best = successful.find(r => r.source === 'DexScreener') ||
                     successful.find(r => r.source.includes('0x')) ||
                     successful[0];

        console.log(`✅ Recommended: ${best.source}`);
        console.log(`   Price: $${best.price?.toFixed(6)}`);
        console.log(`   Response Time: ${best.responseTimeMs}ms`);
        console.log(`   Cost: ${best.cost}`);

        if (successful.length > 1) {
            console.log(`\n   Fallback: ${successful.find(r => r !== best)?.source}`);
        }
    }

    // Output JSON for programmatic use
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('JSON Results');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log(JSON.stringify(results, null, 2));
}

main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});
