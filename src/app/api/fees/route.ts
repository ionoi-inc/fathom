import { NextResponse } from 'next/server';

// Backend URL (never derive from Next.js dev server port)
const BACKEND_URL = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5101';

export async function GET() {
    try {
        const response = await fetch(`${BACKEND_URL}/api/fees`, {
            cache: 'no-store',
            signal: AbortSignal.timeout(3000),
        }).catch(() => null);

        if (!response || !response.ok) {
            // Backend unavailable or error - return empty data with 200 status
            return NextResponse.json({
                totalFees: 0,
                copyTradingFees: 0,
                agentTradingFees: 0,
                nftSalesFees: 0,
                purchasingPower: 0,
                history: [],
                milestones: {
                    current: 0,
                    next: 0,
                    progress: 0
                },
                lastUpdated: Date.now()
            }, { status: 200 });
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error: any) {
        // Any error - return empty data with 200 status
        console.warn('[Fees API] Backend unavailable, returning empty data');
        return NextResponse.json({
            totalFees: 0,
            copyTradingFees: 0,
            agentTradingFees: 0,
            nftSalesFees: 0,
            purchasingPower: 0,
            history: [],
            milestones: {
                current: 0,
                next: 0,
                progress: 0
            },
            lastUpdated: Date.now()
        }, { status: 200 });
    }
}

