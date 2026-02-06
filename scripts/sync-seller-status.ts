/**
 * One-time sync script to populate seller status for all existing faucet claims
 *
 * Usage:
 *   npm run sync-seller-status
 *   or
 *   npx tsx scripts/sync-seller-status.ts
 *
 * This script:
 * 1. Fetches all faucet claims from Supabase
 * 2. Checks current FATHOM balance for each wallet
 * 3. Determines if they're a seller (balance < 10% of claim amount)
 * 4. Updates the database with cached seller status
 */

import { createClient } from '@supabase/supabase-js';
import { createPublicClient, http, formatUnits } from 'viem';
import { base } from 'viem/chains';
import { readFileSync } from 'fs';
import { join } from 'path';

// Load .env.local file manually
function loadEnv() {
  try {
    const envPath = join(__dirname, '../.env.local');
    const envContent = readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      const match = line.match(/^([^=:#]+)=(.*)$/);
      if (match) {
        const key = match[1].trim();
        const value = match[2].trim().replace(/^["']|["']$/g, '');
        if (!process.env[key]) {
          process.env[key] = value;
        }
      }
    });
  } catch (error) {
    // .env.local might not exist, try .env
    try {
      const envPath = join(__dirname, '../.env');
      const envContent = readFileSync(envPath, 'utf-8');
      envContent.split('\n').forEach(line => {
        const match = line.match(/^([^=:#]+)=(.*)$/);
        if (match) {
          const key = match[1].trim();
          const value = match[2].trim().replace(/^["']|["']$/g, '');
          if (!process.env[key]) {
            process.env[key] = value;
          }
        }
      });
    } catch (e) {
      // Ignore if .env doesn't exist either
    }
  }
}

// Load environment variables
loadEnv();

const FATHOM_TOKEN_ADDRESS = '0x945320509683cfc75190684a8d258e8711353b07';
const FAUCET_CLAIM_AMOUNT = 100_000; // 100K FATHOM tokens per claim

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

// Configuration
const BATCH_SIZE = 5; // Smaller batches to avoid rate limits
const DELAY_BETWEEN_REQUESTS_MS = 500; // 500ms delay between each balance check
const DELAY_BETWEEN_BATCHES_MS = 5000; // 5 second delay between batches
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 10000; // 10 seconds on rate limit error

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function syncSellerStatus() {
  console.log('🔄 Starting seller status sync...\n');

  // Check environment variables (try both loaded and system env, and alternative names)
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ||
                      (process.env as any).NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
                      process.env.SUPABASE_PUBLISHABLE_KEY ||
                      (process.env as any).NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
                      (process.env as any).SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing Supabase credentials!');
    console.error('   Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  // Use Alchemy RPC if available, otherwise fall back to public Base RPC
  const alchemyRpcUrl = process.env.ALCHEMY_RPC_URL || (process.env as any).ALCHEMY_RPC_URL;
  const rpcUrl = alchemyRpcUrl || 'https://mainnet.base.org';

  console.log(`🔗 Using RPC: ${alchemyRpcUrl ? 'Alchemy' : 'Public Base'}\n`);

  const publicClient = createPublicClient({
    chain: base,
    transport: http(rpcUrl),
  });

  // Fetch all claims
  console.log('📥 Fetching all faucet claims...');
  const { data: allClaims, error: fetchError } = await supabase
    .from('faucet_claims')
    .select('id, wallet_address, claim_amount')
    .order('claimed_at', { ascending: false });

  if (fetchError) {
    console.error('❌ Error fetching claims:', fetchError);
    process.exit(1);
  }

  if (!allClaims || allClaims.length === 0) {
    console.log('✅ No claims found. Nothing to sync.');
    process.exit(0);
  }

  console.log(`📊 Found ${allClaims.length} claims to process\n`);

  let checked = 0;
  let sellersFound = 0;
  let errors = 0;

  // Process in batches
  for (let i = 0; i < allClaims.length; i += BATCH_SIZE) {
    const batch = allClaims.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(allClaims.length / BATCH_SIZE);

    console.log(`📦 Processing batch ${batchNum}/${totalBatches} (${batch.length} claims)...`);

    // Process sequentially within batch to avoid rate limits
    for (const claim of batch) {
      let retries = 0;
      let success = false;

      while (retries < MAX_RETRIES && !success) {
        try {
          // Check balance on-chain with retry logic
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
            console.error(`  ❌ Error updating claim ${claim.id}:`, updateError.message);
            errors++;
          } else {
            checked++;
            if (isSeller) {
              sellersFound++;
              console.log(`  🚨 Seller found: ${claim.wallet_address} (sold ${soldAmount.toFixed(0)} FATHOM)`);
            }
          }

          success = true;
        } catch (error: any) {
          retries++;

          // Check if it's a rate limit error
          const isRateLimit = error.message?.includes('rate limit') ||
                             error.message?.includes('429') ||
                             error.code === -32016;

          if (isRateLimit && retries < MAX_RETRIES) {
            console.warn(`  ⚠️ Rate limit hit for ${claim.wallet_address}, retrying in ${RETRY_DELAY_MS / 1000}s... (${retries}/${MAX_RETRIES})`);
            await sleep(RETRY_DELAY_MS);
          } else {
            console.error(`  ❌ Error checking balance for ${claim.wallet_address}:`, error.message);
            errors++;
            success = true; // Give up on this claim
          }
        }
      }

      // Delay between requests to avoid rate limits
      if (claim !== batch[batch.length - 1]) {
        await sleep(DELAY_BETWEEN_REQUESTS_MS);
      }
    }

    // Progress update
    const progress = ((i + batch.length) / allClaims.length * 100).toFixed(1);
    console.log(`  ✅ Batch complete. Progress: ${progress}% (${checked} checked, ${sellersFound} sellers, ${errors} errors)\n`);

    // Delay between batches to avoid rate limits
    if (i + BATCH_SIZE < allClaims.length) {
      await sleep(DELAY_BETWEEN_BATCHES_MS);
    }
  }

  console.log('\n✨ Sync complete!');
  console.log(`   Total claims: ${allClaims.length}`);
  console.log(`   Successfully checked: ${checked}`);
  console.log(`   Sellers found: ${sellersFound}`);
  console.log(`   Errors: ${errors}`);
}

// Run the sync
syncSellerStatus()
  .then(() => {
    console.log('\n✅ Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
