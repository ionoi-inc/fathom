/**
 * Import Faucet Claims from CSV
 * Parses CSV file and imports data into faucet_claims table
 *
 * Usage: npm run import:faucet-csv -- <path-to-csv-file>
 * Example: npm run import:faucet-csv -- ./data/faucet-claims.csv
 */

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { join } from 'path';
import { parse } from 'csv-parse/sync';
import { IdentityService } from '../src/services/IdentityService';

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

interface CSVRow {
    [key: string]: string;
}

interface ParsedClaim {
    txHash: string;
    walletAddress: string;
    claimAmount: number;
    ethAmount: number;
    timestamp: string;
    fid?: number;
    username?: string;
}

async function sleep(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

function parseCSV(filePath: string): CSVRow[] {
    console.log(`Reading CSV file: ${filePath}`);
    const fileContent = readFileSync(filePath, 'utf-8');

    const records = parse(fileContent, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
        relax_column_count: true
    });

    console.log(`Found ${records.length} rows in CSV`);
    return records;
}

function mapCSVToClaim(row: CSVRow): ParsedClaim | null {
    // Common CSV column names from Basescan/export tools
    const txHash = row['TxHash'] || row['Transaction Hash'] || row['tx_hash'] || row['hash'] || row['Hash'];
    const walletAddress = row['From'] || row['From Address'] || row['claimer'] || row['wallet_address'] || row['Wallet'] || row['Address'];
    const method = row['Method'] || row['method'] || '';
    const claimAmount = row['FATHOM Amount'] || row['claim_amount'] || row['Amount'] || row['amount'] || row['Token Amount'];
    const ethAmount = row['ETH Amount'] || row['eth_amount'] || row['ETH'] || row['Value'] || row['value'];
    const timestamp = row['DateTime'] || row['Timestamp'] || row['timestamp'] || row['Time'] || row['Date'] || row['DateTime (UTC)'] || row['UnixTimestamp'];

    // Skip non-claim transactions
    if (method && !method.toLowerCase().includes('claim') && method !== '0x60806040') {
        return null;
    }

    if (!txHash || !walletAddress) {
        return null; // Silent skip
    }

    // Parse Unix timestamp if provided
    let parsedTimestamp = timestamp?.toString() || new Date().toISOString();
    if (row['UnixTimestamp']) {
        try {
            const unixTs = parseInt(row['UnixTimestamp'].toString());
            if (!isNaN(unixTs)) {
                parsedTimestamp = new Date(unixTs * 1000).toISOString();
            }
        } catch (e) {
            // Use DateTime (UTC) if available
            if (row['DateTime (UTC)']) {
                parsedTimestamp = new Date(row['DateTime (UTC)'] + ' UTC').toISOString();
            }
        }
    } else if (row['DateTime (UTC)']) {
        parsedTimestamp = new Date(row['DateTime (UTC)'] + ' UTC').toISOString();
    }

    return {
        txHash: txHash.trim(),
        walletAddress: walletAddress.trim(),
        claimAmount: claimAmount ? parseFloat(claimAmount.toString().replace(/,/g, '')) : 0, // Will be fetched from blockchain if 0
        ethAmount: ethAmount ? parseFloat(ethAmount.toString().replace(/,/g, '')) : 0, // Will be fetched from blockchain if 0
        timestamp: parsedTimestamp
    };
}

async function main() {
    const csvPath = process.argv[2];

    if (!csvPath) {
        console.error('❌ Please provide CSV file path');
        console.error('Usage: npm run import:faucet-csv -- <path-to-csv>');
        process.exit(1);
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Faucet Claims CSV Import');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

    // Initialize Supabase
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabaseKey) {
        console.error('❌ Supabase not configured');
        process.exit(1);
    }
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Parse CSV
    const csvRows = parseCSV(csvPath);
    console.log(`\nParsing ${csvRows.length} rows...\n`);

    // Map CSV rows to claim data
    const parsedClaims: ParsedClaim[] = [];
    for (const row of csvRows) {
        const claim = mapCSVToClaim(row);
        if (claim) {
            parsedClaims.push(claim);
        }
    }

    console.log(`✅ Parsed ${parsedClaims.length} valid claims\n`);

    // Process in batches for FID lookup
    const BATCH_SIZE = 10;
    let processed = 0;
    let skipped = 0;
    let errors = 0;

    for (let i = 0; i < parsedClaims.length; i += BATCH_SIZE) {
        const batch = parsedClaims.slice(i, i + BATCH_SIZE);
        const batchNum = Math.floor(i / BATCH_SIZE) + 1;
        const totalBatches = Math.ceil(parsedClaims.length / BATCH_SIZE);

        console.log(`📦 Processing batch ${batchNum}/${totalBatches} (${batch.length} claims)...`);

        // Collect addresses for bulk FID lookup
        const addresses = batch.map(c => c.walletAddress.toLowerCase());
        const fidMap = new Map<string, { fid: number; username: string }>();

        if (process.env.NEYNAR_API_KEY) {
            try {
                const response = await fetch(
                    `https://api.neynar.com/v2/farcaster/user/bulk-by-address/?addresses=${addresses.join(',')}`,
                    {
                        headers: {
                            'x-api-key': process.env.NEYNAR_API_KEY,
                            'accept': 'application/json',
                        },
                    }
                );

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
            } catch (e) {
                // Fall back to individual lookups
            }
        }

        // Process each claim in batch
        for (const claim of batch) {
            try {
                // Check if already exists
                const { data: existing } = await supabase
                    .from('faucet_claims')
                    .select('id')
                    .eq('tx_hash', claim.txHash)
                    .single();

                if (existing) {
                    console.log(`  ⏭️  Skipping ${claim.txHash} (already exists)`);
                    skipped++;
                    continue;
                }

                // Get FID/username
                const addrLower = claim.walletAddress.toLowerCase();
                if (fidMap.has(addrLower)) {
                    const fidData = fidMap.get(addrLower)!;
                    claim.fid = fidData.fid;
                    claim.username = fidData.username;
                } else {
                    try {
                        const identity = await IdentityService.resolveWalletToUser(claim.walletAddress);
                        if (identity) {
                            claim.fid = identity.fid;
                            claim.username = identity.username;
                        }
                    } catch (e) {
                        // FID lookup failed, continue without it
                    }
                }

                // Parse timestamp
                let timestamp: string;
                try {
                    const date = new Date(claim.timestamp);
                    if (isNaN(date.getTime())) {
                        timestamp = new Date().toISOString();
                    } else {
                        timestamp = date.toISOString();
                    }
                } catch (e) {
                    timestamp = new Date().toISOString();
                }

                // Insert into Supabase
                const { error } = await supabase.from('faucet_claims').insert({
                    wallet_address: claim.walletAddress,
                    fid: claim.fid,
                    username: claim.username,
                    claim_amount: claim.claimAmount.toString(),
                    eth_amount: claim.ethAmount.toString(),
                    tx_hash: claim.txHash,
                    claimed_at: timestamp
                });

                if (error) {
                    if (error.code === '23505') {
                        console.log(`  ⏭️  ${claim.txHash} already exists`);
                        skipped++;
                    } else {
                        console.error(`  ❌ Error saving ${claim.txHash}:`, error.message);
                        errors++;
                    }
                } else {
                    const fidInfo = claim.fid ? ` @${claim.username} (${claim.fid})` : '';
                    console.log(`  ✅ ${claim.txHash}: ${claim.claimAmount.toLocaleString()} FATHOM + ${claim.ethAmount.toFixed(6)} ETH${fidInfo}`);
                    processed++;
                }

                await sleep(100);

            } catch (error: any) {
                console.error(`  ❌ Error processing ${claim.txHash}:`, error.message);
                errors++;
            }
        }

        const progress = ((i + batch.length) / parsedClaims.length * 100).toFixed(1);
        console.log(`  Progress: ${progress}% (${processed} processed, ${skipped} skipped, ${errors} errors)\n`);

        if (i + BATCH_SIZE < parsedClaims.length) {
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
