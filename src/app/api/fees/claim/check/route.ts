import { NextResponse } from 'next/server';

// Backend URL
const BACKEND_URL = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5101';

/**
 * GET /api/fees/claim/check
 * Get pending LP fees and calculate distribution breakdown
 */
export async function GET() {
    try {
        // Fetch pending fees from backend
        const response = await fetch(`${BACKEND_URL}/api/fees/claim/check`, {
            cache: 'no-store',
            signal: AbortSignal.timeout(5000),
        }).catch(() => null);

        if (!response || !response.ok) {
            const errorText = response ? await response.text().catch(() => 'Unknown error') : 'Backend unavailable';
            console.error(`[Pending Fees API] Backend error (${response?.status || 'no response'}):`, errorText);
            // Return error response but still show correct percentages
            return NextResponse.json({
                token0Fees: '0',
                token1Fees: '0',
                token0: '',
                token1: '',
                totalWETH: '0',
                breakdown: {
                    wethForBurn: '0',
                    wethForStaking: '0',
                    wethForTreasury: '0',
                    burnPercentage: 0,
                    stakingPercentage: 0,
                    treasuryPercentage: 100,
                    thresholdsMet: false
                },
                error: errorText
            }, { status: 200 });
        }

        const fees = await response.json();

        // Ensure we have the expected format
        if (!fees || typeof fees.token1Fees === 'undefined') {
            console.error('[Pending Fees API] Invalid response format from backend:', fees);
            return NextResponse.json({
                token0Fees: '0',
                token1Fees: '0',
                token0: fees?.token0 || '',
                token1: fees?.token1 || '',
                totalWETH: '0',
                breakdown: {
                    wethForBurn: '0',
                    wethForStaking: '0',
                    wethForTreasury: '0',
                    burnPercentage: 0,
                    stakingPercentage: 0,
                    treasuryPercentage: 100,
                    thresholdsMet: false
                },
                error: 'Invalid response format from backend'
            }, { status: 200 });
        }

        // Get MCAP status to check if thresholds are met and get tier percentage
        const mcapResponse = await fetch(`${BACKEND_URL}/api/mcap/status`, {
            cache: 'no-store',
            signal: AbortSignal.timeout(3000),
        }).catch(() => null);

        let thresholdsMet = false;
        let sharePercentage = 0; // MCAP tier percentage (16.67, 20, or 33.33)
        let burnPercentage = 0;
        let stakingPercentage = 0;
        let treasuryPercentage = 100;

        if (mcapResponse && mcapResponse.ok) {
            const mcapData = await mcapResponse.json();

            // Frontend API returns: { currentMcap, currentTier: { share, ... }, tiersConfig }
            // Backend API returns: { currentMcap, sharePercentage, burnEnabled, stakingEnabled, ... }
            // Try both formats
            const shareFromTier = mcapData.currentTier?.share;
            const shareFromBackend = mcapData.sharePercentage;
            sharePercentage = shareFromTier || shareFromBackend || 0;

            // Check thresholds - frontend API doesn't have these, so we calculate from MCAP
            const currentMcap = mcapData.currentMcap || 0;
            thresholdsMet = currentMcap >= 25000; // Threshold is $25k

            if (thresholdsMet && sharePercentage > 0) {
                // Dynamic split: sharePercent to burn, sharePercent to staking, rest to treasury
                burnPercentage = sharePercentage;
                stakingPercentage = sharePercentage;
                treasuryPercentage = 100 - (sharePercentage * 2);
            }
        }

        // Calculate breakdown (token1 is WETH)
        const totalWETH = BigInt(fees.token1Fees || '0');

        let wethForBurn = '0';
        let wethForStaking = '0';
        let wethForTreasury = totalWETH.toString();

        if (thresholdsMet && totalWETH > BigInt(0) && sharePercentage > 0) {
            // Use sharePercentage for both burn and staking (basis points: 1667, 2000, or 3333)
            const shareBasisPoints = Math.round(sharePercentage * 100);
            wethForBurn = ((totalWETH * BigInt(shareBasisPoints)) / BigInt(10000)).toString();
            wethForStaking = ((totalWETH * BigInt(shareBasisPoints)) / BigInt(10000)).toString();
            wethForTreasury = (totalWETH - BigInt(wethForBurn) - BigInt(wethForStaking)).toString();
        }

        return NextResponse.json({
            ...fees,
            totalWETH: totalWETH.toString(),
            breakdown: {
                wethForBurn,
                wethForStaking,
                wethForTreasury,
                burnPercentage,
                stakingPercentage,
                treasuryPercentage,
                thresholdsMet
            }
        });
    } catch (error: any) {
        console.error('[Pending Fees API] Error:', error);
        return NextResponse.json({
            token0Fees: '0',
            token1Fees: '0',
            token0: '',
            token1: '',
            totalWETH: '0',
            breakdown: {
                wethForBurn: '0',
                wethForStaking: '0',
                wethForTreasury: '0',
                burnPercentage: 0,
                stakingPercentage: 0,
                treasuryPercentage: 100,
                thresholdsMet: false
            }
        }, { status: 200 });
    }
}
