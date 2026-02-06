import { NextResponse } from 'next/server';
import { createPublicClient, http } from 'viem';
import { base } from 'viem/chains';
import { FATHOM_STAKING_ADDRESS } from '@/lib/constants';

// Backend URL (fallback)
const BACKEND_URL = process.env.BACKEND_URL || process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5101';

const STAKING_ABI = [
    {
        "inputs": [],
        "name": "stakerFeePercent",
        "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
        "stateMutability": "view",
        "type": "function"
    },
    {
        "inputs": [],
        "name": "treasuryFeePercent",
        "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
        "stateMutability": "view",
        "type": "function"
    },
    {
        "inputs": [],
        "name": "burnFeePercent",
        "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
        "stateMutability": "view",
        "type": "function"
    }
] as const;

/**
 * Read fee percentages from staking contract
 */
async function getFeePercentages(): Promise<{ staker: number; treasury: number; burn: number }> {
    // Defaults are contract defaults, but actual distribution is dynamic based on MCAP tier
    const defaults = { staker: 60, treasury: 25, burn: 15 };

    if (!FATHOM_STAKING_ADDRESS || FATHOM_STAKING_ADDRESS === '') {
        return defaults;
    }

    try {
        const rpcUrl = process.env.NEXT_PUBLIC_BASE_RPC_URL || process.env.BASE_RPC_URL || 'https://mainnet.base.org';
        const publicClient = createPublicClient({
            chain: base,
            transport: http(rpcUrl)
        });

        const [stakerFeePercent, treasuryFeePercent, burnFeePercent] = await Promise.all([
            publicClient.readContract({
                address: FATHOM_STAKING_ADDRESS as `0x${string}`,
                abi: STAKING_ABI,
                functionName: 'stakerFeePercent'
            }).catch(() => null),
            publicClient.readContract({
                address: FATHOM_STAKING_ADDRESS as `0x${string}`,
                abi: STAKING_ABI,
                functionName: 'treasuryFeePercent'
            }).catch(() => null),
            publicClient.readContract({
                address: FATHOM_STAKING_ADDRESS as `0x${string}`,
                abi: STAKING_ABI,
                functionName: 'burnFeePercent'
            }).catch(() => null)
        ]);

        if (stakerFeePercent && treasuryFeePercent && burnFeePercent) {
            return {
                staker: Number(stakerFeePercent) / 100,
                treasury: Number(treasuryFeePercent) / 100,
                burn: Number(burnFeePercent) / 100
            };
        }
    } catch (error) {
        console.error('[Threshold Status API] Failed to read fee percentages from contract:', error);
    }

    return defaults;
}

// FATHOM token address on Base
const FATHOM_TOKEN_ADDRESS = '0x945320509683cfc75190684a8d258e8711353b07';

/**
 * Fetch FATHOM market cap and price from DexScreener
 */
async function fetchFathomData(): Promise<{ mcap: number; price: number }> {
    try {
        const response = await fetch(
            `https://api.dexscreener.com/latest/dex/tokens/${FATHOM_TOKEN_ADDRESS}`,
            {
                cache: 'no-store',
                signal: AbortSignal.timeout(10000)
            }
        );

        if (!response.ok) {
            throw new Error(`DexScreener returned ${response.status}`);
        }

        const data = await response.json();

        if (!data.pairs || data.pairs.length === 0) {
            throw new Error('No pairs found');
        }

        // Find the pair with highest liquidity
        const bestPair = data.pairs.reduce((max: any, pair: any) =>
            (pair.liquidity?.usd || 0) > (max.liquidity?.usd || 0) ? pair : max
        );

        const price = parseFloat(bestPair.priceUsd);
        if (isNaN(price) || price <= 0) {
            throw new Error('Invalid price from DexScreener');
        }

        // Use market cap from DexScreener if available
        let mcap = bestPair.fdv || bestPair.marketCap;
        if (!mcap || mcap === 0) {
            // Fallback: calculate from price × supply
            mcap = price * 1000000000; // 1 billion
        } else {
            mcap = parseFloat(mcap);
        }

        if (isNaN(mcap) || mcap <= 0) {
            throw new Error('Invalid market cap from DexScreener');
        }

        return { mcap, price };
    } catch (error: any) {
        console.error(`[Threshold Status API] DexScreener fetch failed: ${error.message}`);
        throw error;
    }
}

/**
 * Calculate MCAP tier status
 */
function calculateMcapStatus(mcap: number): {
    currentMcap: number;
    tier: 'inactive' | 'tier1' | 'tier2' | 'tier3';
    sharePercentage: number;
    burnEnabled: boolean;
    stakingEnabled: boolean;
    lastChecked: number;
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
        stakingEnabled,
        lastChecked: Date.now()
    };
}

/**
 * GET /api/fee-claim/threshold-status
 * Returns MCAP status and distribution thresholds
 */
export async function GET() {
    try {
        // Try backend first
        try {
            const response = await fetch(`${BACKEND_URL}/api/fee-claim/threshold-status`, {
                headers: {
                    'ngrok-skip-browser-warning': 'true',
                },
                cache: 'no-store',
                signal: AbortSignal.timeout(3000),
            });

            if (response.ok) {
                const data = await response.json();
                // Ensure MCAP is correct (backend might have old calculation)
                if (data.mcap && data.mcap.currentMcap) {
                    // Verify MCAP is reasonable (not calculated from total supply incorrectly)
                    const { mcap: directMcap } = await fetchFathomData();
                    if (Math.abs(data.mcap.currentMcap - directMcap) > directMcap * 0.5) {
                        // MCAP differs significantly, use direct fetch
                        console.log(`[Threshold Status API] Backend MCAP (${data.mcap.currentMcap}) differs from direct (${directMcap}), using direct`);
                        const mcapStatus = calculateMcapStatus(directMcap);
                        data.mcap = mcapStatus;
                    }
                }
                // Override distribution percentages with contract values
                const feePercentages = await getFeePercentages();
                if (data.distribution) {
                    data.distribution.burnPercentage = feePercentages.burn;
                    data.distribution.stakingPercentage = feePercentages.staker;
                    data.distribution.treasuryPercentage = feePercentages.treasury;
                }
                return NextResponse.json(data);
            }
        } catch (backendError: any) {
            console.log('[Threshold Status API] Backend unavailable, fetching directly...');
        }

        // Fallback: fetch MCAP directly
        const { mcap } = await fetchFathomData();
        const mcapStatus = calculateMcapStatus(mcap);

        // Read fee percentages from contract
        const feePercentages = await getFeePercentages();

        const response = {
            mcap: mcapStatus,
            scheduler: null,
            thresholds: {
                tier1: 25000,
                tier2: 50000,
                tier3: 100000
            },
            distribution: {
                burnEnabled: mcapStatus.burnEnabled,
                stakingEnabled: mcapStatus.stakingEnabled,
                burnPercentage: feePercentages.burn,
                stakingPercentage: feePercentages.staker,
                treasuryPercentage: feePercentages.treasury
            }
        };

        return NextResponse.json(response);
    } catch (error: any) {
        console.error('[Threshold Status API] Error:', error);
        return NextResponse.json(
            {
                error: error.message || 'Failed to fetch threshold status',
                mcap: {
                    currentMcap: 0,
                    tier: 'inactive',
                    sharePercentage: 0,
                    burnEnabled: false,
                    stakingEnabled: false,
                    lastChecked: Date.now()
                },
                scheduler: null,
                thresholds: {
                    tier1: 25000,
                    tier2: 50000,
                    tier3: 100000
                },
                distribution: {
                    burnEnabled: false,
                    stakingEnabled: false,
                    burnPercentage: 0, // Dynamic based on MCAP tier
                    stakingPercentage: 0, // Dynamic based on MCAP tier
                    treasuryPercentage: 100 // All fees go to treasury when inactive
                }
            },
            { status: 500 }
        );
    }
}
