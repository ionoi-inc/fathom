import { NextResponse } from 'next/server';

// Backend URL (never derive from Next.js dev server port)
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5101';

export async function GET() {
    try {
        const response = await fetch(`${BACKEND_URL}/api/fees`, {
            cache: 'no-store',
        });

        if (!response.ok) {
            return NextResponse.json(
                { error: 'Failed to fetch fees' },
                { status: response.status }
            );
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error: any) {
        console.error('[API] Error fetching fees:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to fetch fees' },
            { status: 500 }
        );
    }
}

