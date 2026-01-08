import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { addresses } = body; // Array of token addresses

    if (!addresses || !Array.isArray(addresses) || addresses.length === 0) {
      return NextResponse.json({ data: {} });
    }

    const BATCH_SIZE = 30; // GeckoTerminal limit is often 30-50
    const chunkedAddresses = [];
    for (let i = 0; i < addresses.length; i += BATCH_SIZE) {
      chunkedAddresses.push(addresses.slice(i, i + BATCH_SIZE));
    }

    console.log(`[Price API] Processing ${addresses.length} addresses in ${chunkedAddresses.length} batches.`);

    const results = await Promise.all(chunkedAddresses.map(async (chunk) => {
      const addressesString = chunk.join(',');
      // Filter out empty strings if any
      if (!addressesString) return {};

      try {
        const response = await fetch(`https://api.geckoterminal.com/api/v2/simple/networks/base/token_price/${addressesString}`, {
          method: 'GET',
          headers: { 'Accept': 'application/json' }
        });

        if (!response.ok) {
          // Log specific batch failure but continue
          console.warn(`[Price API] Batch failed: ${response.status} for ${chunk.length} addresses`);
          return {};
        }

        const data = await response.json();
        /*
          Response format:
          {
            "data": {
              "type": "simple_token_price",
              "attributes": {
                "token_prices": {
                  "0x6000...": "0.45",
                  ...
                }
              }
            }
          }
        */
        return data?.data?.attributes?.token_prices || {};
      } catch (err) {
        console.error(`[Price API] Batch error:`, err);
        return {};
      }
    }));

    // Merge all batch results
    const rawPrices = results.reduce((acc, batch) => ({ ...acc, ...batch }), {});
    const prices: Record<string, number> = {};

    // Parse string prices to numbers
    Object.entries(rawPrices).forEach(([key, value]) => {
      prices[key] = parseFloat(value as string);
    });

    console.log('[Price API] Fetched:', {
      requested: addresses.length,
      received: Object.keys(prices).length
    });

    return NextResponse.json({ prices });

  } catch (error) {
    console.error('[Price API] Error:', error);
    return NextResponse.json({ error: 'Failed to fetch prices' }, { status: 500 });
  }
}
