"use strict";
/**
 * Backfill script for Faucet claims
 * Queries historical Claimed events and saves to Supabase with FID/wallet tracking
 *
 * Usage: npm run backfill:faucet-claims
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const ethers_1 = require("ethers");
const readline = __importStar(require("readline"));
const supabase_js_1 = require("@supabase/supabase-js");
const IdentityService_1 = require("../src/services/IdentityService");
const fs_1 = require("fs");
const path_1 = require("path");
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});
function question(query) {
    return new Promise(resolve => rl.question(query, resolve));
}
// Load .env.local file manually
function loadEnv() {
    try {
        const envPath = (0, path_1.join)(__dirname, '../.env.local');
        const envContent = (0, fs_1.readFileSync)(envPath, 'utf-8');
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
    }
    catch (error) {
        try {
            const envPath = (0, path_1.join)(__dirname, '../.env');
            const envContent = (0, fs_1.readFileSync)(envPath, 'utf-8');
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
        }
        catch (e) {
            // Ignore
        }
    }
}
loadEnv();
async function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
async function main() {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Faucet Claims Backfill Script');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    // Get starting block interactively
    const startBlockInput = await question('Enter starting block number (or press Enter for latest - 10000): ');
    const startBlock = startBlockInput ? parseInt(startBlockInput) : undefined;
    // Initialize
    const rpcUrl = process.env.BASE_RPC_URL || 'https://mainnet.base.org';
    const provider = new ethers_1.ethers.JsonRpcProvider(rpcUrl);
    const FAUCET_CONTRACT = '0x0E7Bb36b5E846344451c74662480A5083625Ea18';
    const FAUCET_ABI = [
        'event Claimed(address indexed claimer, uint256 amount, uint256 ethAmount, uint256 timestamp)'
    ];
    const faucetContract = new ethers_1.ethers.Contract(FAUCET_CONTRACT, FAUCET_ABI, provider);
    // Initialize Supabase
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabaseKey) {
        console.error('❌ Supabase not configured');
        process.exit(1);
    }
    const supabase = (0, supabase_js_1.createClient)(supabaseUrl, supabaseKey);
    // Get current block
    const currentBlock = await provider.getBlockNumber();
    const fromBlock = startBlock || Math.max(0, currentBlock - 10000);
    console.log(`\nScanning blocks ${fromBlock} to ${currentBlock}...\n`);
    console.log(`Faucet Contract: ${FAUCET_CONTRACT}\n`);
    // Query Claimed events in chunks to avoid RPC limits
    const BLOCK_CHUNK_SIZE = 2000; // Process 2000 blocks at a time
    const allEvents = [];
    console.log(`Processing in chunks of ${BLOCK_CHUNK_SIZE} blocks...\n`);
    for (let chunkStart = fromBlock; chunkStart <= currentBlock; chunkStart += BLOCK_CHUNK_SIZE) {
        const chunkEnd = Math.min(chunkStart + BLOCK_CHUNK_SIZE - 1, currentBlock);
        const chunkNum = Math.floor((chunkStart - fromBlock) / BLOCK_CHUNK_SIZE) + 1;
        const totalChunks = Math.ceil((currentBlock - fromBlock + 1) / BLOCK_CHUNK_SIZE);
        let retries = 3;
        let chunkEvents = [];
        while (retries > 0) {
            try {
                console.log(`📦 Querying chunk ${chunkNum}/${totalChunks} (blocks ${chunkStart}-${chunkEnd})...`);
                const filter = faucetContract.filters.Claimed();
                chunkEvents = await faucetContract.queryFilter(filter, chunkStart, chunkEnd);
                console.log(`   Found ${chunkEvents.length} events in this chunk`);
                allEvents.push(...chunkEvents);
                break; // Success, exit retry loop
            }
            catch (error) {
                retries--;
                if (retries > 0) {
                    const waitTime = (4 - retries) * 2000; // Exponential backoff: 2s, 4s, 6s
                    console.warn(`   ⚠️  RPC error, retrying in ${waitTime / 1000}s... (${retries} retries left)`);
                    await sleep(waitTime);
                }
                else {
                    console.error(`   ❌ Failed after 3 retries: ${error.message}`);
                    console.error(`   Skipping blocks ${chunkStart}-${chunkEnd}`);
                }
            }
        }
        // Small delay between chunks to avoid rate limits
        if (chunkStart + BLOCK_CHUNK_SIZE <= currentBlock) {
            await sleep(500);
        }
    }
    console.log(`\nFound ${allEvents.length} total claim events\n`);
    const events = allEvents;
    let processed = 0;
    let skipped = 0;
    let errors = 0;
    // Process in batches for FID lookup
    const BATCH_SIZE = 10;
    for (let i = 0; i < events.length; i += BATCH_SIZE) {
        const batch = events.slice(i, i + BATCH_SIZE);
        const batchNum = Math.floor(i / BATCH_SIZE) + 1;
        const totalBatches = Math.ceil(events.length / BATCH_SIZE);
        console.log(`📦 Processing batch ${batchNum}/${totalBatches} (${batch.length} events)...`);
        // Collect all claimer addresses for bulk lookup
        const claimerAddresses = batch
            .map(e => {
            if (!('args' in e) || !e.args)
                return null;
            return e.args[0].toString().toLowerCase();
        })
            .filter((addr) => !!addr);
        // Bulk lookup FIDs (if Neynar API supports it)
        const fidMap = new Map();
        if (claimerAddresses.length > 0 && process.env.NEYNAR_API_KEY) {
            try {
                // Use bulk-by-address endpoint
                const response = await fetch(`https://api.neynar.com/v2/farcaster/user/bulk-by-address/?addresses=${claimerAddresses.join(',')}`, {
                    headers: {
                        'x-api-key': process.env.NEYNAR_API_KEY,
                        'accept': 'application/json',
                    },
                });
                if (response.ok) {
                    const data = await response.json();
                    for (const addr of claimerAddresses) {
                        const users = data[addr] || [];
                        if (users.length > 0) {
                            const user = users[0];
                            fidMap.set(addr, {
                                fid: user.fid,
                                username: user.username
                            });
                        }
                    }
                }
            }
            catch (e) {
                console.warn('  ⚠️  Bulk FID lookup failed, will do individual lookups');
            }
        }
        // Process each event in batch
        for (const event of batch) {
            if (!('args' in event) || !event.args)
                continue;
            const [claimer, amount, ethAmount, timestamp] = event.args;
            const txHash = event.transactionHash;
            const blockNumber = event.blockNumber;
            try {
                // Check if already in Supabase
                const { data: existing } = await supabase
                    .from('faucet_claims')
                    .select('id')
                    .eq('tx_hash', txHash)
                    .single();
                if (existing) {
                    console.log(`  ⏭️  Skipping ${txHash} (already in database)`);
                    skipped++;
                    continue;
                }
                const claimAmountFormatted = parseFloat(ethers_1.ethers.formatEther(amount));
                const ethAmountFormatted = parseFloat(ethers_1.ethers.formatEther(ethAmount));
                // Get FID/username
                const claimerLower = claimer.toString().toLowerCase();
                let claimerFid = null;
                let claimerUsername = null;
                if (fidMap.has(claimerLower)) {
                    const fidData = fidMap.get(claimerLower);
                    claimerFid = fidData.fid;
                    claimerUsername = fidData.username;
                }
                else {
                    // Individual lookup
                    try {
                        const identity = await IdentityService_1.IdentityService.resolveWalletToUser(claimer.toString());
                        if (identity) {
                            claimerFid = identity.fid;
                            claimerUsername = identity.username;
                        }
                    }
                    catch (e) {
                        // FID lookup failed, continue without it
                    }
                }
                // Get block timestamp (use event timestamp if available, otherwise block timestamp)
                let claimedAt;
                if (timestamp && BigInt(timestamp) > 0n) {
                    claimedAt = new Date(Number(timestamp) * 1000).toISOString();
                }
                else {
                    const block = await provider.getBlock(blockNumber);
                    claimedAt = block ? new Date(block.timestamp * 1000).toISOString() : new Date().toISOString();
                }
                // Save to Supabase
                const { error } = await supabase.from('faucet_claims').insert({
                    wallet_address: claimer.toString(),
                    fid: claimerFid,
                    username: claimerUsername,
                    claim_amount: claimAmountFormatted.toString(),
                    eth_amount: ethAmountFormatted.toString(),
                    tx_hash: txHash,
                    claimed_at: claimedAt
                });
                if (error) {
                    if (error.code === '23505') {
                        console.log(`  ⏭️  ${txHash} already exists`);
                        skipped++;
                    }
                    else {
                        console.error(`  ❌ Error saving ${txHash}:`, error.message);
                        errors++;
                    }
                }
                else {
                    const fidInfo = claimerFid ? ` @${claimerUsername} (${claimerFid})` : '';
                    console.log(`  ✅ ${txHash}: ${claimAmountFormatted.toLocaleString()} FATHOM + ${ethAmountFormatted.toFixed(6)} ETH${fidInfo}`);
                    processed++;
                }
                // Small delay to avoid rate limits
                await sleep(100);
            }
            catch (error) {
                console.error(`  ❌ Error processing ${txHash}:`, error.message);
                errors++;
            }
        }
        const progress = ((i + batch.length) / events.length * 100).toFixed(1);
        console.log(`  Progress: ${progress}% (${processed} processed, ${skipped} skipped, ${errors} errors)\n`);
        // Delay between batches
        if (i + BATCH_SIZE < events.length) {
            await sleep(1000);
        }
    }
    console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`✅ Processed: ${processed}`);
    console.log(`⏭️  Skipped: ${skipped}`);
    console.log(`❌ Errors: ${errors}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
    rl.close();
}
main().catch(error => {
    console.error('Fatal error:', error);
    rl.close();
    process.exit(1);
});
