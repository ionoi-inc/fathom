/**
 * Import faucet claims from CSV export
 *
 * This script:
 * 1. Reads the CSV file with transaction data
 * 2. Filters for "Claim" method transactions
 * 3. Imports them into Supabase
 * 4. Optionally tries to find FID/username via Neynar API
 *
 * Usage:
 *   npx tsx scripts/import-faucet-claims-from-csv.ts <path-to-csv>
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { join } from 'path';
import { parse } from 'csv-parse/sync';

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

const FAUCET_CLAIM_AMOUNT = 100_000; // 100K FATHOM tokens per claim

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function lookupWalletOnNeynar(walletAddress: string, neynarApiKey: string): Promise<{ fid?: number; username?: string } | null> {
  try {
    const response = await fetch(
      `https://api.neynar.com/v2/farcaster/user/search?q=${encodeURIComponent(walletAddress)}&viewer_fid=3`,
      {
        headers: {
          'api_key': neynarApiKey,
          'accept': 'application/json',
        },
      }
    );

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    if (data.result?.users && data.result.users.length > 0) {
      const user = data.result.users[0];
      return {
        fid: user.fid,
        username: user.username,
      };
    }
  } catch (error) {
    // Silent fail
  }
  return null;
}

async function importFromCSV(csvPath: string) {
  console.log('🔄 Starting CSV import...\n');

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

  const supabase = createClient(supabaseUrl, supabaseKey);

  // Read CSV file
  console.log(`📥 Reading CSV file: ${csvPath}...`);
  const csvContent = readFileSync(csvPath, 'utf-8');

  // Parse CSV
  const records = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
  });

  console.log(`📊 Found ${records.length} transactions in CSV\n`);

  // Filter for Claim transactions
  const claimTransactions = records.filter((row: any) =>
    row.Method === 'Claim' &&
    row.To?.toLowerCase() === '0x0e7bb36b5e846344451c74662480a5083625ea18'
  );

  console.log(`✅ Found ${claimTransactions.length} Claim transactions\n`);

  if (claimTransactions.length === 0) {
    console.log('No claim transactions found in CSV');
    process.exit(0);
  }

  // Get existing tx_hashes from Supabase
  console.log('📥 Checking existing claims in Supabase...');
  const { data: existingClaims } = await supabase
    .from('faucet_claims')
    .select('tx_hash');

  const existingTxHashes = new Set(existingClaims?.map(c => c.tx_hash.toLowerCase()) || []);
  console.log(`   Found ${existingTxHashes.size} existing claims in database\n`);

  let inserted = 0;
  let skipped = 0;
  let errors = 0;
  let withFid = 0;

  // Process in batches
  const BATCH_SIZE = 10;
  for (let i = 0; i < claimTransactions.length; i += BATCH_SIZE) {
    const batch = claimTransactions.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(claimTransactions.length / BATCH_SIZE);

    console.log(`📦 Processing batch ${batchNum}/${totalBatches} (${batch.length} claims)...`);

    for (const tx of batch) {
      try {
        const txHash = tx['Transaction Hash']?.toLowerCase();
        if (!txHash) {
          skipped++;
          continue;
        }

        // Skip if already in database
        if (existingTxHashes.has(txHash)) {
          skipped++;
          continue;
        }

        const fromAddress = tx.From?.toLowerCase();
        if (!fromAddress) {
          skipped++;
          continue;
        }

        // Parse date
        const dateTime = tx['DateTime (UTC)'];
        const unixTimestamp = parseInt(tx.UnixTimestamp) || Date.now() / 1000;
        const claimedAt = new Date(unixTimestamp * 1000).toISOString();

        // Try to find FID/username via Neynar
        let fid: number | null = null;
        let username: string | null = null;

        if (neynarApiKey) {
          const userInfo = await lookupWalletOnNeynar(fromAddress, neynarApiKey);
          if (userInfo) {
            fid = userInfo.fid || null;
            username = userInfo.username || null;
            if (fid || username) withFid++;
          }
          await sleep(100); // Rate limit
        }

        // Insert into Supabase
        const insertData = {
          wallet_address: fromAddress,
          fid,
          username,
          claim_amount: FAUCET_CLAIM_AMOUNT,
          eth_amount: 0, // Will be updated by sync script if needed
          tx_hash: txHash,
          claimed_at: claimedAt,
        };

        const { error: insertError } = await supabase
          .from('faucet_claims')
          .insert(insertData);

        if (insertError) {
          if (insertError.code === '23505') {
            // Duplicate
            skipped++;
            existingTxHashes.add(txHash);
          } else {
            console.error(`  ❌ Error inserting ${txHash}:`, insertError.message);
            errors++;
          }
        } else {
          inserted++;
          existingTxHashes.add(txHash);
          if (fid || username) {
            console.log(`  ✅ Inserted: ${fromAddress.slice(0, 10)}... (${username || `FID ${fid}`})`);
          } else {
            console.log(`  ✅ Inserted: ${fromAddress.slice(0, 10)}... (no FID)`);
          }
        }
      } catch (error: any) {
        console.error(`  ❌ Error processing transaction:`, error.message);
        errors++;
      }
    }

    const progress = ((i + batch.length) / claimTransactions.length * 100).toFixed(1);
    console.log(`  Progress: ${progress}% (${inserted} inserted, ${skipped} skipped, ${errors} errors, ${withFid} with FID)\n`);

    // Delay between batches
    if (i + BATCH_SIZE < claimTransactions.length) {
      await sleep(500);
    }
  }

  console.log('\n✨ Import complete!');
  console.log(`   Total claim transactions: ${claimTransactions.length}`);
  console.log(`   Inserted: ${inserted}`);
  console.log(`   Skipped (already in DB): ${skipped}`);
  console.log(`   Errors: ${errors}`);
  console.log(`   With FID/username: ${withFid}`);
  console.log('\n💡 Next step: Run sync-seller-status.ts to populate seller status');
}

// Get CSV path from command line or use default
const csvPath = process.argv[2] || join(__dirname, '../../Downloads/export-0x0e7bb36b5e846344451c74662480a5083625ea18.csv');

importFromCSV(csvPath)
  .then(() => {
    console.log('\n✅ Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
