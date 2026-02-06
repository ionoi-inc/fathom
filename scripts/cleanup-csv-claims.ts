/**
 * Cleanup script to delete CSV-imported claims that don't have FID/username
 * These are the 116 claims imported from the CSV that can't be reverse-looked up
 *
 * Usage:
 *   npx tsx scripts/cleanup-csv-claims.ts
 *
 * WARNING: This will DELETE claims without FID/username. Make sure you want this!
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

async function cleanupCsvClaims() {
  console.log('🧹 Starting cleanup of CSV-imported claims without FID/username...\n');

  // Check environment variables
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ||
                      (process.env as any).NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
                      process.env.SUPABASE_PUBLISHABLE_KEY ||
                      (process.env as any).NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
                      (process.env as any).SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    console.error('❌ Missing Supabase credentials!');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  // First, show what we're about to delete
  console.log('📥 Fetching claims without FID/username...');
  const { data: claimsToDelete, error: fetchError } = await supabase
    .from('faucet_claims')
    .select('id, wallet_address, tx_hash, claimed_at, fid, username')
    .or('fid.is.null,username.is.null')
    .order('claimed_at', { ascending: false });

  if (fetchError) {
    console.error('❌ Error fetching claims:', fetchError);
    process.exit(1);
  }

  if (!claimsToDelete || claimsToDelete.length === 0) {
    console.log('✅ No claims found without FID/username. Nothing to clean up.');
    process.exit(0);
  }

  // Filter to only those that truly have no FID/username
  const toDelete = claimsToDelete.filter(c => !c.fid && !c.username);

  console.log(`📊 Found ${toDelete.length} claims without FID/username that will be deleted\n`);
  console.log('Sample of claims to delete:');
  toDelete.slice(0, 5).forEach(c => {
    console.log(`  - ${c.wallet_address?.slice(0, 10)}... (tx: ${c.tx_hash?.slice(0, 10)}...)`);
  });
  if (toDelete.length > 5) {
    console.log(`  ... and ${toDelete.length - 5} more\n`);
  }

  // Confirm deletion
  console.log('\n⚠️  WARNING: This will DELETE these claims from Supabase!');
  console.log('   They will still exist on-chain, but won\'t be tracked in the database.');
  console.log('   Press Ctrl+C to cancel, or wait 5 seconds to proceed...\n');

  await new Promise(resolve => setTimeout(resolve, 5000));

  // Delete in batches
  const BATCH_SIZE = 20;
  let deleted = 0;
  let errors = 0;

  for (let i = 0; i < toDelete.length; i += BATCH_SIZE) {
    const batch = toDelete.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(toDelete.length / BATCH_SIZE);

    console.log(`🗑️  Deleting batch ${batchNum}/${totalBatches} (${batch.length} claims)...`);

    const idsToDelete = batch.map(c => c.id);
    const { error: deleteError } = await supabase
      .from('faucet_claims')
      .delete()
      .in('id', idsToDelete);

    if (deleteError) {
      console.error(`  ❌ Error deleting batch:`, deleteError.message);
      errors++;
    } else {
      deleted += batch.length;
      console.log(`  ✅ Deleted ${batch.length} claims`);
    }
  }

  console.log('\n✨ Cleanup complete!');
  console.log(`   Total deleted: ${deleted}`);
  console.log(`   Errors: ${errors}`);
  console.log('\n💡 Note: These claims still exist on-chain, they\'re just not tracked in Supabase anymore.');
}

// Run the cleanup
cleanupCsvClaims()
  .then(() => {
    console.log('\n✅ Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
