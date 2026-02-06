import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5101';

/**
 * Proxy route for /api/health
 * Proxies to the backend health endpoint
 */
export async function GET(request: NextRequest) {
    try {
        const response = await fetch(`${BACKEND_URL}/health`, {
            headers: {
                'ngrok-skip-browser-warning': 'true',
            },
            cache: 'no-store',
        });

        if (!response.ok) {
            return NextResponse.json(
                { error: 'Backend unavailable', status: response.status },
                { status: response.status }
            );
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error) {
        console.error('[Health API] Failed to proxy request:', error);
        return NextResponse.json(
            {
                error: 'Backend unavailable',
                details: error instanceof Error ? error.message : 'Unknown error',
                status: 'error',
                system: 'FATHOM_BACKEND'
            },
            { status: 503 }
        );
    }
}
