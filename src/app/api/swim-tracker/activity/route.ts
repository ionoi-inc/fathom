import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '50');

    // TODO: Connect to Drown backend SwimTrackerService
    // This endpoint should fetch real swap events from the monitoring service

    // For now, return empty array
    // Real activity will be populated once backend monitoring is integrated via WebSocket or SSE

    return NextResponse.json({
        activities: [],
        message: 'Real-time monitoring not yet connected. Activity will appear once backend service detects @swim swaps.'
    });
}
