import { NextResponse } from 'next/server';

// Backend URL (never derive from Next.js dev server port)
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:5101';

export async function GET() {
    try {
        const response = await fetch(`${BACKEND_URL}/api/babylon/markets`, { cache: 'no-store' });
        if (!response.ok) throw new Error('Backend Fetch Failed');
        const data = await response.json();
        return NextResponse.json(data.questions || []);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch markets' }, { status: 500 });
    }
}
