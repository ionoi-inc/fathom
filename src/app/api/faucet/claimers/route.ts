import { NextResponse } from 'next/server';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { FAUCET_CLAIM_AMOUNT } from '@/lib/constants';

export async function GET() {
  try {
    if (!isSupabaseConfigured()) {
      console.warn('[Faucet Claimers API] Supabase not configured - returning empty list');
      return NextResponse.json({
        claimers: [],
        total: 0,
        sellers: 0,
      });
    }

    const supabase = getSupabaseClient();

    // Fetch all claims with cached seller status, ordered by most recent
    // Only get claims with valid claimed_at dates
    const { data: allClaims, error: fetchError } = await supabase
      .from('faucet_claims')
      .select('username, fid, wallet_address, claim_amount, claimed_at, current_balance, is_seller, sold_amount')
      .not('claimed_at', 'is', null)
      .order('claimed_at', { ascending: false })
      .limit(1000); // Limit to prevent huge queries

    if (fetchError) {
      console.error('[Faucet Claimers API] Supabase query error:', {
        message: fetchError.message,
        details: fetchError.details,
        hint: fetchError.hint,
        code: fetchError.code,
      });
      // Return more detailed error for debugging
      return NextResponse.json(
        {
          error: 'Failed to fetch claimers',
          details: fetchError.message,
          code: fetchError.code,
          hint: fetchError.hint
        },
        { status: 500 }
      );
    }

    if (!allClaims) {
      console.warn('[Faucet Claimers API] No claims data returned from Supabase');
      return NextResponse.json({
        claimers: [],
        total: 0,
        sellers: 0,
      });
    }

    // Log claims without usernames for debugging
    const claimsWithoutUsername = allClaims?.filter(c => !c.username) || [];
    if (claimsWithoutUsername.length > 0) {
      console.warn('[Faucet Claimers API] Found claims without usernames:', {
        count: claimsWithoutUsername.length,
        wallets: claimsWithoutUsername.map(c => c.wallet_address),
      });
    }

    // Filter to only show claims with usernames (for the public list)
    const data = allClaims?.filter(c => c.username) || [];

    // Get unique usernames with their most recent claim data (including cached seller status)
    const uniqueClaimers = new Map<string, {
      username: string;
      fid: number | null;
      walletAddress: string;
      claimAmount: number;
      currentBalance: number;
      hasSold: boolean;
      soldAmount: number;
      claimedAt: string;
    }>();

    data?.forEach((claim) => {
      if (claim.username && claim.wallet_address && claim.claimed_at) {
        try {
          // If username already exists, keep the most recent claim
          const existing = uniqueClaimers.get(claim.username);

          // Safely parse date
          let claimDate: Date | null = null;
          try {
            claimDate = new Date(claim.claimed_at);
            if (isNaN(claimDate.getTime())) {
              claimDate = null;
            }
          } catch (e) {
            claimDate = null;
          }

          const shouldUpdate = !existing ||
            (claimDate && existing.claimedAt && claimDate > new Date(existing.claimedAt)) ||
            (!existing.claimedAt && claimDate);

          if (shouldUpdate) {
            uniqueClaimers.set(claim.username, {
              username: claim.username,
              fid: claim.fid,
              walletAddress: claim.wallet_address,
              claimAmount: Number(claim.claim_amount) || FAUCET_CLAIM_AMOUNT,
              currentBalance: claim.current_balance !== null ? Number(claim.current_balance) : (Number(claim.claim_amount) || FAUCET_CLAIM_AMOUNT),
              hasSold: claim.is_seller || false,
              soldAmount: claim.sold_amount !== null ? Number(claim.sold_amount) : 0,
              claimedAt: claim.claimed_at || new Date().toISOString(), // Fallback if null
            });
          }
        } catch (error: any) {
          // Skip invalid claims but log them
          console.warn('[Faucet Claimers API] Skipping invalid claim:', {
            username: claim.username,
            error: error.message,
          });
        }
      }
    });

    const claimersArray = Array.from(uniqueClaimers.values());

    return NextResponse.json({
      claimers: claimersArray,
      total: claimersArray.length,
      sellers: claimersArray.filter(c => c.hasSold).length,
    });
  } catch (error: any) {
    console.error('[Faucet Claimers API] Error:', error);
    console.error('[Faucet Claimers API] Error stack:', error.stack);
    return NextResponse.json(
      {
        error: error.message || 'Failed to fetch claimers',
        type: error.constructor?.name,
        stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
      },
      { status: 500 }
    );
  }
}
