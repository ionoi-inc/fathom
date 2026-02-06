"use strict";
/**
 * Backfill script for LP fees (Collect events)
 * Queries historical Collect events from Uniswap Position Manager and saves to fee_burns table
 *
 * Usage: npm run backfill:lp-fees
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
async function fetchEthPrice() {
    try {
        const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd');
        const data = await response.json();
        return data?.ethereum?.usd || 3000; // Default fallback
    }
    catch (e) {
        return 3000; // Default fallback
    }
}
async function main() {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('LP Fees Backfill Script');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    // Get starting block interactively
    const startBlockInput = await question('Enter starting block number (or press Enter for latest - 10000): ');
    const startBlock = startBlockInput ? parseInt(startBlockInput) : undefined;
    // Get position token ID
    const positionIdInput = await question('Enter CLANKER_POSITION_TOKEN_ID: ');
    const positionTokenId = parseInt(positionIdInput);
    if (!positionTokenId || isNaN(positionTokenId)) {
        console.error('❌ Invalid position token ID');
        process.exit(1);
    }
    // Initialize
    const rpcUrl = process.env.BASE_RPC_URL || 'https://mainnet.base.org';
    const provider = new ethers_1.ethers.JsonRpcProvider(rpcUrl);
    const POSITION_MANAGER = '0x03a520b32C04BF3bEEf7BEb72E919cf822Ed34f1';
    const RETAKE_WALLET = process.env.RETAKE_PRIVATE_KEY
        ? new ethers_1.ethers.Wallet(process.env.RETAKE_PRIVATE_KEY, provider).address
        : null;
    if (!RETAKE_WALLET) {
        console.error('❌ RETAKE_PRIVATE_KEY not configured');
        process.exit(1);
    }
    const POSITION_MANAGER_ABI = [
        'event Collect(uint256 indexed tokenId, address recipient, uint256 amount0, uint256 amount1)'
    ];
    const positionManager = new ethers_1.ethers.Contract(POSITION_MANAGER, POSITION_MANAGER_ABI, provider);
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
    console.log(`Position Token ID: ${positionTokenId}`);
    console.log(`RETAKE Wallet: ${RETAKE_WALLET}\n`);
    // Query Collect events in chunks to avoid RPC limits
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
                const filter = positionManager.filters.Collect(positionTokenId);
                chunkEvents = await positionManager.queryFilter(filter, chunkStart, chunkEnd);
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
    console.log(`\nFound ${allEvents.length} total Collect events\n`);
    const events = allEvents;
    let processed = 0;
    let skipped = 0;
    let errors = 0;
    let totalWETH = BigInt(0);
    for (const event of events) {
        if (!('args' in event) || !event.args)
            continue;
        const [tokenId, recipient, amount0, amount1] = event.args;
        const txHash = event.transactionHash;
        const blockNumber = event.blockNumber;
        // Check if recipient is RETAKE wallet
        if (recipient.toLowerCase() !== RETAKE_WALLET.toLowerCase()) {
            continue;
        }
        try {
            // Check if already in fee_burns table
            const { data: existing } = await supabase
                .from('fee_burns')
                .select('id')
                .eq('claim_tx_hash', txHash)
                .single();
            if (existing) {
                console.log(`  ⏭️  Skipping ${txHash} (already in database)`);
                skipped++;
                continue;
            }
            // amount1 should be WETH (token1)
            const wethAmount = BigInt(amount1);
            if (wethAmount === BigInt(0)) {
                skipped++;
                continue;
            }
            const wethFormatted = parseFloat(ethers_1.ethers.formatEther(wethAmount));
            // Get ETH price (use current price as approximation)
            const ethPrice = await fetchEthPrice();
            const usdValue = wethFormatted * ethPrice;
            totalWETH += wethAmount;
            // Get block timestamp
            const block = await provider.getBlock(blockNumber);
            const timestamp = block ? new Date(block.timestamp * 1000).toISOString() : new Date().toISOString();
            // Save to fee_burns (mark as claim-only event, no burn)
            const { error } = await supabase.from('fee_burns').insert({
                timestamp,
                weth_claimed: wethFormatted.toString(),
                weth_for_burn: '0', // Not burned yet in this backfill
                fathom_burned: '0',
                usd_value: usdValue,
                claim_tx_hash: txHash,
                swap_tx_hash: '', // Empty for claim-only events
                burn_tx_hash: '' // Empty for claim-only events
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
                console.log(`  ✅ ${txHash}: ${wethFormatted.toFixed(6)} WETH (~$${usdValue.toFixed(2)})`);
                processed++;
            }
            // Small delay
            await sleep(100);
        }
        catch (error) {
            console.error(`  ❌ Error processing ${txHash}:`, error.message);
            errors++;
        }
    }
    console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`✅ Processed: ${processed}`);
    console.log(`⏭️  Skipped: ${skipped}`);
    console.log(`❌ Errors: ${errors}`);
    console.log(`💰 Total WETH: ${ethers_1.ethers.formatEther(totalWETH)}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
    rl.close();
}
main().catch(error => {
    console.error('Fatal error:', error);
    rl.close();
    process.exit(1);
});
