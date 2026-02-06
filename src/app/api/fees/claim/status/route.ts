import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5101';

/**
 * Proxy route for /api/fees/claim/status
 * Proxies to the backend scheduler status endpoint
 */
export async function GET(request: NextRequest) {
    try {
        const response = await fetch(`${BACKEND_URL}/api/fees/claim/status`, {
            headers: {
                'ngrok-skip-browser-warning': 'true',
            },
            cache: 'no-store',
        });

        if (!response.ok) {
            const errorText = await response.text().catch(() => '');
            console.error(`[Fees Claim Status API] Backend error: ${response.status} ${response.statusText}`);
            return NextResponse.json(
                { error: 'Backend unavailable', status: response.status, details: errorText },
                { status: response.status }
            );
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error) {
        console.error('[Fees Claim Status API] Failed to proxy request:', error);
        return NextResponse.json(
            {
                error: 'Backend unavailable',
                details: error instanceof Error ? error.message : 'Unknown error',
                isRunning: false,
                initialized: false
            },
            { status: 503 }
        );
    }
}
