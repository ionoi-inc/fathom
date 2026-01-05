import { NextResponse } from 'next/server';

export async function GET() {
    try {
        const response = await fetch('http://localhost:3001/api/babylon/markets', { cache: 'no-store' });
        if (!response.ok) throw new Error('Backend Fetch Failed');
        const data = await response.json();
        return NextResponse.json(data.questions || []);
    } catch (error) {
        return NextResponse.json({ error: 'Failed to fetch markets' }, { status: 500 });
    }
}
