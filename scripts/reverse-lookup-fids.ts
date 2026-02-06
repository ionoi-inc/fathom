/**
 * Reverse lookup FIDs/usernames for existing faucet claims using wallet addresses
 * Uses Neynar API to find Farcaster users by wallet address
 *
 * Usage:
 *   npx tsx scripts/reverse-lookup-fids.ts
 */

import { createClient } from '@supabase/supabase-js';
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
      // Ignore
    }
  }
}

loadEnv();

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Lookup Farcaster user by wallet address using Neynar API
 * Uses the correct endpoint: /v2/farcaster/user/bulk-by-address/
 * Docs: https://docs.neynar.com/reference/fetch-bulk-users-by-eth-or-sol-address
 */
async function lookupWalletOnNeynar(walletAddress: string, neynarApiKey: string): Promise<{ fid?: number; username?: string } | null> {
  try {
    // Use the correct Neynar API endpoint
    // GET /v2/farcaster/user/bulk-by-address/?addresses=0x...
    const response = await fetch(
      `https://api.neynar.com/v2/farcaster/user/bulk-by-address/?addresses=${encodeURIComponent(walletAddress)}`,
      {
        headers: {
          'x-api-key': neynarApiKey, // Note: x-api-key, not api_key
          'accept': 'application/json',
        },
      }
    );

    if (!response.ok) {
      if (response.status === 404) {
        // User not found - that's OK
        return null;
      }
      const errorText = await response.text().catch(() => '');
      console.warn(`  ⚠️ Neynar API error for ${walletAddress}: ${response.status} - ${errorText}`);
      return null;
    }

    const data = await response.json();

    // Response is an object with address as key, array of users as value
    // Format: { "0x...": [{ fid, username, ... }] }
    const addressKey = walletAddress.toLowerCase();
    const users = data[addressKey] || data[walletAddress] || [];

    if (Array.isArray(users) && users.length > 0) {
      // Take the first user (most relevant)
      const user = users[0];
      if (user?.fid) {
        return {
          fid: user.fid,
          username: user.username || undefined,
        };
      }
    }

    // If no user found in response, that's OK - wallet might not have Farcaster account
  } catch (error: any) {
    console.warn(`  ⚠️ Error looking up ${walletAddress}:`, error.message);
  }
  return null;
}

async function reverseLookupFIDs() {
  console.log('🔄 Starting reverse lookup of FIDs from wallet addresses...\n');

  // Check environment variables
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ||
                      (process.env as any).NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
                      process.env.SUPABASE_PUBLISHABLE_KEY ||
                      (process.env as any).NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
                      (process.env as any).SUPABASE_PUBLISHABLE_KEY;
  const neynarApiKey = process.env.NEYNAR_API_KEY || (process.env as any).NEYNAR_API_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing Supabase credentials!');
    process.exit(1);
  }

  if (!neynarApiKey) {
    console.error('❌ Missing NEYNAR_API_KEY!');
    console.error('   Set NEYNAR_API_KEY in .env.local');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  // Fetch all claims without FID/username
  console.log('📥 Fetching claims without FID/username...');
  const { data: claimsWithoutFid, error: fetchError } = await supabase
    .from('faucet_claims')
    .select('id, wallet_address, fid, username')
    .or('fid.is.null,username.is.null')
    .order('claimed_at', { ascending: false });

  if (fetchError) {
    console.error('❌ Error fetching claims:', fetchError);
    process.exit(1);
  }

  if (!claimsWithoutFid || claimsWithoutFid.length === 0) {
    console.log('✅ No claims found without FID/username. Nothing to do.');
    process.exit(0);
  }

  // Filter to only those that truly have no FID/username
  const needsLookup = claimsWithoutFid.filter(c => !c.fid && !c.username);
  console.log(`📊 Found ${needsLookup.length} claims that need FID/username lookup\n`);

  if (needsLookup.length === 0) {
    console.log('✅ All claims already have FID/username.');
    process.exit(0);
  }

  let updated = 0;
  let notFound = 0;
  let errors = 0;

  // Process in bulk batches (Neynar supports up to 350 addresses per request)
  const BULK_BATCH_SIZE = 100; // Process 100 addresses at a time to be safe
  const DELAY_BETWEEN_BATCHES_MS = 1000; // 1 second between batches

  for (let i = 0; i < needsLookup.length; i += BULK_BATCH_SIZE) {
    const batch = needsLookup.slice(i, i + BULK_BATCH_SIZE);
    const batchNum = Math.floor(i / BULK_BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(needsLookup.length / BULK_BATCH_SIZE);

    console.log(`📦 Processing bulk batch ${batchNum}/${totalBatches} (${batch.length} addresses)...`);

    // Extract wallet addresses for bulk lookup
    const addresses = batch
      .map(c => c.wallet_address?.toLowerCase())
      .filter((addr): addr is string => !!addr);

    if (addresses.length === 0) {
      console.warn(`  ⚠️ No valid addresses in batch, skipping`);
      continue;
    }

    try {
      // Bulk lookup all addresses in this batch at once
      const response = await fetch(
        `https://api.neynar.com/v2/farcaster/user/bulk-by-address/?addresses=${addresses.join(',')}`,
        {
          headers: {
            'x-api-key': neynarApiKey,
            'accept': 'application/json',
          },
        }
      );

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        console.error(`  ❌ Bulk lookup failed: ${response.status} - ${errorText}`);
        errors += batch.length;
        continue;
      }

      const data = await response.json();

      // Process results for each address
      for (const claim of batch) {
        try {
          const walletAddress = claim.wallet_address?.toLowerCase();
          if (!walletAddress) {
            continue;
          }

          // Get users for this address from bulk response
          const users = data[walletAddress] || [];
          const user = Array.isArray(users) && users.length > 0 ? users[0] : null;

          if (user?.fid) {
            // Update Supabase
            const updateData: { fid?: number | null; username?: string | null } = {};
            if (user.fid) updateData.fid = user.fid;
            if (user.username) updateData.username = user.username;

            const { error: updateError } = await supabase
              .from('faucet_claims')
              .update(updateData)
              .eq('id', claim.id);

            if (updateError) {
              console.error(`  ❌ Error updating claim ${claim.id}:`, updateError.message);
              errors++;
            } else {
              updated++;
              console.log(`  ✅ Updated: ${walletAddress.slice(0, 10)}... → ${user.username || `FID ${user.fid}`}`);
            }
          } else {
            notFound++;
            console.log(`  ⚪ Not found: ${walletAddress.slice(0, 10)}... (no Farcaster account)`);
          }
        } catch (error: any) {
          console.error(`  ❌ Error processing claim ${claim.id}:`, error.message);
          errors++;
        }
      }

      const progress = ((i + batch.length) / needsLookup.length * 100).toFixed(1);
      console.log(`  Progress: ${progress}% (${updated} updated, ${notFound} not found, ${errors} errors)\n`);

      // Delay between batches
      if (i + BULK_BATCH_SIZE < needsLookup.length) {
        await sleep(DELAY_BETWEEN_BATCHES_MS);
      }
    } catch (error: any) {
      console.error(`  ❌ Error in bulk lookup:`, error.message);
      errors += batch.length;
    }
  }

  console.log('\n✨ Reverse lookup complete!');
  console.log(`   Total claims processed: ${needsLookup.length}`);
  console.log(`   Updated with FID/username: ${updated}`);
  console.log(`   Not found (no Farcaster account): ${notFound}`);
  console.log(`   Errors: ${errors}`);
}

// Run the reverse lookup
reverseLookupFIDs()
  .then(() => {
    console.log('\n✅ Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
