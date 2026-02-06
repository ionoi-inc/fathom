import { NextResponse } from 'next/server';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { createPublicClient, http, formatUnits } from 'viem';
import { base } from 'viem/chains';
import { FATHOM_TOKEN_ADDRESS, FAUCET_CLAIM_AMOUNT } from '@/lib/constants';

// ERC20 ABI for balanceOf
const erc20Abi = [
  {
    inputs: [{ name: '_owner', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: 'balance', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

// Only check balances that haven't been checked in the last 3 hours
const CHECK_INTERVAL_HOURS = 3;

export async function POST(request: Request) {
  // Optional: Add API key check for security
  const authHeader = request.headers.get('authorization');
  const expectedKey = process.env.FAUCET_UPDATE_KEY;

  if (expectedKey && authHeader !== `Bearer ${expectedKey}`) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'Supabase not configured' },
      { status: 500 }
    );
  }

  try {
    const supabase = getSupabaseClient();
    const publicClient = createPublicClient({
      chain: base,
      transport: http(),
    });

    // Get all claims that need checking (haven't been checked in the last 3 hours)
    const cutoffTime = new Date();
    cutoffTime.setHours(cutoffTime.getHours() - CHECK_INTERVAL_HOURS);

    const { data: claimsToCheck, error: fetchError } = await supabase
      .from('faucet_claims')
      .select('id, wallet_address, claim_amount')
      .or(`last_balance_check.is.null,last_balance_check.lt.${cutoffTime.toISOString()}`)
      .limit(50); // Process in batches to avoid rate limits

    if (fetchError) {
      console.error('[Update Seller Status] Error fetching claims:', fetchError);
      return NextResponse.json(
        { error: 'Failed to fetch claims' },
        { status: 500 }
      );
    }

    if (!claimsToCheck || claimsToCheck.length === 0) {
      return NextResponse.json({
        message: 'No claims need checking',
        checked: 0,
      });
    }

    let checked = 0;
    let sellersFound = 0;

    // Check balances in parallel (but limit concurrency)
    const balanceChecks = claimsToCheck.map(async (claim) => {
      try {
        const balance = await publicClient.readContract({
          address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
          abi: erc20Abi,
          functionName: 'balanceOf',
          args: [claim.wallet_address as `0x${string}`],
        });

        const currentBalance = Number(formatUnits(balance as bigint, 18));
        const claimAmount = Number(claim.claim_amount) || FAUCET_CLAIM_AMOUNT;

        // Consider them a seller if they have less than 10% of their claim amount
        const soldThreshold = claimAmount * 0.1;
        const isSeller = currentBalance < soldThreshold;
        const soldAmount = Math.max(0, claimAmount - currentBalance);

        // Update the database
        const { error: updateError } = await supabase
          .from('faucet_claims')
          .update({
            current_balance: currentBalance,
            is_seller: isSeller,
            sold_amount: soldAmount,
            last_balance_check: new Date().toISOString(),
          })
          .eq('id', claim.id);

        if (updateError) {
          console.error(`[Update Seller Status] Error updating claim ${claim.id}:`, updateError);
        } else {
          checked++;
          if (isSeller) sellersFound++;
        }
      } catch (error) {
        console.error(`[Update Seller Status] Error checking balance for ${claim.wallet_address}:`, error);
      }
    });

    await Promise.all(balanceChecks);

    return NextResponse.json({
      message: 'Seller status updated',
      checked,
      sellersFound,
      totalProcessed: claimsToCheck.length,
    });
  } catch (error: any) {
    console.error('[Update Seller Status] Error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to update seller status' },
      { status: 500 }
    );
  }
}
