import { NextRequest, NextResponse } from 'next/server';

// Backend URL (never derive from Next.js dev server port)
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5101';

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
      const errorText = await response.text().catch(() => '');
      console.error(`[Proxy] Backend error: ${response.status} ${response.statusText}`);
      // Limit error text to prevent serialization issues
      const safeError = errorText.length > 500 ? errorText.substring(0, 500) + '...' : errorText;
      return NextResponse.json(
        { error: 'Backend unavailable', status: response.status, details: safeError },
        { status: response.status }
      );
    }

    const data = await response.json();
    console.log(`[Proxy] Successfully proxied fathom request`);
    // Don't log full response data (can be huge and cause serialization issues)
    console.log(`[Proxy] Response received (${JSON.stringify(data).length} chars)`);
    return NextResponse.json(data);
  } catch (error) {
    // Safely handle error serialization
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('[Proxy] Failed to proxy GET request:', errorMessage);
    const safeError = errorMessage.length > 500 ? errorMessage.substring(0, 500) + '...' : errorMessage;
    return NextResponse.json(
      { error: 'Backend unavailable', details: safeError },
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
      const errorText = await response.text().catch(() => '');
      console.error(`[Proxy] Backend error: ${response.status} ${response.statusText}`);
      const safeError = errorText.length > 500 ? errorText.substring(0, 500) + '...' : errorText;
      return NextResponse.json(
        { error: 'Backend unavailable', status: response.status, details: safeError },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    // Safely handle error serialization
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('[Proxy] Failed to proxy POST request:', errorMessage);
    const safeError = errorMessage.length > 500 ? errorMessage.substring(0, 500) + '...' : errorMessage;
    return NextResponse.json(
      { error: 'Backend unavailable', details: safeError },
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
      const errorText = await response.text().catch(() => '');
      console.error(`[Proxy] Backend error: ${response.status} ${response.statusText}`);
      const safeError = errorText.length > 500 ? errorText.substring(0, 500) + '...' : errorText;
      return NextResponse.json(
        { error: 'Backend unavailable', status: response.status, details: safeError },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    // Safely handle error serialization
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('[Proxy] Failed to proxy DELETE request:', errorMessage);
    const safeError = errorMessage.length > 500 ? errorMessage.substring(0, 500) + '...' : errorMessage;
    return NextResponse.json(
      { error: 'Backend unavailable', details: safeError },
      { status: 503 }
    );
  }
}

