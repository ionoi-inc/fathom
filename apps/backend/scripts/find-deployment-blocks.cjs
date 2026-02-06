const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Find Deployment Blocks for Key Contracts/Wallets
 *
 * This script finds the actual deployment blocks for:
 * - Staking Contract
 * - RETAKE Wallet first transaction
 * - Other key addresses
 *
 * Outputs to: deployment-blocks.json
 */

const STAKING_PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const RETAKE_WALLET = process.env.RETAKE_WALLET_ADDRESS || "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89";
const FATHOM_WALLET = process.env.FATHOM_EVM_ADDRESS || "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";
const CLANKER_FEE_LOCKER = "0xF3622742b1E446D92e45E22923Ef11C2fcD55D68";

const OUTPUT_FILE = path.join(process.cwd(), "deployment-blocks.json");

// Check if deployment blocks already exist and are valid
function loadExistingDeploymentBlocks() {
    if (fs.existsSync(OUTPUT_FILE)) {
        try {
            const existing = JSON.parse(fs.readFileSync(OUTPUT_FILE, 'utf-8'));
            // Check if it has valid data (has minimumBlock and addresses)
            if (existing.minimumBlock && existing.addresses) {
                console.log(`✅ Found existing deployment blocks file`);
                console.log(`   Minimum Block: ${existing.minimumBlock}`);
                console.log(`   Staking: Block ${existing.addresses?.stakingContract?.deployment?.block || 'unknown'}`);
                console.log(`   RETAKE: Block ${existing.addresses?.retakeWallet?.firstTransaction?.block || 'unknown'}`);
                console.log(`\n💡 To re-run, delete ${OUTPUT_FILE} first\n`);
                return existing;
            }
        } catch (error) {
            console.warn(`⚠️  Error reading existing deployment blocks: ${error.message}`);
        }
    }
    return null;
}

async function findContractDeploymentBlock(provider, contractAddress) {
    console.log(`\n🔍 Finding deployment block for ${contractAddress}...`);

    try {
        // Get contract code - if it has code, it's deployed
        const code = await provider.getCode(contractAddress);
        if (!code || code === "0x") {
            console.log(`   ⚠️  No code at address (not a contract or not deployed)`);
            return null;
        }

        // Try to get creation transaction from Basescan-style trace
        // For now, we'll use a binary search approach
        const currentBlock = await provider.getBlockNumber();
        let startBlock = 20000000; // Approximate Base mainnet start
        let endBlock = currentBlock;
        let deploymentBlock = null;

        console.log(`   Searching blocks ${startBlock} to ${endBlock}...`);

        // Binary search for when contract first appeared
        while (startBlock <= endBlock) {
            const midBlock = Math.floor((startBlock + endBlock) / 2);

            try {
                const codeAtMid = await provider.getCode(contractAddress, midBlock);

                if (codeAtMid && codeAtMid !== "0x") {
                    // Contract exists at this block, search earlier
                    deploymentBlock = midBlock;
                    endBlock = midBlock - 1;
                } else {
                    // Contract doesn't exist yet, search later
                    startBlock = midBlock + 1;
                }

                // Small delay to avoid rate limits
                await new Promise(resolve => setTimeout(resolve, 100));
            } catch (error) {
                console.error(`   ⚠️  Error checking block ${midBlock}: ${error.message}`);
                break;
            }
        }

        if (deploymentBlock) {
            const block = await provider.getBlock(deploymentBlock);
            console.log(`   ✅ Deployment block found: ${deploymentBlock}`);
            console.log(`   📅 Deployment timestamp: ${new Date(block.timestamp * 1000).toISOString()}`);
            return {
                block: deploymentBlock,
                timestamp: block.timestamp * 1000,
                timestampISO: new Date(block.timestamp * 1000).toISOString()
            };
        }

        console.log(`   ⚠️  Could not determine exact deployment block`);
        return null;
    } catch (error) {
        console.error(`   ❌ Error finding deployment block: ${error.message}`);
        return null;
    }
}

async function findFirstTransaction(provider, address) {
    console.log(`\n🔍 Finding first transaction for ${address}...`);

    try {
        // Check if it's a contract (has code) or EOA (wallet)
        const code = await provider.getCode(address);
        const isContract = code && code !== "0x";

        if (isContract) {
            // For contracts, find deployment block
            return await findContractDeploymentBlock(provider, address);
        }

        // For EOA, find first transaction (receives or sends)
        // We'll search backwards from current block
        const currentBlock = await provider.getBlockNumber();
        let searchStart = Math.max(20000000, currentBlock - 100000); // Last 100k blocks or from block 20M

        console.log(`   Searching for first transaction from block ${searchStart}...`);

        // For wallets, we need to check transaction history
        // Since we can't easily query all transactions, we'll use an approximation
        // by checking if address received any ETH/WETH in recent blocks

        // Check WETH transfers TO this address
        const weth = new ethers.Contract(
            WETH_ADDRESS,
            ["event Transfer(address indexed from, address indexed to, uint256 value)"],
            provider
        );

        const transferFilter = weth.filters.Transfer(null, address);
        const transfers = await weth.queryFilter(transferFilter, searchStart, currentBlock);

        if (transfers.length > 0) {
            // Sort by block number, get earliest
            const earliestTransfer = transfers.sort((a, b) => a.blockNumber - b.blockNumber)[0];
            const block = await provider.getBlock(earliestTransfer.blockNumber);

            console.log(`   ✅ First WETH transfer found at block ${earliestTransfer.blockNumber}`);
            console.log(`   📅 Timestamp: ${new Date(block.timestamp * 1000).toISOString()}`);

            return {
                block: earliestTransfer.blockNumber,
                timestamp: block.timestamp * 1000,
                timestampISO: new Date(block.timestamp * 1000).toISOString(),
                type: 'first_weth_transfer'
            };
        }

        // Fallback: approximate from when we know it was active
        // Use block 22000000 as approximation (from investigate-fees-blockchain.cjs)
        console.log(`   ⚠️  No transfers found, using approximation block 22000000`);
        const approxBlock = await provider.getBlock(22000000).catch(() => null);

        return {
            block: 22000000,
            timestamp: approxBlock ? approxBlock.timestamp * 1000 : Date.now() - (365 * 24 * 60 * 60 * 1000),
            timestampISO: approxBlock ? new Date(approxBlock.timestamp * 1000).toISOString() : new Date().toISOString(),
            type: 'approximation',
            note: 'Using approximate block 22000000 (may need manual verification)'
        };
    } catch (error) {
        console.error(`   ❌ Error finding first transaction: ${error.message}`);
        return null;
    }
}

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 FINDING DEPLOYMENT BLOCKS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Check if deployment blocks already exist
    const existing = loadExistingDeploymentBlocks();
    if (existing) {
        console.log("✅ Using existing deployment blocks (skipping RPC queries to save credits)");
        console.log(`\n📊 Existing Deployment Blocks:`);
        console.log(`   Minimum Block: ${existing.minimumBlock}`);
        console.log(`   Staking Contract: Block ${existing.addresses?.stakingContract?.deployment?.block || 'unknown'}`);
        console.log(`   RETAKE Wallet: Block ${existing.addresses?.retakeWallet?.firstTransaction?.block || 'unknown'}`);
        console.log(`   Fathom Wallet: Block ${existing.addresses?.fathomWallet?.firstTransaction?.block || 'unknown'}`);
        console.log(`   Clanker Fee Locker: Block ${existing.addresses?.clankerFeeLocker?.deployment?.block || 'unknown'}\n`);
        process.exit(0);
    }

    console.log("🔍 Deployment blocks not found, querying blockchain...\n");

    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const currentBlock = await provider.getBlockNumber();

    console.log(`📦 Current Block: ${currentBlock}`);
    console.log(`🌐 RPC: ${rpcUrl.replace(/\/v2\/[^\/]+/, '/v2/***')}\n`);

    const results = {
        timestamp: new Date().toISOString(),
        currentBlock,
        addresses: {}
    };

    // 1. Staking Contract
    const stakingDeployment = await findContractDeploymentBlock(provider, STAKING_PROXY);
    results.addresses.stakingContract = {
        address: STAKING_PROXY,
        deployment: stakingDeployment || { block: 22000000, note: 'Approximation - manual verification needed' }
    };

    // 2. RETAKE Wallet
    const retakeFirstTx = await findFirstTransaction(provider, RETAKE_WALLET);
    results.addresses.retakeWallet = {
        address: RETAKE_WALLET,
        firstTransaction: retakeFirstTx || { block: 22000000, note: 'Approximation - manual verification needed' }
    };

    // 3. Fathom Wallet
    const fathomFirstTx = await findFirstTransaction(provider, FATHOM_WALLET);
    results.addresses.fathomWallet = {
        address: FATHOM_WALLET,
        firstTransaction: fathomFirstTx || { block: 22000000, note: 'Approximation - manual verification needed' }
    };

    // 4. Clanker Fee Locker (if it's a contract)
    const feeLockerDeployment = await findContractDeploymentBlock(provider, CLANKER_FEE_LOCKER);
    results.addresses.clankerFeeLocker = {
        address: CLANKER_FEE_LOCKER,
        deployment: feeLockerDeployment || { block: 22000000, note: 'Approximation - manual verification needed' }
    };

    // Calculate minimum block (earliest of all)
    const allBlocks = [
        results.addresses.stakingContract.deployment?.block,
        results.addresses.retakeWallet.firstTransaction?.block,
        results.addresses.fathomWallet.firstTransaction?.block,
        results.addresses.clankerFeeLocker.deployment?.block
    ].filter(Boolean);

    results.minimumBlock = Math.min(...allBlocks) || 22000000;

    // Save results
    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(results, null, 2));

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📊 RESULTS SUMMARY");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    console.log(`Staking Contract: Block ${results.addresses.stakingContract.deployment?.block || 'unknown'}`);
    console.log(`RETAKE Wallet: Block ${results.addresses.retakeWallet.firstTransaction?.block || 'unknown'}`);
    console.log(`Fathom Wallet: Block ${results.addresses.fathomWallet.firstTransaction?.block || 'unknown'}`);
    console.log(`Clanker Fee Locker: Block ${results.addresses.clankerFeeLocker.deployment?.block || 'unknown'}`);
    console.log(`\n📌 Minimum Block (use for backfill): ${results.minimumBlock}`);
    console.log(`\n✅ Results saved to: ${OUTPUT_FILE}\n`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Error:", error.message);
        console.error(error.stack);
        process.exit(1);
    });
