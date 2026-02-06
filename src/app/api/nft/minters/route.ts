import { NextResponse } from 'next/server';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

export async function GET() {
  try {
    if (!isSupabaseConfigured()) {
      console.warn('[NFT Minters API] Supabase not configured - returning empty list');
      return NextResponse.json({
        minters: [],
        total: 0,
      });
    }

    const supabase = getSupabaseClient();

    // Fetch all NFT mints from nft_mints table
    // Table schema: backend/supabase/migrations/008_add_nft_mints_table.sql
    const { data: allMints, error: fetchError } = await supabase
      .from('nft_mints')
      .select('minter_address, minter_fid, minter_username, quantity, timestamp, tx_hash, fathom_amount, usd_value')
      .order('timestamp', { ascending: false })
      .limit(500);

    if (fetchError) {
      console.error('[NFT Minters API] Supabase query error:', {
        message: fetchError.message,
        details: fetchError.details,
        hint: fetchError.hint,
        code: fetchError.code,
      });
      return NextResponse.json(
        {
          error: 'Failed to fetch minters',
          details: fetchError.message,
          code: fetchError.code,
        },
        { status: 500 }
      );
    }

    if (!allMints || allMints.length === 0) {
      console.warn('[NFT Minters API] No mints data returned from Supabase');
      return NextResponse.json({
        minters: [],
        total: 0,
      });
    }

    // Aggregate by minter (combine multiple mints from same address)
    const minterMap = new Map<string, {
      username: string;
      fid: number | null;
      walletAddress: string;
      quantity: number;
      mintedAt: string;
      txHash: string;
      totalFathom: number;
      totalUsd: number;
    }>();

    allMints.forEach((mint) => {
      const key = mint.minter_address?.toLowerCase() || mint.minter_fid?.toString() || 'unknown';
      const existing = minterMap.get(key);

      if (existing) {
        // Aggregate quantities
        existing.quantity += Number(mint.quantity) || 1;
        existing.totalFathom += Number(mint.fathom_amount) || 0;
        existing.totalUsd += Number(mint.usd_value) || 0;
        // Keep earliest mint date
        if (mint.timestamp && new Date(mint.timestamp) < new Date(existing.mintedAt)) {
          existing.mintedAt = mint.timestamp;
          existing.txHash = mint.tx_hash || '';
        }
      } else {
        minterMap.set(key, {
          username: mint.minter_username || '',
          fid: mint.minter_fid,
          walletAddress: mint.minter_address || '',
          quantity: Number(mint.quantity) || 1,
          mintedAt: mint.timestamp || new Date().toISOString(),
          txHash: mint.tx_hash || '',
          totalFathom: Number(mint.fathom_amount) || 0,
          totalUsd: Number(mint.usd_value) || 0,
        });
      }
    });

    const mintersArray = Array.from(minterMap.values())
      .sort((a, b) => new Date(b.mintedAt).getTime() - new Date(a.mintedAt).getTime());

    const totalQuantity = mintersArray.reduce((sum, m) => sum + m.quantity, 0);

    return NextResponse.json({
      minters: mintersArray,
      total: mintersArray.length,
      totalMinted: totalQuantity,
    });
  } catch (error: any) {
    console.error('[NFT Minters API] Error:', error);
    return NextResponse.json(
      {
        error: error.message || 'Failed to fetch minters',
      },
      { status: 500 }
    );
  }
}
