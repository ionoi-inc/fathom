import { NextRequest, NextResponse } from 'next/server';

// Backend URL - stored in ONE place (environment variable)
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';

/**
 * Proxy route for /api/fathom/* endpoints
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
    const url = `${BACKEND_URL}/api/fathom/${path}${searchParams ? `?${searchParams}` : ''}`;

    console.log(`[Proxy] Proxying fathom request: ${url}`);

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
    console.log(`[Proxy] Successfully proxied fathom request`);
    console.log(`[Proxy] Response data:`, JSON.stringify(data, null, 2));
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
    const url = `${BACKEND_URL}/api/fathom/${path}`;

    console.log(`[Proxy] Proxying fathom POST request: ${url}`);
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
      console.error(`[Proxy] Backend error: ${response.status} ${response.statusText}`);
      return NextResponse.json(
        { error: 'Backend unavailable', status: response.status },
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

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: pathArray } = await params;
    const path = pathArray.join('/');
    const body = await request.json().catch(() => ({}));
    const url = `${BACKEND_URL}/api/fathom/${path}`;

    console.log(`[Proxy] Proxying fathom DELETE request: ${url}`);
    const response = await fetch(url, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': 'true',
      },
      body: JSON.stringify(body),
      cache: 'no-store',
    });

    if (!response.ok) {
      console.error(`[Proxy] Backend error: ${response.status} ${response.statusText}`);
      return NextResponse.json(
        { error: 'Backend unavailable', status: response.status },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error('[Proxy] Failed to proxy DELETE request:', error);
    return NextResponse.json(
      { error: 'Backend unavailable', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 503 }
    );
  }
}

