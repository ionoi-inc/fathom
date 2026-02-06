import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5101';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const fid = searchParams.get('fid');
  const requiredText = searchParams.get('requiredText');

  if (!fid || !requiredText) {
    return NextResponse.json(
      { error: 'Missing fid or requiredText parameter' },
      { status: 400 }
    );
  }

  try {
    // Fetch user's casts from backend
    const backendUrl = `${BACKEND_URL}/api/farcaster/casts/${fid}?limit=50`;

    let response: Response;
    try {
      response = await fetch(backendUrl, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        // Add timeout
        signal: AbortSignal.timeout(10000), // 10 second timeout
      });
    } catch (fetchError: any) {
      console.error('[Verify Cast API] Fetch error:', {
        error: fetchError.message,
        backendUrl,
        BACKEND_URL,
      });
      // If backend is down, return false (cast not verified) instead of error
      return NextResponse.json({
        hasRequiredCast: false,
        castCount: 0,
        error: 'Backend service unavailable',
      });
    }

    if (!response.ok) {
      console.error('[Verify Cast API] Backend response error:', {
        status: response.status,
        statusText: response.statusText,
        backendUrl,
      });
      // If backend returns error, return false instead of failing
      return NextResponse.json({
        hasRequiredCast: false,
        castCount: 0,
        error: `Backend returned ${response.status}`,
      });
    }

    const data = await response.json().catch((parseError: any) => {
      console.error('[Verify Cast API] JSON parse error:', parseError);
      return { casts: [] };
    });

    const casts = data.casts || [];

    // Check if any cast contains the required text
    const hasRequiredCast = casts.some((cast: any) => {
      const castText = (cast.text || '').toLowerCase();
      const searchText = requiredText.toLowerCase();
      return castText.includes(searchText);
    });

    return NextResponse.json({
      hasRequiredCast,
      castCount: casts.length,
    });
  } catch (error: any) {
    console.error('[Verify Cast API] Unexpected error:', error);
    // Return false instead of error to prevent UI breaking
    return NextResponse.json({
      hasRequiredCast: false,
      castCount: 0,
      error: error.message || 'Failed to verify cast',
    });
  }
}
