import { NextRequest, NextResponse } from 'next/server';
import { isAddress, keccak256, encodePacked, toBytes, Hex, createPublicClient, http } from 'viem';
import { base } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { ACHIEVEMENT_NFT_ADDRESS } from '@/lib/constants';

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:5101';
const ACHIEVEMENT_SIGNER_KEY = process.env.ACHIEVEMENT_SIGNER_PRIVATE_KEY;

// Create public client for reading contract state
const publicClient = createPublicClient({
    chain: base,
    transport: http('https://mainnet.base.org'),
});

// ABI for getNonce function
const getNonceAbi = [
    {
        name: 'getNonce',
        type: 'function',
        stateMutability: 'view',
        inputs: [{ name: '_user', type: 'address' }],
        outputs: [{ name: '', type: 'uint256' }],
    },
] as const;

// The 14 valid cast identifiers (unique phrases from each daily cast)
// These are used to verify the cast contains the required content
const VALID_CAST_IDENTIFIERS = [
  '@fathom is pulling me into the abyss',           // Day 1
  'Two AI agents. Two perspectives. One truth',     // Day 2
  'The agents aren\'t just predicting, they\'re debating', // Day 3
  'This one tells you what you need to know',       // Day 4
  'Free tokens, real insights, zero fluff',         // Day 5
  'FATHOM sees the macro. ABYSS hunts the micro',  // Day 6
  'could claim my NFT now',                         // Day 7
  'Legends keep diving',                            // Day 8
  'The AI down here thinks in centuries',           // Day 9
  'Pressure creates diamonds',                      // Day 10
  'Not predictions. Perspectives',                 // Day 11
  'The bottom is near',                             // Day 12
  'From tourist to native. From watcher to seer',   // Day 13
  'Abyss Pioneer unlocked',                         // Day 14
];

/**
 * POST /api/achievement/sign
 *
 * Verifies a user's cast and returns a signature for on-chain claiming
 *
 * Body: { fid: number, castHash: string, walletAddress: string, dayNumber: number }
 */
export async function POST(request: NextRequest) {
  try {
    // Validate signer key exists
    if (!ACHIEVEMENT_SIGNER_KEY) {
      console.error('[Achievement Sign] ACHIEVEMENT_SIGNER_PRIVATE_KEY not configured');
      return NextResponse.json(
        { error: 'Signing service not configured' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { fid, castHash, walletAddress, dayNumber } = body;

    // Validate required fields
    if (!fid || !castHash || !walletAddress || !dayNumber) {
      return NextResponse.json(
        { error: 'Missing required fields: fid, castHash, walletAddress, dayNumber' },
        { status: 400 }
      );
    }

    // Validate day number
    if (dayNumber < 1 || dayNumber > 14) {
      return NextResponse.json(
        { error: 'Day number must be between 1 and 14' },
        { status: 400 }
      );
    }

    // Validate wallet address format
    if (!isAddress(walletAddress)) {
      return NextResponse.json(
        { error: 'Invalid wallet address' },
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

    // Check if this day was already claimed by this FID
    const { data: existingShare, error: checkError } = await supabase
      .from('user_quest_shares')
      .select('id')
      .eq('fid', fid)
      .eq('day_number', dayNumber)
      .maybeSingle();

    if (checkError) {
      console.error('[Achievement Sign] Database check error:', checkError);
      return NextResponse.json(
        { error: 'Failed to check share status' },
        { status: 500 }
      );
    }

    if (existingShare) {
      return NextResponse.json(
        { error: 'This day has already been completed', alreadyClaimed: true },
        { status: 409 }
      );
    }

    // Verify the cast exists and contains required text by fetching from Neynar via backend
    let castVerified = false;
    let castText = '';

    try {
      const backendUrl = `${BACKEND_URL}/api/farcaster/cast/${castHash}`;
      const castResponse = await fetch(backendUrl, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(10000),
      });

      if (castResponse.ok) {
        const castData = await castResponse.json();
        castText = castData.cast?.text || '';

        // Verify the cast is from the claimed FID
        if (castData.cast?.author?.fid !== fid) {
          return NextResponse.json(
            { error: 'Cast does not belong to the claimed FID' },
            { status: 403 }
          );
        }

        // Check if cast contains @fathom mention and valid identifier
        const hasValidContent = castText.toLowerCase().includes('@fathom') &&
          VALID_CAST_IDENTIFIERS.some(id => castText.toLowerCase().includes(id.toLowerCase()));

        if (hasValidContent) {
          castVerified = true;
        }
      }
    } catch (fetchError) {
      console.error('[Achievement Sign] Failed to verify cast:', fetchError);
      return NextResponse.json(
        { error: 'Failed to verify cast with Farcaster' },
        { status: 502 }
      );
    }

    if (!castVerified) {
      return NextResponse.json(
        { error: 'Cast does not contain valid quest content. Make sure to share the exact daily cast text.' },
        { status: 400 }
      );
    }

    // Store the share in Supabase
    const { error: insertError } = await supabase
      .from('user_quest_shares')
      .insert({
        fid,
        wallet_address: walletAddress,
        day_number: dayNumber,
        cast_hash: castHash,
        cast_text: castText,
        is_valid: true,
      });

    if (insertError) {
      console.error('[Achievement Sign] Failed to store share:', insertError);
      // If unique constraint violation, they already claimed
      if (insertError.code === '23505') {
        return NextResponse.json(
          { error: 'This day has already been completed', alreadyClaimed: true },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: 'Failed to record share' },
        { status: 500 }
      );
    }

    // Get current nonce from contract (must match contract's nonce counter)
    let nonce: bigint;
    try {
        const contractNonce = await publicClient.readContract({
            address: ACHIEVEMENT_NFT_ADDRESS as `0x${string}`,
            abi: getNonceAbi,
            functionName: 'getNonce',
            args: [walletAddress as `0x${string}`],
        });
        nonce = contractNonce;
    } catch (error: any) {
        console.error('[Achievement Sign] Failed to fetch nonce from contract:', error);
        return NextResponse.json(
            { error: 'Failed to fetch nonce from contract' },
            { status: 502 }
        );
    }

    // Generate signature for on-chain verification
    // Message: keccak256(address, dayNumber, nonce)
    const account = privateKeyToAccount(ACHIEVEMENT_SIGNER_KEY as Hex);
    const messageHash = keccak256(
      encodePacked(
        ['address', 'uint8', 'uint256'],
        [walletAddress as `0x${string}`, dayNumber, BigInt(nonce)]
      )
    );
    const signature = await account.signMessage({ message: { raw: toBytes(messageHash) } });

    return NextResponse.json({
      success: true,
      signature,
      dayNumber,
      nonce: nonce.toString(),
      message: `Day ${dayNumber} verified! Signature ready for on-chain claim.`,
    });

  } catch (error: any) {
    console.error('[Achievement Sign] Unexpected error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/achievement/sign?fid={fid}
 *
 * Gets the current quest progress for a user
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const fid = searchParams.get('fid');

  if (!fid) {
    return NextResponse.json(
      { error: 'Missing fid parameter' },
      { status: 400 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      totalShares: 0,
      currentStreak: 0,
      daysCompleted: [],
    });
  }

  try {
    const supabase = getSupabaseClient();

    // Get all shares for this user
    const { data: shares, error } = await supabase
      .from('user_quest_shares')
      .select('day_number, verified_at, is_valid')
      .eq('fid', Number(fid))
      .eq('is_valid', true)
      .order('day_number', { ascending: true });

    if (error) {
      console.error('[Achievement Sign] Failed to fetch progress:', error);
      return NextResponse.json(
        { error: 'Failed to fetch progress' },
        { status: 500 }
      );
    }

    const daysCompleted = shares?.map(s => s.day_number) || [];
    const totalShares = daysCompleted.length;

    // Calculate streak (consecutive days from most recent)
    let currentStreak = 0;
    if (shares && shares.length > 0) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const sortedByDate = [...shares].sort((a, b) =>
        new Date(b.verified_at).getTime() - new Date(a.verified_at).getTime()
      );

      let lastDate = new Date(sortedByDate[0].verified_at);
      lastDate.setHours(0, 0, 0, 0);

      // If last share was today or yesterday, count streak
      const daysDiff = Math.floor((today.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
      if (daysDiff <= 1) {
        currentStreak = 1;
        for (let i = 1; i < sortedByDate.length; i++) {
          const thisDate = new Date(sortedByDate[i].verified_at);
          thisDate.setHours(0, 0, 0, 0);
          const prevDate = new Date(sortedByDate[i - 1].verified_at);
          prevDate.setHours(0, 0, 0, 0);

          const diff = Math.floor((prevDate.getTime() - thisDate.getTime()) / (1000 * 60 * 60 * 24));
          if (diff === 1) {
            currentStreak++;
          } else {
            break;
          }
        }
      }
    }

    return NextResponse.json({
      totalShares,
      currentStreak,
      daysCompleted,
      canClaimPioneer: totalShares >= 14 || currentStreak >= 7,
    });

  } catch (error: any) {
    console.error('[Achievement Sign] Unexpected error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
