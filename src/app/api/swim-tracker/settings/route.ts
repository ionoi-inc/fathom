import { NextRequest, NextResponse } from 'next/server';

// Mock data for testing - will be replaced with Supabase
const userSettings = new Map();

export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const fid = searchParams.get('fid');

    if (!fid) {
        return NextResponse.json({ error: 'FID required' }, { status: 400 });
    }

    // Get user settings
    const settings = userSettings.get(fid) || {
        mode: 'notification',
        sellDelay: 0
    };

    return NextResponse.json(settings);
}

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { fid, mode, sellDelay } = body;

        if (!fid) {
            return NextResponse.json({ error: 'FID required' }, { status: 400 });
        }

        // Save settings (in Supabase later)
        userSettings.set(fid, {
            mode,
            sellDelay: sellDelay || 0,
            updatedAt: new Date().toISOString()
        });

        console.log(`[SwimTracker] User ${fid} settings updated:`, { mode, sellDelay });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Settings update error:', error);
        return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
    }
}
