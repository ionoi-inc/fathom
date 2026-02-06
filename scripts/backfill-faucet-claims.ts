/**
 * Backfill script to import all existing faucet claims from blockchain to Supabase
 *
 * This script:
 * 1. Reads all Claim events from the faucet contract
 * 2. For each claim, checks if it's already in Supabase (by tx_hash)
 * 3. Inserts missing claims into Supabase
 * 4. Attempts to find FID/username for wallets using Neynar API
 *
 * Usage:
 *   npx tsx scripts/backfill-faucet-claims.ts
 */

import { createClient } from '@supabase/supabase-js';
import { createPublicClient, http, formatUnits, getAddress } from 'viem';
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

loadEnv();

const FAUCET_CONTRACT_ADDRESS = '0x0E7Bb36b5E846344451c74662480A5083625Ea18';
const FATHOM_TOKEN_ADDRESS = '0x945320509683cfc75190684a8d258e8711353b07';
const FAUCET_CLAIM_AMOUNT = 100_000;

// Faucet Contract ABI - Claim event
const faucetAbi = [
  {
    type: 'event',
    name: 'Claim',
    inputs: [
      { name: 'claimer', type: 'address', indexed: true },
      { name: 'amount', type: 'uint256', indexed: false },
    ],
  },
] as const;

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
    console.error(`  ⚠️ Error looking up ${walletAddress} on Neynar:`, error);
  }
  return null;
}

async function backfillClaims() {
  console.log('🔄 Starting faucet claims backfill...\n');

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
    console.error('   Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  // Use multiple RPC endpoints for reliability
  const rpcUrls = [
    'https://base-mainnet.g.alchemy.com/v2/demo', // Alchemy demo (may have rate limits)
    'https://base.llamarpc.com',
    'https://mainnet.base.org',
  ];

  let publicClient = createPublicClient({
    chain: base,
    transport: http(rpcUrls[0]),
  });

  // Try to use a better RPC if available
  const alchemyKey = process.env.ALCHEMY_API_KEY || process.env.NEXT_PUBLIC_ALCHEMY_API_KEY;
  if (alchemyKey) {
    publicClient = createPublicClient({
      chain: base,
      transport: http(`https://base-mainnet.g.alchemy.com/v2/${alchemyKey}`),
    });
  }

  console.log('📥 Fetching Claim events from blockchain...');

  // Get current block number
  const currentBlock = await publicClient.getBlockNumber();
  console.log(`   Current block: ${currentBlock}`);

  // Contract was likely deployed around block 20,000,000 (Base mainnet)
  // But let's start from a reasonable point - fetch in chunks of 10,000 blocks
  const CHUNK_SIZE = 10000n;
  const startBlock = 20000000n; // Approximate deployment block
  const endBlock = currentBlock;

  console.log(`   Fetching logs from block ${startBlock} to ${endBlock} in chunks of ${CHUNK_SIZE}...\n`);

  try {
    const allLogs: any[] = [];

    // Fetch in chunks to avoid RPC limits
    for (let fromBlock = startBlock; fromBlock < endBlock; fromBlock += CHUNK_SIZE) {
      const toBlock = fromBlock + CHUNK_SIZE > endBlock ? endBlock : fromBlock + CHUNK_SIZE;

      try {
        console.log(`   Fetching blocks ${fromBlock} to ${toBlock}...`);
        const logs = await publicClient.getLogs({
          address: FAUCET_CONTRACT_ADDRESS as `0x${string}`,
          event: faucetAbi[0],
          fromBlock,
          toBlock,
        });

        allLogs.push(...logs);
        console.log(`   Found ${logs.length} claims in this chunk (total: ${allLogs.length})`);

        // Small delay to avoid rate limits
        await sleep(200);
      } catch (error: any) {
        console.error(`   ⚠️ Error fetching chunk ${fromBlock}-${toBlock}:`, error.message);
        // Continue with next chunk
      }
    }

    const logs = allLogs;

    console.log(`📊 Found ${logs.length} Claim events\n`);

    if (logs.length === 0) {
      console.log('✅ No claims found. Nothing to backfill.');
      process.exit(0);
    }

    // Get existing tx_hashes from Supabase to avoid duplicates
    console.log('📥 Checking existing claims in Supabase...');
    const { data: existingClaims } = await supabase
      .from('faucet_claims')
      .select('tx_hash');

    const existingTxHashes = new Set(existingClaims?.map(c => c.tx_hash.toLowerCase()) || []);
    console.log(`   Found ${existingTxHashes.size} existing claims in database\n`);

    let inserted = 0;
    let skipped = 0;
    let errors = 0;

    // Process in batches
    const BATCH_SIZE = 10;
    for (let i = 0; i < logs.length; i += BATCH_SIZE) {
      const batch = logs.slice(i, i + BATCH_SIZE);
      const batchNum = Math.floor(i / BATCH_SIZE) + 1;
      const totalBatches = Math.ceil(logs.length / BATCH_SIZE);

      console.log(`📦 Processing batch ${batchNum}/${totalBatches} (${batch.length} events)...`);

      for (const log of batch) {
        try {
          const txHash = log.transactionHash.toLowerCase();

          // Skip if already in database
          if (existingTxHashes.has(txHash)) {
            skipped++;
            continue;
          }

          // Get transaction details
          const tx = await publicClient.getTransaction({ hash: log.transactionHash });
          const claimer = getAddress(log.args.claimer as string);
          const amount = log.args.amount as bigint;
          const claimAmount = Number(formatUnits(amount, 18));

          // Try to find FID/username via Neynar
          let fid: number | null = null;
          let username: string | null = null;

          if (neynarApiKey) {
            const userInfo = await lookupWalletOnNeynar(claimer, neynarApiKey);
            if (userInfo) {
              fid = userInfo.fid || null;
              username = userInfo.username || null;
            }
            // Small delay to avoid rate limits
            await sleep(100);
          }

          // Insert into Supabase
          const insertData = {
            wallet_address: claimer.toLowerCase(),
            fid,
            username,
            claim_amount: claimAmount,
            eth_amount: 0, // Will be updated by sync script if needed
            tx_hash: txHash,
            claimed_at: new Date(Number(tx.blockNumber) * 1000).toISOString(), // Approximate from block number
          };

          const { error: insertError } = await supabase
            .from('faucet_claims')
            .insert(insertData);

          if (insertError) {
            // Check if it's a duplicate (unique constraint on tx_hash)
            if (insertError.code === '23505') {
              skipped++;
              existingTxHashes.add(txHash); // Add to set to avoid future attempts
            } else {
              console.error(`  ❌ Error inserting claim ${txHash}:`, insertError.message);
              errors++;
            }
          } else {
            inserted++;
            existingTxHashes.add(txHash);
            if (fid || username) {
              console.log(`  ✅ Inserted: ${claimer} (${username || `FID ${fid}` || 'no FID'})`);
            } else {
              console.log(`  ✅ Inserted: ${claimer} (no FID found)`);
            }
          }
        } catch (error: any) {
          console.error(`  ❌ Error processing log:`, error.message);
          errors++;
        }
      }

      const progress = ((i + batch.length) / logs.length * 100).toFixed(1);
      console.log(`  Progress: ${progress}% (${inserted} inserted, ${skipped} skipped, ${errors} errors)\n`);

      // Delay between batches
      if (i + BATCH_SIZE < logs.length) {
        await sleep(1000);
      }
    }

    console.log('\n✨ Backfill complete!');
    console.log(`   Total events: ${logs.length}`);
    console.log(`   Inserted: ${inserted}`);
    console.log(`   Skipped (already in DB): ${skipped}`);
    console.log(`   Errors: ${errors}`);
    console.log('\n💡 Next step: Run sync-seller-status.ts to populate seller status for all claims');
  } catch (error: any) {
    console.error('\n❌ Fatal error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

backfillClaims()
  .then(() => {
    console.log('\n✅ Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Fatal error:', error);
    process.exit(1);
  });
