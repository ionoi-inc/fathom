import { NextRequest, NextResponse } from 'next/server';

const ALCHEMY_API_KEY = process.env.ALCHEMY_API_KEY || process.env.NEXT_PUBLIC_ALCHEMY_API_KEY;

/**
 * Proxy route for Alchemy token balances
 * This avoids CORS issues by proxying through Next.js
 */
export async function POST(request: NextRequest) {
    try {
        // Extract just the API key (in case user included full URL)
        let apiKey = ALCHEMY_API_KEY || '';

        // If the key contains the full URL, extract just the key
        if (apiKey.includes('base-mainnet.g.alchemy.com/v2/')) {
            apiKey = apiKey.split('base-mainnet.g.alchemy.com/v2/')[1] || apiKey;
        }

        if (!apiKey) {
            return NextResponse.json(
                { error: 'Alchemy API key not configured' },
                { status: 500 }
            );
        }

        const body = await request.json();
        const { address } = body;

        if (!address) {
            return NextResponse.json(
                { error: 'Address required' },
                { status: 400 }
            );
        }

        // Call Alchemy API
        const response = await fetch(`https://base-mainnet.g.alchemy.com/v2/${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                jsonrpc: '2.0',
                id: 1,
                method: 'alchemy_getTokenBalances',
                params: [address, 'erc20']
            })
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`[Alchemy API] Error: ${response.status}`, errorText);
            return NextResponse.json(
                { error: 'Failed to fetch token balances from Alchemy' },
                { status: response.status }
            );
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error('[Alchemy API] Error:', errorMessage);
        return NextResponse.json(
            { error: 'Failed to fetch token balances', details: errorMessage },
            { status: 500 }
        );
    }
}

