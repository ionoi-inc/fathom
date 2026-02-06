import { NextRequest, NextResponse } from 'next/server';

// Cache for ETH price (5 minutes)
let cachedPrice: { price: number; ethAmount: number; timestamp: number } | null = null;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes in milliseconds
const ETH_USD_VALUE = 0.02; // $0.02 USD

export async function GET(request: NextRequest) {
  try {
    // Check cache first
    const now = Date.now();
    if (cachedPrice && (now - cachedPrice.timestamp) < CACHE_DURATION) {
      return NextResponse.json({
        price: cachedPrice.price,
        ethAmount: cachedPrice.ethAmount,
        cached: true,
      });
    }

    // Fetch ETH price from CoinGecko
    const response = await fetch(
      'https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd',
      {
        method: 'GET',
        headers: { 'Accept': 'application/json' },
        next: { revalidate: 300 } // Revalidate every 5 minutes
      }
    );

    if (!response.ok) {
      console.error('[ETH Price API] Failed to fetch from CoinGecko:', response.status);
      // Return cached value if available, even if expired
      if (cachedPrice) {
        return NextResponse.json({
          price: cachedPrice.price,
          ethAmount: cachedPrice.ethAmount,
          cached: true,
          warning: 'Using cached price due to API error',
        });
      }
      return NextResponse.json(
        { error: 'Failed to fetch ETH price' },
        { status: 500 }
      );
    }

    const data = await response.json();
    const ethPriceInUSD = data?.ethereum?.usd;

    if (!ethPriceInUSD || typeof ethPriceInUSD !== 'number') {
      console.error('[ETH Price API] Invalid price data:', data);
      // Return cached value if available
      if (cachedPrice) {
        return NextResponse.json({
          price: cachedPrice.price,
          ethAmount: cachedPrice.ethAmount,
          cached: true,
          warning: 'Using cached price due to invalid API response',
        });
      }
      return NextResponse.json(
        { error: 'Invalid price data from API' },
        { status: 500 }
      );
    }

    // Calculate ETH amount for $0.02 USD
    const ethAmount = ETH_USD_VALUE / ethPriceInUSD;

    // Update cache
    cachedPrice = {
      price: ethPriceInUSD,
      ethAmount,
      timestamp: now,
    };

    return NextResponse.json({
      price: ethPriceInUSD,
      ethAmount,
      cached: false,
    });
  } catch (error) {
    console.error('[ETH Price API] Error:', error);
    // Return cached value if available
    if (cachedPrice) {
      return NextResponse.json({
        price: cachedPrice.price,
        ethAmount: cachedPrice.ethAmount,
        cached: true,
        warning: 'Using cached price due to error',
      });
    }
    return NextResponse.json(
      { error: 'Failed to fetch ETH price' },
      { status: 500 }
    );
  }
}

