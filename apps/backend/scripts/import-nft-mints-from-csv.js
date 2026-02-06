"use strict";
/**
 * Import NFT Mints from CSV
 * Parses CSV file and imports data into nft_mints table
 *
 * Usage: npm run import:nft-mints-csv -- <path-to-csv-file>
 * Example: npm run import:nft-mints-csv -- ./data/nft-mints.csv
 */
Object.defineProperty(exports, "__esModule", { value: true });
const supabase_js_1 = require("@supabase/supabase-js");
const fs_1 = require("fs");
const path_1 = require("path");
const sync_1 = require("csv-parse/sync");
const IdentityService_1 = require("../src/services/IdentityService");
const FathomPriceService_1 = require("../src/services/FathomPriceService");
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
function parseCSV(filePath) {
    console.log(`Reading CSV file: ${filePath}`);
    const fileContent = (0, fs_1.readFileSync)(filePath, 'utf-8');
    const records = (0, sync_1.parse)(fileContent, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true
    });
    console.log(`Found ${records.length} rows in CSV`);
    return records;
}
function mapCSVToMint(row) {
    // Common CSV column names from Basescan/export tools
    // Try to find the right columns by common names
    const txHash = row['TxHash'] || row['Transaction Hash'] || row['tx_hash'] || row['hash'] || row['Hash'];
    const blockNumber = row['Block'] || row['Block Number'] || row['block_number'] || row['BlockNumber'];
    const minterAddress = row['From'] || row['From Address'] || row['minter'] || row['minter_address'] || row['Minter'];
    const quantity = row['Quantity'] || row['quantity'] || row['Amount'] || row['amount'];
    const fathomAmount = row['FATHOM Amount'] || row['fathom_amount'] || row['Amount (FATHOM)'] || row['Value'] || row['value'];
    const timestamp = row['DateTime'] || row['Timestamp'] || row['timestamp'] || row['Time'] || row['Date'];
    if (!txHash || !blockNumber || !minterAddress) {
        console.warn(`Skipping row - missing required fields:`, row);
        return null;
    }
    return {
        txHash: txHash.trim(),
        blockNumber: parseInt(blockNumber.toString().replace(/,/g, ''), 10),
        minterAddress: minterAddress.trim(),
        quantity: quantity?.toString() || '1',
        fathomAmount: fathomAmount ? parseFloat(fathomAmount.toString().replace(/,/g, '')) : 0,
        timestamp: timestamp?.toString() || new Date().toISOString()
    };
}
async function main() {
    const csvPath = process.argv[2];
    if (!csvPath) {
        console.error('❌ Please provide CSV file path');
        console.error('Usage: npm run import:nft-mints-csv -- <path-to-csv>');
        process.exit(1);
    }
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('NFT Mints CSV Import');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    // Initialize Supabase
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabaseKey) {
        console.error('❌ Supabase not configured');
        process.exit(1);
    }
    const supabase = (0, supabase_js_1.createClient)(supabaseUrl, supabaseKey);
    // Initialize price service
    const rpcUrl = process.env.BASE_RPC_URL || 'https://mainnet.base.org';
    const priceService = new FathomPriceService_1.FathomPriceService(rpcUrl);
    // Parse CSV
    const csvRows = parseCSV(csvPath);
    console.log(`\nParsing ${csvRows.length} rows...\n`);
    // Map CSV rows to mint data
    const parsedMints = [];
    for (const row of csvRows) {
        const mint = mapCSVToMint(row);
        if (mint) {
            parsedMints.push(mint);
        }
    }
    console.log(`✅ Parsed ${parsedMints.length} valid mints\n`);
    // Process in batches for FID lookup
    const BATCH_SIZE = 10;
    let processed = 0;
    let skipped = 0;
    let errors = 0;
    for (let i = 0; i < parsedMints.length; i += BATCH_SIZE) {
        const batch = parsedMints.slice(i, i + BATCH_SIZE);
        const batchNum = Math.floor(i / BATCH_SIZE) + 1;
        const totalBatches = Math.ceil(parsedMints.length / BATCH_SIZE);
        console.log(`📦 Processing batch ${batchNum}/${totalBatches} (${batch.length} mints)...`);
        // Collect addresses for bulk FID lookup
        const addresses = batch.map(m => m.minterAddress.toLowerCase());
        const fidMap = new Map();
        if (process.env.NEYNAR_API_KEY) {
            try {
                const response = await fetch(`https://api.neynar.com/v2/farcaster/user/bulk-by-address/?addresses=${addresses.join(',')}`, {
                    headers: {
                        'x-api-key': process.env.NEYNAR_API_KEY,
                        'accept': 'application/json',
                    },
                });
                if (response.ok) {
                    const data = await response.json();
                    for (const addr of addresses) {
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
                // Fall back to individual lookups
            }
        }
        // Process each mint in batch
        for (const mint of batch) {
            try {
                // Check if already exists
                const { data: existing } = await supabase
                    .from('nft_mints')
                    .select('id')
                    .eq('tx_hash', mint.txHash)
                    .single();
                if (existing) {
                    console.log(`  ⏭️  Skipping ${mint.txHash} (already exists)`);
                    skipped++;
                    continue;
                }
                // Get FID/username
                const addrLower = mint.minterAddress.toLowerCase();
                if (fidMap.has(addrLower)) {
                    const fidData = fidMap.get(addrLower);
                    mint.minterFid = fidData.fid;
                    mint.minterUsername = fidData.username;
                }
                else {
                    try {
                        const identity = await IdentityService_1.IdentityService.resolveWalletToUser(mint.minterAddress);
                        if (identity) {
                            mint.minterFid = identity.fid;
                            mint.minterUsername = identity.username;
                        }
                    }
                    catch (e) {
                        // FID lookup failed, continue without it
                    }
                }
                // Get price (use current price as approximation)
                try {
                    mint.fathomPriceUSD = await priceService.getFathomPriceUSD();
                    mint.usdValue = mint.fathomAmount * mint.fathomPriceUSD;
                }
                catch (e) {
                    // Price lookup failed, continue without it
                }
                // Parse timestamp
                let timestamp;
                try {
                    // Try to parse various timestamp formats
                    const date = new Date(mint.timestamp);
                    if (isNaN(date.getTime())) {
                        timestamp = new Date().toISOString();
                    }
                    else {
                        timestamp = date.toISOString();
                    }
                }
                catch (e) {
                    timestamp = new Date().toISOString();
                }
                // Insert into Supabase
                const { error } = await supabase.from('nft_mints').insert({
                    tx_hash: mint.txHash,
                    block_number: mint.blockNumber,
                    minter_address: mint.minterAddress,
                    minter_fid: mint.minterFid,
                    minter_username: mint.minterUsername,
                    quantity: mint.quantity,
                    fathom_amount: mint.fathomAmount.toString(),
                    fathom_price_usd: mint.fathomPriceUSD || null,
                    usd_value: mint.usdValue || null,
                    timestamp
                });
                if (error) {
                    if (error.code === '23505') {
                        console.log(`  ⏭️  ${mint.txHash} already exists`);
                        skipped++;
                    }
                    else {
                        console.error(`  ❌ Error saving ${mint.txHash}:`, error.message);
                        errors++;
                    }
                }
                else {
                    const fidInfo = mint.minterFid ? ` @${mint.minterUsername} (${mint.minterFid})` : '';
                    console.log(`  ✅ ${mint.txHash}: ${mint.fathomAmount.toLocaleString()} FATHOM${fidInfo}`);
                    processed++;
                }
                await sleep(100);
            }
            catch (error) {
                console.error(`  ❌ Error processing ${mint.txHash}:`, error.message);
                errors++;
            }
        }
        const progress = ((i + batch.length) / parsedMints.length * 100).toFixed(1);
        console.log(`  Progress: ${progress}% (${processed} processed, ${skipped} skipped, ${errors} errors)\n`);
        if (i + BATCH_SIZE < parsedMints.length) {
            await sleep(1000);
        }
    }
    console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
    console.log(`✅ Processed: ${processed}`);
    console.log(`⏭️  Skipped: ${skipped}`);
    console.log(`❌ Errors: ${errors}`);
    console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
}
main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});
