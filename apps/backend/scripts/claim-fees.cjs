#!/usr/bin/env node

/**
 * Fee Claim Script
 *
 * Automatically claims fees from the fee distribution contract:
 * - Contract: 0xf3622742b1e446d92e45e22923ef11c2fcd55d68
 * - Function: claim(address feeOwner, address token)
 * - feeOwner: 0x407e95e25c5F8a8d9b5011505c259F640B3c5d89
 * - token: 0x945320509683cFC75190684A8D258e8711353B07 (Fathom)
 *
 * Usage:
 *   node scripts/claim-fees.cjs
 *
 * Environment Variables Required:
 *   - ABYSS_EVM_PRIVATE_KEY: Private key of wallet that will claim fees
 *   - BASE_RPC_URL: Base network RPC URL (optional, defaults to mainnet.base.org)
 *
 * This script can be scheduled via cron for automated claiming:
 *   # Run daily at 2 AM
 *   0 2 * * * cd /path/to/backend && node scripts/claim-fees.cjs >> logs/fee-claims.log 2>&1
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config({ path: path.join(__dirname, '../.env.local') });

// Import the service (need to use compiled JS from dist)
const { FeeClaimService } = require('../dist/services/evm/FeeClaimService');

async function main() {
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('💰 FEE CLAIM SCRIPT');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('');

    try {
        // Initialize service
        const feeClaimService = new FeeClaimService();

        // Check status
        const status = feeClaimService.getStatus();
        console.log('Service Status:');
        console.log(`  Contract: ${status.contractAddress}`);
        console.log(`  Fee Owner: ${status.feeOwner}`);
        console.log(`  Token: ${status.tokenAddress}`);
        console.log(`  Wallet: ${status.walletAddress || 'Not configured'}`);
        console.log(`  Configured: ${status.isConfigured ? 'Yes' : 'No'}`);
        console.log('');

        if (!status.isConfigured) {
            console.error('❌ Wallet not configured. Please set ABYSS_EVM_PRIVATE_KEY in .env');
            process.exit(1);
        }

        // Check available fees for both tokens
        console.log('Checking available fees...');
        let tokenToClaim = null;
        try {
            const allFees = await feeClaimService.checkAllFees();
            console.log(`  FATHOM: ${allFees.fathom.formatted} (${allFees.fathom.claimable ? 'Available' : 'None'})`);
            console.log(`  WETH: ${allFees.weth.formatted} (${allFees.weth.claimable ? 'Available' : 'None'})`);
            console.log('');

            // Determine which token to claim (WETH is typically what's available)
            const serviceStatus = feeClaimService.getStatus();
            tokenToClaim = allFees.weth.claimable ? serviceStatus.wethAddress :
                          allFees.fathom.claimable ? serviceStatus.tokenAddress : null;

            if (!tokenToClaim) {
                console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                console.log('ℹ️  NO FEES AVAILABLE');
                console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
                console.log('No fees available to claim for either FATHOM or WETH');
                console.log('');
                process.exit(0);
            }

            const tokenName = tokenToClaim.toLowerCase() === serviceStatus.wethAddress.toLowerCase() ? 'WETH' : 'FATHOM';
            console.log(`Will claim ${tokenName} fees...`);
            console.log('');
        } catch (checkError) {
            console.warn('⚠️  Could not check available fees, proceeding with WETH (default)...');
            console.warn(`   Error: ${checkError.message}`);
            console.log('');
            // Default to WETH if check fails
            const serviceStatus = feeClaimService.getStatus();
            tokenToClaim = serviceStatus.wethAddress;
        }

        // Attempt to claim fees (default to WETH since that's typically what's available)
        console.log('Initiating fee claim...');
        const result = await feeClaimService.claimFees(tokenToClaim);

        if (result.success) {
            console.log('');
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log('✅ FEE CLAIM SUCCESSFUL');
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log(`Transaction Hash: ${result.txHash}`);
            console.log(`View on Basescan: https://basescan.org/tx/${result.txHash}`);
            console.log('');
            process.exit(0);
        } else {
            console.log('');
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log('❌ FEE CLAIM FAILED');
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log(`Error: ${result.error || 'Unknown error'}`);
            console.log('');
            process.exit(1);
        }

    } catch (error) {
        console.error('');
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.error('❌ SCRIPT ERROR');
        console.error('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.error(error.message);
        console.error('');
        if (error.stack) {
            console.error(error.stack);
        }
        process.exit(1);
    }
}

// Run the script
main();

