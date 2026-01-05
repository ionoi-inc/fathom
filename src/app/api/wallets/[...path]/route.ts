import { NextRequest, NextResponse } from 'next/server';

// Backend URL - stored in ONE place (environment variable)
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';

/**
 * Proxy route for /api/wallets/* endpoints
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: pathArray } = await params;
    const path = pathArray.join('/');
    const searchParams = request.nextUrl.searchParams.toString();
    const url = `${BACKEND_URL}/api/wallets/${path}${searchParams ? `?${searchParams}` : ''}`;

    console.log(`[Proxy] Proxying wallets request: ${url}`);

    const response = await fetch(url, {
      headers: {
        'ngrok-skip-browser-warning': 'true',
      },
      cache: 'no-store',
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Proxy] Backend error: ${response.status}`, errorText);
      return NextResponse.json(
        { error: 'Backend unavailable', status: response.status, details: errorText },
        { status: response.status }
      );
    }

    const data = await response.json();
    console.log(`[Proxy] Successfully proxied wallets:`, data);
    return NextResponse.json(data);
  } catch (error) {
    console.error('[Proxy] Failed to proxy wallets request:', error);
    return NextResponse.json(
      { error: 'Backend unavailable', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 503 }
    );
  }
}

