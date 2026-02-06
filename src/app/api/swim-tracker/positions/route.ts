import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const fid = searchParams.get('fid');

    if (!fid) {
        return NextResponse.json({ error: 'FID required' }, { status: 400 });
    }

    // TODO: Fetch real positions from Supabase/Drown backend
    // This should query the user's active positions and treasury stats

    // For now, return empty state
    const emptyStats = {
        balance: '0',
        allocated: '0',
        reserve: '0',
        activePositions: 0,
        totalPnL: '0'
    };

    return NextResponse.json({
        positions: [],
        stats: emptyStats,
        message: 'No positions yet. Positions will appear once automated mode executes trades.'
    });
}
