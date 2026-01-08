import { NextRequest, NextResponse } from 'next/server';

// Backend URL (never derive from Next.js dev server port)
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5101';

export async function GET() {
    try {
        const response = await fetch(`${BACKEND_URL}/api/fathom/targets`, {
            cache: 'no-store',
        });

        if (!response.ok) {
            return NextResponse.json(
                { error: 'Failed to fetch targets' },
                { status: response.status }
            );
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error: any) {
        console.error('[API] Error fetching targets:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to fetch targets' },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const response = await fetch(`${BACKEND_URL}/api/fathom/targets`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
            cache: 'no-store',
        });

        if (!response.ok) {
            return NextResponse.json(
                { error: 'Failed to add target' },
                { status: response.status }
            );
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error: any) {
        console.error('[API] Error adding target:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to add target' },
            { status: 500 }
        );
    }
}

export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json();
        console.log('[API] DELETE /api/fathom/targets - Request body:', body);

        const response = await fetch(`${BACKEND_URL}/api/fathom/targets`, {
            method: 'DELETE',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
            cache: 'no-store',
        });

        console.log('[API] DELETE /api/fathom/targets - Backend response status:', response.status);

        if (!response.ok) {
            const errorText = await response.text();
            console.error('[API] DELETE /api/fathom/targets - Backend error:', errorText);
            return NextResponse.json(
                { error: 'Failed to remove target', details: errorText },
                { status: response.status }
            );
        }

        const data = await response.json();
        console.log('[API] DELETE /api/fathom/targets - Success:', data);
        return NextResponse.json(data);
    } catch (error: any) {
        console.error('[API] Error removing target:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to remove target' },
            { status: 500 }
        );
    }
}

