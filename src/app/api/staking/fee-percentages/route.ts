import { NextResponse } from 'next/server';
import { createPublicClient, http } from 'viem';
import { base } from 'viem/chains';
import { FATHOM_STAKING_ADDRESS } from '@/lib/constants';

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
 * GET /api/staking/fee-percentages
 * Get fee distribution percentages from the staking contract
 */
export async function GET() {
    try {
        if (!FATHOM_STAKING_ADDRESS || FATHOM_STAKING_ADDRESS === '') {
            return NextResponse.json({
                error: 'Staking contract address not configured',
                stakerFeePercent: 60,
                treasuryFeePercent: 25,
                burnFeePercent: 15
            }, { status: 200 });
        }

        const rpcUrl = process.env.NEXT_PUBLIC_BASE_RPC_URL || process.env.BASE_RPC_URL || 'https://mainnet.base.org';
        const publicClient = createPublicClient({
            chain: base,
            transport: http(rpcUrl)
        });

        // Read fee percentages from contract
        const [stakerFeePercent, treasuryFeePercent, burnFeePercent] = await Promise.all([
            publicClient.readContract({
                address: FATHOM_STAKING_ADDRESS as `0x${string}`,
                abi: STAKING_ABI,
                functionName: 'stakerFeePercent'
            }),
            publicClient.readContract({
                address: FATHOM_STAKING_ADDRESS as `0x${string}`,
                abi: STAKING_ABI,
                functionName: 'treasuryFeePercent'
            }),
            publicClient.readContract({
                address: FATHOM_STAKING_ADDRESS as `0x${string}`,
                abi: STAKING_ABI,
                functionName: 'burnFeePercent'
            })
        ]);

        // Convert from basis points (6000 = 60%) to percentage
        const stakerPercent = Number(stakerFeePercent) / 100;
        const treasuryPercent = Number(treasuryFeePercent) / 100;
        const burnPercent = Number(burnFeePercent) / 100;

        return NextResponse.json({
            stakerFeePercent: stakerPercent,
            treasuryFeePercent: treasuryPercent,
            burnFeePercent: burnPercent,
            // Also return in basis points for compatibility
            stakerFeePercentBasisPoints: Number(stakerFeePercent),
            treasuryFeePercentBasisPoints: Number(treasuryFeePercent),
            burnFeePercentBasisPoints: Number(burnFeePercent)
        });
    } catch (error: any) {
        console.error('[Fee Percentages API] Error:', error);
        // Return defaults if contract read fails
        return NextResponse.json({
            error: error.message,
            stakerFeePercent: 60,
            treasuryFeePercent: 25,
            burnFeePercent: 15,
            stakerFeePercentBasisPoints: 6000,
            treasuryFeePercentBasisPoints: 2500,
            burnFeePercentBasisPoints: 1500
        }, { status: 200 });
    }
}
