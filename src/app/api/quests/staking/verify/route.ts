import { NextRequest, NextResponse } from 'next/server';
import { isAddress, decodeEventLog } from 'viem';
import { createPublicClient, http, parseAbiItem } from 'viem';
import { base } from 'viem/chains';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { FATHOM_STAKING_ADDRESS } from '@/lib/constants';

const publicClient = createPublicClient({
    chain: base,
    transport: http('https://mainnet.base.org'),
});

// Staking contract ABI events
const STAKED_EVENT = parseAbiItem('event Staked(address indexed account, uint256 indexed stakeIndex, uint256 amount, uint256 lockPeriod, uint256 multiplier, uint256 unlockTime)');
const FEES_CLAIMED_EVENT = parseAbiItem('event FeesClaimed(address indexed account, uint256 amount)');

/**
 * POST /api/quests/staking/verify
 *
 * Verifies a staking or claim rewards transaction and tracks quest progress
 *
 * Body: { txHash: string, walletAddress: string, questType: 'STAKE_TOKENS' | 'CLAIM_REWARDS', fid?: number }
 */
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { txHash, walletAddress, questType, fid } = body;

        // Validate required fields
        if (!txHash || !walletAddress || !questType) {
            return NextResponse.json(
                { error: 'Missing required fields: txHash, walletAddress, questType' },
                { status: 400 }
            );
        }

        // Validate quest type
        if (questType !== 'STAKE_TOKENS' && questType !== 'CLAIM_REWARDS') {
            return NextResponse.json(
                { error: 'Invalid quest type. Must be STAKE_TOKENS or CLAIM_REWARDS' },
                { status: 400 }
            );
        }

        // Validate wallet address
        if (!isAddress(walletAddress)) {
            return NextResponse.json(
                { error: 'Invalid wallet address' },
                { status: 400 }
            );
        }

        // Validate transaction hash format (should be 0x + 64 hex chars)
        if (!/^0x[a-fA-F0-9]{64}$/.test(txHash)) {
            return NextResponse.json(
                { error: 'Invalid transaction hash format' },
                { status: 400 }
            );
        }

        // Check if Supabase is configured
        if (!isSupabaseConfigured()) {
            return NextResponse.json(
                { error: 'Database not configured' },
                { status: 503 }
            );
        }

        const supabase = getSupabaseClient();

        // Check if this transaction was already verified
        const { data: existingQuest, error: checkError } = await supabase
            .from('user_staking_quests')
            .select('id')
            .eq('tx_hash', txHash)
            .maybeSingle();

        if (checkError) {
            console.error('[Staking Quest Verify] Database check error:', checkError);
            return NextResponse.json(
                { error: 'Failed to check quest status' },
                { status: 500 }
            );
        }

        if (existingQuest) {
            return NextResponse.json(
                { error: 'This transaction has already been verified', alreadyClaimed: true },
                { status: 409 }
            );
        }

        // Verify transaction on-chain
        let transaction;
        let receipt;
        try {
            transaction = await publicClient.getTransaction({ hash: txHash as `0x${string}` });
            receipt = await publicClient.getTransactionReceipt({ hash: txHash as `0x${string}` });
        } catch (error: any) {
            console.error('[Staking Quest Verify] Failed to fetch transaction:', error);
            return NextResponse.json(
                { error: 'Failed to fetch transaction. Transaction may not exist or may be pending.' },
                { status: 502 }
            );
        }

        // Verify transaction was successful
        if (receipt.status !== 'success') {
            return NextResponse.json(
                { error: 'Transaction failed or was reverted' },
                { status: 400 }
            );
        }

        // Verify transaction is from the staking contract
        if (receipt.to?.toLowerCase() !== FATHOM_STAKING_ADDRESS.toLowerCase()) {
            return NextResponse.json(
                { error: 'Transaction is not from the staking contract' },
                { status: 400 }
            );
        }

        // Verify transaction is from the claimed wallet
        if (transaction.from.toLowerCase() !== walletAddress.toLowerCase()) {
            return NextResponse.json(
                { error: 'Transaction is not from the claimed wallet address' },
                { status: 403 }
            );
        }

        // Parse events from receipt
        let questData: {
            stake_amount?: string;
            reward_amount?: string;
            lock_period?: bigint;
        } = {};

        if (questType === 'STAKE_TOKENS') {
            // Look for Staked event
            const stakedEvents = receipt.logs
                .map((log) => {
                    try {
                        return decodeEventLog({
                            abi: [STAKED_EVENT],
                            data: log.data,
                            topics: log.topics,
                        });
                    } catch {
                        return null;
                    }
                })
                .filter((decoded): decoded is NonNullable<typeof decoded> => decoded !== null && decoded.eventName === 'Staked')
                .filter((decoded) => decoded.args.account?.toLowerCase() === walletAddress.toLowerCase());

            if (stakedEvents.length === 0) {
                return NextResponse.json(
                    { error: 'Transaction does not contain a Staked event from this wallet' },
                    { status: 400 }
                );
            }

            const stakedEvent = stakedEvents[0];
            questData.stake_amount = stakedEvent.args.amount?.toString() || '0';
            questData.lock_period = stakedEvent.args.lockPeriod || BigInt(0);
        } else if (questType === 'CLAIM_REWARDS') {
            // Look for FeesClaimed event
            const claimedEvents = receipt.logs
                .map((log) => {
                    try {
                        return decodeEventLog({
                            abi: [FEES_CLAIMED_EVENT],
                            data: log.data,
                            topics: log.topics,
                        });
                    } catch {
                        return null;
                    }
                })
                .filter((decoded): decoded is NonNullable<typeof decoded> => decoded !== null && decoded.eventName === 'FeesClaimed')
                .filter((decoded) => decoded.args.account?.toLowerCase() === walletAddress.toLowerCase());

            if (claimedEvents.length === 0) {
                return NextResponse.json(
                    { error: 'Transaction does not contain a FeesClaimed event from this wallet' },
                    { status: 400 }
                );
            }

            const claimedEvent = claimedEvents[0];
            questData.reward_amount = claimedEvent.args.amount?.toString() || '0';
        }

        // Get block timestamp
        let blockTimestamp: Date | null = null;
        try {
            const block = await publicClient.getBlock({ blockNumber: receipt.blockNumber });
            blockTimestamp = new Date(Number(block.timestamp) * 1000);
        } catch (error) {
            console.warn('[Staking Quest Verify] Failed to get block timestamp:', error);
        }

        // Store quest completion in database
        const { error: insertError } = await supabase
            .from('user_staking_quests')
            .insert({
                wallet_address: walletAddress,
                fid: fid || null,
                quest_type: questType,
                tx_hash: txHash,
                block_number: Number(receipt.blockNumber),
                tx_timestamp: blockTimestamp,
                stake_amount: questData.stake_amount || null,
                reward_amount: questData.reward_amount || null,
                lock_period: questData.lock_period ? Number(questData.lock_period) : null,
                is_valid: true,
            });

        if (insertError) {
            console.error('[Staking Quest Verify] Failed to store quest:', insertError);
            if (insertError.code === '23505') {
                return NextResponse.json(
                    { error: 'This transaction has already been verified', alreadyClaimed: true },
                    { status: 409 }
                );
            }
            return NextResponse.json(
                { error: 'Failed to record quest completion' },
                { status: 500 }
            );
        }

        return NextResponse.json({
            success: true,
            questType,
            txHash,
            message: `${questType === 'STAKE_TOKENS' ? 'Stake' : 'Claim rewards'} quest verified successfully!`,
        });

    } catch (error: any) {
        console.error('[Staking Quest Verify] Unexpected error:', error);
        return NextResponse.json(
            { error: error.message || 'Internal server error' },
            { status: 500 }
        );
    }
}

/**
 * GET /api/quests/staking/progress?walletAddress={address}
 *
 * Gets the current staking quest progress for a user
 */
export async function GET(request: NextRequest) {
    const searchParams = request.nextUrl.searchParams;
    const walletAddress = searchParams.get('walletAddress');

    if (!walletAddress) {
        return NextResponse.json(
            { error: 'Missing walletAddress parameter' },
            { status: 400 }
        );
    }

    if (!isAddress(walletAddress)) {
        return NextResponse.json(
            { error: 'Invalid wallet address' },
            { status: 400 }
        );
    }

    if (!isSupabaseConfigured()) {
        return NextResponse.json({
            hasStaked: false,
            hasClaimedRewards: false,
            totalStakes: 0,
            totalClaims: 0,
        });
    }

    try {
        const supabase = getSupabaseClient();

        // Get all valid quest completions for this wallet
        const { data: quests, error } = await supabase
            .from('user_staking_quests')
            .select('quest_type, verified_at')
            .eq('wallet_address', walletAddress)
            .eq('is_valid', true);

        if (error) {
            console.error('[Staking Quest Progress] Failed to fetch progress:', error);
            return NextResponse.json(
                { error: 'Failed to fetch progress' },
                { status: 500 }
            );
        }

        const stakes = quests?.filter(q => q.quest_type === 'STAKE_TOKENS') || [];
        const claims = quests?.filter(q => q.quest_type === 'CLAIM_REWARDS') || [];

        return NextResponse.json({
            hasStaked: stakes.length > 0,
            hasClaimedRewards: claims.length > 0,
            totalStakes: stakes.length,
            totalClaims: claims.length,
            firstStakeAt: stakes.length > 0 ? stakes[0].verified_at : null,
            lastClaimAt: claims.length > 0 ? claims[claims.length - 1].verified_at : null,
        });

    } catch (error: any) {
        console.error('[Staking Quest Progress] Unexpected error:', error);
        return NextResponse.json(
            { error: error.message || 'Internal server error' },
            { status: 500 }
        );
    }
}
