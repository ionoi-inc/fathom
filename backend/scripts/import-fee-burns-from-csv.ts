/**
 * Import Fee Burns from CSV
 * Parses CSV file and imports data into fee_burns table
 *
 * Usage: npm run import:fee-burns-csv -- <path-to-csv-file>
 * Example: npm run import:fee-burns-csv -- ./data/fee-burns.csv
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

interface CSVRow {
    [key: string]: string;
}

interface ParsedFeeBurn {
    timestamp: string;
    wethClaimed: number;
    wethForBurn: number;
    fathomBurned: number;
    usdValue?: number;
    claimTxHash: string;
    swapTxHash: string;
    burnTxHash: string;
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

function mapCSVToFeeBurn(row: CSVRow): ParsedFeeBurn | null {
    // Common CSV column names
    const timestamp = row['DateTime'] || row['Timestamp'] || row['timestamp'] || row['Time'] || row['Date'];
    const wethClaimed = row['WETH Claimed'] || row['weth_claimed'] || row['WETH'] || row['Claimed'];
    const wethForBurn = row['WETH for Burn'] || row['weth_for_burn'] || row['WETH Burn'] || row['To Burn'];
    const fathomBurned = row['FATHOM Burned'] || row['fathom_burned'] || row['FATHOM'] || row['Burned'];
    const usdValue = row['USD Value'] || row['usd_value'] || row['Value (USD)'] || row['USD'];
    const claimTxHash = row['Claim Tx Hash'] || row['claim_tx_hash'] || row['Claim Hash'] || row['Claim'];
    const swapTxHash = row['Swap Tx Hash'] || row['swap_tx_hash'] || row['Swap Hash'] || row['Swap'];
    const burnTxHash = row['Burn Tx Hash'] || row['burn_tx_hash'] || row['Burn Hash'] || row['Burn'];

    if (!claimTxHash || !burnTxHash) {
        console.warn(`Skipping row - missing required fields:`, row);
        return null;
    }

    return {
        timestamp: timestamp?.toString() || new Date().toISOString(),
        wethClaimed: wethClaimed ? parseFloat(wethClaimed.toString().replace(/,/g, '')) : 0,
        wethForBurn: wethForBurn ? parseFloat(wethForBurn.toString().replace(/,/g, '')) : 0,
        fathomBurned: fathomBurned ? parseFloat(fathomBurned.toString().replace(/,/g, '')) : 0,
        usdValue: usdValue ? parseFloat(usdValue.toString().replace(/,/g, '')) : undefined,
        claimTxHash: claimTxHash.trim(),
        swapTxHash: swapTxHash?.trim() || '',
        burnTxHash: burnTxHash.trim()
    };
}

async function main() {
    const csvPath = process.argv[2];

    if (!csvPath) {
        console.error('❌ Please provide CSV file path');
        console.error('Usage: npm run import:fee-burns-csv -- <path-to-csv>');
        process.exit(1);
    }

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Fee Burns CSV Import');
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

    // Map CSV rows to fee burn data
    const parsedFeeBurns: ParsedFeeBurn[] = [];
    for (const row of csvRows) {
        const feeBurn = mapCSVToFeeBurn(row);
        if (feeBurn) {
            parsedFeeBurns.push(feeBurn);
        }
    }

    console.log(`✅ Parsed ${parsedFeeBurns.length} valid fee burns\n`);

    // Process each fee burn
    let processed = 0;
    let skipped = 0;
    let errors = 0;

    for (const feeBurn of parsedFeeBurns) {
        try {
            // Check if already exists (by burn_tx_hash)
            const { data: existing } = await supabase
                .from('fee_burns')
                .select('id')
                .eq('burn_tx_hash', feeBurn.burnTxHash)
                .single();

            if (existing) {
                console.log(`  ⏭️  Skipping ${feeBurn.burnTxHash} (already exists)`);
                skipped++;
                continue;
            }

            // Parse timestamp
            let timestamp: string;
            try {
                const date = new Date(feeBurn.timestamp);
                if (isNaN(date.getTime())) {
                    timestamp = new Date().toISOString();
                } else {
                    timestamp = date.toISOString();
                }
            } catch (e) {
                timestamp = new Date().toISOString();
            }

            // Insert into Supabase
            const { error } = await supabase.from('fee_burns').insert({
                timestamp,
                weth_claimed: feeBurn.wethClaimed.toString(),
                weth_for_burn: feeBurn.wethForBurn.toString(),
                fathom_burned: feeBurn.fathomBurned.toString(),
                usd_value: feeBurn.usdValue || null,
                claim_tx_hash: feeBurn.claimTxHash,
                swap_tx_hash: feeBurn.swapTxHash,
                burn_tx_hash: feeBurn.burnTxHash
            });

            if (error) {
                if (error.code === '23505') {
                    console.log(`  ⏭️  ${feeBurn.burnTxHash} already exists`);
                    skipped++;
                } else {
                    console.error(`  ❌ Error saving ${feeBurn.burnTxHash}:`, error.message);
                    errors++;
                }
            } else {
                console.log(`  ✅ ${feeBurn.burnTxHash}: ${feeBurn.wethClaimed.toFixed(6)} WETH claimed, ${feeBurn.fathomBurned.toLocaleString()} FATHOM burned`);
                processed++;
            }

            await sleep(100);

        } catch (error: any) {
            console.error(`  ❌ Error processing ${feeBurn.burnTxHash}:`, error.message);
            errors++;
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
