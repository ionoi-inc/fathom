#!/usr/bin/env ts-node
/**
 * Test script for Fee Claim and Burn system
 *
 * Usage:
 *   npx ts-node scripts/test-fee-claim.ts
 *
 * This script will:
 * 1. Check if environment variables are set
 * 2. Initialize the FeeClaimBurner
 * 3. Check pending fees
 * 4. Optionally trigger a burn (with confirmation)
 */

import * as dotenv from 'dotenv';
import * as path from 'path';
import * as readline from 'readline';

// Load env vars
dotenv.config({ path: path.join(__dirname, '../backend/.env') });
dotenv.config({ path: path.join(__dirname, '../backend/.env.local') });

import { FeeClaimBurner } from '../backend/src/services/FeeClaimBurner';

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function question(query: string): Promise<string> {
    return new Promise(resolve => rl.question(query, resolve));
}

async function main() {
    console.log('═══════════════════════════════════════════════');
    console.log('   Fee Claim and Burn System - Test Script');
    console.log('═══════════════════════════════════════════════\n');

    // Check environment variables
    console.log('1. Checking environment variables...\n');

    const requiredVars = [
        'RETAKE_PRIVATE_KEY',
        'FEE_CLAIM_POSITION_TOKEN_ID'
    ];

    const missingVars = requiredVars.filter(v => !process.env[v]);

    if (missingVars.length > 0) {
        console.error('❌ Missing required environment variables:');
        missingVars.forEach(v => console.error(`   - ${v}`));
        console.error('\nPlease add these to backend/.env and try again.\n');
        process.exit(1);
    }

    console.log('✅ All required environment variables are set\n');

    // Show configuration
    const positionTokenId = parseInt(process.env.FEE_CLAIM_POSITION_TOKEN_ID!, 10);
    const burnPercentage = parseInt(process.env.FEE_CLAIM_BURN_PERCENTAGE || '33', 10);

    console.log('Configuration:');
    console.log(`   Position Token ID: ${positionTokenId}`);
    console.log(`   Burn Percentage: ${burnPercentage}%`);
    console.log(`   RPC URL: ${process.env.BASE_RPC_URL || 'https://mainnet.base.org'}\n`);

    // Initialize burner
    console.log('2. Initializing Fee Claim Burner...\n');

    let burner: FeeClaimBurner;
    try {
        burner = new FeeClaimBurner(
            positionTokenId,
            burnPercentage,
            process.env.BASE_RPC_URL || 'https://mainnet.base.org'
        );
        console.log('✅ Fee Claim Burner initialized\n');
    } catch (error: any) {
        console.error('❌ Failed to initialize burner:', error.message);
        process.exit(1);
    }

    // Check pending fees
    console.log('3. Checking pending fees...\n');

    try {
        const pendingFees = await burner.checkPendingFees();

        console.log('Pending Fees:');
        console.log(`   Token 0: ${pendingFees.token0}`);
        console.log(`   Token 0 Fees: ${pendingFees.token0Fees}`);
        console.log(`   Token 1: ${pendingFees.token1}`);
        console.log(`   Token 1 Fees: ${pendingFees.token1Fees}\n`);

        const wethFees = BigInt(pendingFees.token1Fees);

        if (wethFees === BigInt(0)) {
            console.log('ℹ️  No pending fees to claim at this time.\n');

            const history = burner.getStats();
            if (history.totalBurns > 0) {
                console.log('Previous Burn Statistics:');
                console.log(`   Total Burns: ${history.totalBurns}`);
                console.log(`   Total WETH Claimed: ${history.totalWETHClaimed}`);
                console.log(`   Total WETH Burned: ${history.totalWETHBurned}`);
                console.log(`   Total FATHOM Burned: ${history.totalFathomBurned}\n`);
            }

            rl.close();
            return;
        }

        console.log('✅ Fees are available for claiming!\n');

        // Ask if user wants to trigger burn
        const answer = await question('Would you like to trigger a burn now? (yes/no): ');

        if (answer.toLowerCase() === 'yes' || answer.toLowerCase() === 'y') {
            console.log('\n4. Triggering burn cycle...\n');
            console.log('⚠️  This will execute real blockchain transactions!\n');

            const confirm = await question('Are you sure? Type "BURN" to confirm: ');

            if (confirm === 'BURN') {
                console.log('\n🔥 Starting burn cycle...\n');

                try {
                    const record = await burner.claimAndBurn();

                    console.log('\n═══════════════════════════════════════════════');
                    console.log('   ✅ BURN COMPLETE!');
                    console.log('═══════════════════════════════════════════════\n');
                    console.log(`WETH Claimed: ${record.wethClaimed}`);
                    console.log(`FATHOM Burned: ${record.fathomBurned}`);
                    console.log(`\nClaim Tx: https://basescan.org/tx/${record.claimTxHash}`);
                    console.log(`Swap Tx: https://basescan.org/tx/${record.swapTxHash}`);
                    console.log(`Burn Tx: https://basescan.org/tx/${record.burnTxHash}\n`);
                } catch (error: any) {
                    console.error('\n❌ Burn failed:', error.message);
                    console.error('\nCheck the logs above for details.\n');
                    process.exit(1);
                }
            } else {
                console.log('\nBurn cancelled.\n');
            }
        } else {
            console.log('\nBurn skipped.\n');
        }

    } catch (error: any) {
        console.error('❌ Error:', error.message);
        process.exit(1);
    }

    rl.close();
    console.log('Test complete!\n');
}

main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
});
