import { NextResponse } from 'next/server';

// FATHOM token address on Base
const FATHOM_TOKEN_ADDRESS = '0x945320509683cfc75190684a8d258e8711353b07';
const FATHOM_TOTAL_SUPPLY = 1000000000; // 1 Billion

/**
 * Fetch FATHOM market cap and price from DexScreener
 * Returns both market cap (from API) and price
 */
async function fetchFathomData(): Promise<{ mcap: number; price: number }> {
    try {
        // Create AbortController for timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10000);

        const response = await fetch(
            `https://api.dexscreener.com/latest/dex/tokens/${FATHOM_TOKEN_ADDRESS}`,
            {
                cache: 'no-store',
                signal: controller.signal
            }
        );

        clearTimeout(timeoutId);

        if (!response.ok) {
            throw new Error(`DexScreener returned ${response.status}`);
        }

        const data = await response.json();

        if (!data.pairs || data.pairs.length === 0) {
            throw new Error('No pairs found');
        }

        // Find the pair with highest liquidity (same as backend logic)
        const bestPair = data.pairs.reduce((max: any, pair: any) =>
            (pair.liquidity?.usd || 0) > (max.liquidity?.usd || 0) ? pair : max
        );

        const price = parseFloat(bestPair.priceUsd);
        if (isNaN(price) || price <= 0) {
            throw new Error('Invalid price from DexScreener');
        }

        // Use market cap from DexScreener if available, otherwise calculate from price
        let mcap = bestPair.fdv || bestPair.marketCap;
        if (!mcap || mcap === 0) {
            // Fallback: calculate from price × supply (but this is less accurate)
            mcap = price * FATHOM_TOTAL_SUPPLY;
        } else {
            mcap = parseFloat(mcap);
        }

        if (isNaN(mcap) || mcap <= 0) {
            throw new Error('Invalid market cap from DexScreener');
        }

        return { mcap, price };
    } catch (error: any) {
        console.error(`[MCAP Status API] DexScreener fetch failed: ${error?.message || String(error)}`);
        // Don't throw - let the outer handler return fallback data
        throw error;
    }
}

/**
 * Calculate MCAP and tier status
 */
function calculateMcapStatus(mcap: number): {
    currentMcap: number;
    tier: 'inactive' | 'tier1' | 'tier2' | 'tier3';
    sharePercentage: number;
    burnEnabled: boolean;
    stakingEnabled: boolean;
} {
    const TIER1_THRESHOLD = 25000;
    const TIER2_THRESHOLD = 50000;
    const TIER3_THRESHOLD = 100000;

    let tier: 'inactive' | 'tier1' | 'tier2' | 'tier3';
    let sharePercentage: number;

    if (mcap < TIER1_THRESHOLD) {
        tier = 'inactive';
        sharePercentage = 0;
    } else if (mcap < TIER2_THRESHOLD) {
        tier = 'tier1';
        sharePercentage = 7.5;
    } else if (mcap < TIER3_THRESHOLD) {
        tier = 'tier2';
        sharePercentage = 15;
    } else {
        tier = 'tier3';
        sharePercentage = 33;
    }

    const burnEnabled = mcap >= TIER1_THRESHOLD;
    const stakingEnabled = mcap >= TIER1_THRESHOLD;

    return {
        currentMcap: mcap,
        tier,
        sharePercentage,
        burnEnabled,
        stakingEnabled
    };
}

/**
 * GET /api/mcap/status
 * Fetch MCAP directly from DexScreener (same as backend logic)
 */
export async function GET() {
    try {
        let backendData: {
            currentMcap: number;
            tier: string;
            sharePercentage: number;
            burnEnabled: boolean;
            stakingEnabled: boolean;
            lastChecked: number;
        };

        // Fetch market cap directly from DexScreener (uses actual circulating supply)
        try {
            const { mcap, price } = await fetchFathomData();
            const status = calculateMcapStatus(mcap);

            backendData = {
                ...status,
                lastChecked: Date.now()
            };

            console.log(`[MCAP Status API] MCAP=$${mcap.toLocaleString()}, Price=$${price.toFixed(8)}, Tier=${status.tier}`);
        } catch (error: any) {
            // If fetch fails, return fallback
            console.error(`[MCAP Status API] Fetch failed: ${error.message}`);
            backendData = {
                currentMcap: 0,
                tier: 'inactive',
                sharePercentage: 0,
                burnEnabled: false,
                stakingEnabled: false,
                lastChecked: Date.now()
            };
        }

        // Transform backend format to frontend format
        // Backend returns: { currentMcap, tier, sharePercentage, burnEnabled, stakingEnabled, lastChecked, nextThreshold }
        // Frontend expects: { currentMcap, currentTier: { label, threshold, share, color }, tiersConfig: [...] }

        const tierLabels: Record<string, string> = {
            'inactive': 'Inactive',
            'tier1': 'Tier 1',
            'tier2': 'Tier 2',
            'tier3': 'Tier 3'
        };

        const tierColors: Record<string, string> = {
            'inactive': 'text-gray-500',
            'tier1': 'text-blue-400',
            'tier2': 'text-purple-400',
            'tier3': 'text-biolum-cyan'
        };

        const tierThresholds: Record<string, number> = {
            'inactive': 0,
            'tier1': 25000,
            'tier2': 50000,
            'tier3': 100000
        };

        const currentTier = {
            label: tierLabels[backendData.tier] || 'Inactive',
            threshold: tierThresholds[backendData.tier] || 0,
            share: backendData.sharePercentage || 0,
            color: tierColors[backendData.tier] || 'text-gray-500'
        };

        const tiersConfig = [
            {
                label: 'Tier 1',
                threshold: 25000,
                share: 7.5,
                color: 'text-blue-400'
            },
            {
                label: 'Tier 2',
                threshold: 50000,
                share: 15,
                color: 'text-purple-400'
            },
            {
                label: 'Tier 3',
                threshold: 100000,
                share: 33,
                color: 'text-biolum-cyan'
            }
        ];

        const frontendData = {
            currentMcap: backendData.currentMcap || 0,
            currentTier,
            tiersConfig
        };

        return NextResponse.json(frontendData);
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error('[MCAP Status API] Failed to fetch MCAP status:', errorMessage);

        // Return fallback data instead of error to prevent 500
        return NextResponse.json({
            currentMcap: 0,
            currentTier: {
                label: 'Inactive',
                threshold: 0,
                share: 0,
                color: 'text-gray-500'
            },
            tiersConfig: [
                {
                    label: 'Tier 1',
                    threshold: 25000,
                    share: 7.5,
                    color: 'text-blue-400'
                },
                {
                    label: 'Tier 2',
                    threshold: 50000,
                    share: 15,
                    color: 'text-purple-400'
                },
                {
                    label: 'Tier 3',
                    threshold: 100000,
                    share: 33,
                    color: 'text-biolum-cyan'
                }
            ]
        }, { status: 200 });
    }
}
