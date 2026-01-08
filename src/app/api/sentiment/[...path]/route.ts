import { NextRequest, NextResponse } from 'next/server';

// Backend URL (never derive from Next.js dev server port)
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5101';

/**
 * Proxy route for /api/sentiment/* endpoints
 * This allows the frontend to work whether viewed through ngrok or localhost
 * All API calls go through Next.js, which proxies to the backend
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: pathArray } = await params;
    const path = pathArray.join('/');
    const searchParams = request.nextUrl.searchParams.toString();
    const url = `${BACKEND_URL}/api/sentiment/${path}${searchParams ? `?${searchParams}` : ''}`;

    console.log(`[Proxy] Proxying sentiment request: ${url}`);

    const response = await fetch(url, {
      headers: {
        'ngrok-skip-browser-warning': 'true',
      },
      // Don't cache proxy requests
      cache: 'no-store',
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Proxy] Backend error: ${response.status} ${response.statusText}`, errorText);
      return NextResponse.json(
        { error: 'Backend unavailable', status: response.status, details: errorText },
        { status: response.status }
      );
    }

    const data = await response.json();
    console.log(`[Proxy] Successfully proxied sentiment request`);
    return NextResponse.json(data);
  } catch (error) {
    console.error('[Proxy] Failed to proxy request:', error);
    return NextResponse.json(
      { error: 'Backend unavailable', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 503 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: pathArray } = await params;
    const path = pathArray.join('/');
    const body = await request.json().catch(() => ({}));
    const url = `${BACKEND_URL}/api/sentiment/${path}`;

    console.log(`[Proxy] Proxying sentiment POST request: ${url}`);
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`[Proxy] Backend error: ${response.status} ${response.statusText}`, errorText);
      return NextResponse.json(
        { error: 'Backend unavailable', status: response.status, details: errorText },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('[Proxy] Failed to proxy request:', error);
    return NextResponse.json(
      { error: 'Backend unavailable', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 503 }
    );
  }
}

