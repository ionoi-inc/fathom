const { ethers } = require("hardhat");
const readline = require("readline");

/**
 * Interactive one-time fee distribution test script
 *
 * Shows all stakers and their expected payouts before distributing
 * Distributes 0.003 WETH to staking contract (bypasses MCAP checks)
 *
 * Requirements:
 *   - FATHOM_EVM_PRIVATE_KEY in .env (owner wallet)
 *   - 0.003 WETH in owner wallet
 *   - ETH for gas
 *
 * Usage:
 *   npx hardhat run scripts/test-distribute-once.cjs --network base
 */

const STAKING_PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";
// $20 USD at ~$3000/ETH = ~0.00667 WETH
const DISTRIBUTION_AMOUNT = ethers.parseEther("0.00667"); // ~$20 USD

const STAKING_ABI = [
    "function distributeFeesWETH(uint256 amount) external",
    "function totalWeightedStake() external view returns (uint256)",
    "function stakerFeePercent() external view returns (uint256)",
    "function treasuryFeePercent() external view returns (uint256)",
    "function burnFeePercent() external view returns (uint256)",
    "function treasury() external view returns (address)",
    "function getStakeCount(address user) external view returns (uint256)",
    "function getStake(address user, uint256 stakeIndex) external view returns (uint256 amount, uint256 lockPeriod, uint256 unlockTime, uint256 multiplier, uint256 weightedAmount, uint256 pendingRewards)",
    "function feePerWeightedStake() external view returns (uint256)",
    "function owner() external view returns (address)"
];

const ERC20_ABI = [
    "function balanceOf(address account) external view returns (uint256)",
    "function approve(address spender, uint256 amount) external returns (bool)",
    "function allowance(address owner, address spender) external view returns (uint256)"
];

// Helper to create readline interface
function createInterface() {
    return readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });
}

// Helper to ask for confirmation
function askQuestion(rl, question) {
    return new Promise((resolve) => {
        rl.question(question, (answer) => {
            resolve(answer.trim().toLowerCase());
        });
    });
}

// Helper to delay between RPC calls
function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Get all stakers from Staked events - query in chunks for Alchemy free tier (10 block limit)
async function getAllStakers(provider, stakingAddress, deploymentBlock) {
    console.log("   Fetching all stakers from events (querying in 10-block chunks for Alchemy compatibility)...");

    // Staked event signature: Staked(address indexed user, uint256 indexed stakeIndex, ...)
    const stakedEventSignature = ethers.id("Staked(address,uint256,uint256,uint256,uint256,uint256)");

    const currentBlock = await provider.getBlockNumber();
    const fromBlock = deploymentBlock || Math.max(0, currentBlock - 1000); // Start from deployment or last 1000 blocks

    const stakerSet = new Set();
    const CHUNK_SIZE = 10; // Alchemy free tier limit

    try {
        // Query in 10-block chunks
        for (let startBlock = fromBlock; startBlock <= currentBlock; startBlock += CHUNK_SIZE) {
            const endBlock = Math.min(startBlock + CHUNK_SIZE - 1, currentBlock);

            try {
                await delay(1000); // 1 second between chunk queries
                const logs = await provider.getLogs({
                    address: stakingAddress,
                    topics: [stakedEventSignature],
                    fromBlock: startBlock,
                    toBlock: endBlock
                });

                logs.forEach(log => {
                    if (log.topics && log.topics[1]) {
                        const user = ethers.getAddress("0x" + log.topics[1].slice(26));
                        stakerSet.add(user);
                    }
                });

                if ((startBlock - fromBlock) % 100 === 0) {
                    console.log(`      Queried blocks ${startBlock}-${endBlock}... (found ${stakerSet.size} stakers so far)`);
                }
            } catch (chunkError) {
                // Skip this chunk if it fails
                console.warn(`      Warning: Could not query blocks ${startBlock}-${endBlock}, skipping...`);
                await delay(2000); // Wait longer before next chunk
            }
        }

        console.log(`   ✅ Finished querying events. Found ${stakerSet.size} unique staker(s)`);
        return Array.from(stakerSet);
    } catch (error) {
        console.warn(`   Warning: Could not fetch events: ${error.message}`);
        console.warn(`   Will try to find stakers by checking known addresses...`);
        return [];
    }
}

// Get all active stakes for a user
async function getUserStakes(staking, userAddress) {
    try {
        const stakeCount = await staking.getStakeCount(userAddress);
        const stakes = [];

        for (let i = 0; i < Number(stakeCount); i++) {
            await delay(2000); // 2 second delay between each stake fetch - be conservative
            try {
                const stake = await staking.getStake(userAddress, i);
                if (stake.amount > 0n) {
                    stakes.push({
                        index: i,
                        amount: stake.amount,
                        lockPeriod: stake.lockPeriod,
                        unlockTime: stake.unlockTime,
                        multiplier: stake.multiplier,
                        weightedAmount: stake.weightedAmount,
                        pendingRewards: stake.pendingRewards
                    });
                }
            } catch (stakeError) {
                // Skip this stake if it fails (might be unstaked)
                console.warn(`      Warning: Could not fetch stake ${i}: ${stakeError.message}`);
            }
        }

        return stakes;
    } catch (error) {
        console.warn(`   Warning: Could not fetch stakes for ${userAddress}: ${error.message}`);
        return [];
    }
}

// Calculate expected payout for a staker after distribution
function calculateExpectedPayout(weightedAmount, totalWeightedStake, toStakersAmount) {
    if (totalWeightedStake === 0n) return 0n;
    return (toStakersAmount * weightedAmount) / totalWeightedStake;
}

async function main() {
    const rl = createInterface();

    try {
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("🧪 INTERACTIVE FEE DISTRIBUTION TEST");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

        // Get owner wallet
        const privateKey = process.env.FATHOM_EVM_PRIVATE_KEY;
        if (!privateKey) {
            throw new Error("❌ FATHOM_EVM_PRIVATE_KEY not found in .env");
        }

        // Use Alchemy RPC if available, otherwise fallback to public RPC
        const alchemyKey = process.env.ALCHEMY_API_KEY;
        const rpcUrl = alchemyKey
            ? `https://base-mainnet.g.alchemy.com/v2/${alchemyKey}`
            : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

        if (alchemyKey) {
            console.log(`   RPC: Alchemy (with API key) ✅`);
        } else {
            console.warn(`   RPC: Public RPC (consider adding ALCHEMY_API_KEY to .env)`);
        }

        const provider = new ethers.JsonRpcProvider(rpcUrl);
        const ownerWallet = new ethers.Wallet(privateKey, provider);

        console.log("📋 Configuration:");
        console.log(`   Staking Contract: ${STAKING_PROXY}`);
        console.log(`   Owner Wallet: ${ownerWallet.address}`);
        console.log(`   Distribution Amount: ${ethers.formatEther(DISTRIBUTION_AMOUNT)} WETH\n`);

        // Initialize contracts
        const weth = new ethers.Contract(WETH_ADDRESS, ERC20_ABI, ownerWallet);
        const staking = new ethers.Contract(STAKING_PROXY, STAKING_ABI, provider); // Use provider for read-only
        const stakingWrite = new ethers.Contract(STAKING_PROXY, STAKING_ABI, ownerWallet); // Use wallet for writes

        // Verify ownership
        console.log("🔐 Verifying wallet permissions...");
        const contractOwner = await staking.owner();
        const isOwner = contractOwner.toLowerCase() === ownerWallet.address.toLowerCase();

        console.log(`   Contract Owner: ${contractOwner}`);
        console.log(`   Your Wallet: ${ownerWallet.address}`);
        console.log(`   Is Owner: ${isOwner ? "✅ YES" : "❌ NO"}\n`);

        if (!isOwner) {
            throw new Error(
                `❌ Wallet ${ownerWallet.address} is NOT the contract owner!\n` +
                `   Contract owner is: ${contractOwner}\n` +
                `   You need to use the owner wallet's private key in FATHOM_EVM_PRIVATE_KEY`
            );
        }

        // Check balances upfront
        console.log("💰 Checking wallet balances...");
        const wethBalance = await weth.balanceOf(ownerWallet.address);
        const ethBalance = await provider.getBalance(ownerWallet.address);

        console.log(`   WETH Balance: ${ethers.formatEther(wethBalance)} WETH`);
        console.log(`   ETH Balance: ${ethers.formatEther(ethBalance)} ETH\n`);

        if (wethBalance < DISTRIBUTION_AMOUNT) {
            throw new Error(
                `❌ Insufficient WETH! Need ${ethers.formatEther(DISTRIBUTION_AMOUNT)} WETH, ` +
                `have ${ethers.formatEther(wethBalance)} WETH\n` +
                `   Send WETH to: ${ownerWallet.address}`
            );
        }

        if (ethBalance < ethers.parseEther("0.001")) {
            console.warn(`⚠️  Low ETH balance (${ethers.formatEther(ethBalance)} ETH). May need more for gas.`);
            console.warn(`   Continuing anyway...\n`);
        }

        // Check allowance
        console.log("🔐 Checking WETH allowance...");
        const allowance = await weth.allowance(ownerWallet.address, STAKING_PROXY);
        console.log(`   Current Allowance: ${ethers.formatEther(allowance)} WETH`);

        if (allowance < DISTRIBUTION_AMOUNT) {
            console.log(`   ⚠️  Insufficient allowance. Will need to approve before distribution.\n`);
        } else {
            console.log(`   ✅ Sufficient allowance already set.\n`);
        }

        // Helper to retry RPC calls with delays - go SLOWLY to avoid rate limits
        async function retryCall(fn, maxRetries = 3, delayMs = 2000) {
            for (let i = 0; i < maxRetries; i++) {
                try {
                    await delay(2000); // 2 second delay before each call - be conservative
                    return await fn();
                } catch (error) {
                    const isRateLimit = error.message?.includes('429') ||
                                      error.message?.includes('rate limit') ||
                                      error.message?.includes('Too Many Requests') ||
                                      error.code === 'CALL_EXCEPTION' ||
                                      error.code === -32016;

                    if (i < maxRetries - 1 && isRateLimit) {
                        console.log(`   ⚠️  RPC call failed (attempt ${i + 1}/${maxRetries}), waiting ${delayMs/1000}s...`);
                        await delay(delayMs * 2); // Wait even longer on retry
                        continue;
                    }

                    // Last attempt or non-rate-limit error
                    if (i === maxRetries - 1) {
                        console.error(`   ❌ RPC call failed after ${maxRetries} attempts: ${error.message}`);
                        if (error.code === 'CALL_EXCEPTION') {
                            console.error(`   💡 This might be an RPC issue. Check:`);
                            console.error(`      1. ALCHEMY_API_KEY is set in .env`);
                            console.error(`      2. Contract address is correct: ${STAKING_PROXY}`);
                            console.error(`      3. Wait a few minutes and try again`);
                        }
                    }
                    throw error;
                }
            }
        }

        // Check contract state
        console.log("📊 Checking staking contract state...");
        const totalWeightedStake = await retryCall(() => staking.totalWeightedStake());
        const stakerPercent = await retryCall(() => staking.stakerFeePercent());
        const treasuryPercent = await retryCall(() => staking.treasuryFeePercent());
        const burnPercent = await retryCall(() => staking.burnFeePercent());
        const treasuryAddress = await retryCall(() => staking.treasury());
        const currentFeePerWeightedStake = await retryCall(() => staking.feePerWeightedStake());

        console.log(`   Total Weighted Stake: ${ethers.formatEther(totalWeightedStake)} FTHM`);
        console.log(`   Fee Split: ${Number(stakerPercent) / 100}% Stakers / ${Number(treasuryPercent) / 100}% Treasury / ${Number(burnPercent) / 100}% Burn`);
        console.log(`   Treasury Address: ${treasuryAddress}\n`);

        if (totalWeightedStake === 0n) {
            console.warn("⚠️  No active stakers! Fees will still be distributed but no one can claim them.\n");
            if (process.env.NON_INTERACTIVE !== 'true') {
                const confirm = await askQuestion(rl, "Continue anyway? (yes/no): ");
                if (confirm !== 'yes' && confirm !== 'y') {
                    console.log("❌ Cancelled by user\n");
                    rl.close();
                    return;
                }
            } else {
                console.log("   Auto-confirming (NON_INTERACTIVE=true)\n");
            }
        }

        // Calculate expected splits
        const toStakers = (DISTRIBUTION_AMOUNT * stakerPercent) / 10000n;
        const toTreasury = (DISTRIBUTION_AMOUNT * treasuryPercent) / 10000n;
        const toBurn = DISTRIBUTION_AMOUNT - toStakers - toTreasury;

        // Note: The contract doesn't have a function to enumerate all stakers
        // We know there are stakers because totalWeightedStake > 0
        // The contract will distribute correctly based on each staker's weighted stake
        console.log("\n👥 Staker Information:");
        console.log(`   Total Weighted Stake: ${ethers.formatEther(totalWeightedStake)} FTHM`);
        console.log(`   This means there are active stakers who will receive rewards proportionally.\n`);
        console.log(`   Note: Individual staker addresses are not enumerable from the contract.`);
        console.log(`   Each staker's payout is calculated as: (their_weighted_stake / total_weighted_stake) * staker_portion\n`);

        // Display preview
        console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("📋 DISTRIBUTION PREVIEW");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

        console.log(`💰 Total Distribution: ${ethers.formatEther(DISTRIBUTION_AMOUNT)} WETH\n`);
        console.log(`📊 Split Breakdown:`);
        console.log(`   To Stakers: ${ethers.formatEther(toStakers)} WETH (${Number(stakerPercent) / 100}%)`);
        console.log(`     → Will be distributed proportionally based on each staker's weighted stake`);
        console.log(`     → Formula: (staker_weighted_stake / ${ethers.formatEther(totalWeightedStake)} FTHM) * ${ethers.formatEther(toStakers)} WETH`);
        console.log(`   To Treasury: ${ethers.formatEther(toTreasury)} WETH (${Number(treasuryPercent) / 100}%)`);
        console.log(`   To Burn: ${ethers.formatEther(toBurn)} WETH (${Number(burnPercent) / 100}%)\n`);

        console.log(`✅ Active Stakers: Yes (${ethers.formatEther(totalWeightedStake)} FTHM total weighted stake)`);
        console.log(`   All active stakers will be able to claim their proportional share after distribution.\n`);

        // Ask for confirmation
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        if (process.env.NON_INTERACTIVE === 'true') {
            console.log("\n✅ Auto-proceeding (NON_INTERACTIVE=true)\n");
        } else {
            const confirm = await askQuestion(rl, "\n❓ Proceed with distribution? (yes/no): ");
            if (confirm !== 'yes' && confirm !== 'y') {
                console.log("\n❌ Distribution cancelled by user\n");
                rl.close();
                return;
            }
        }
        rl.close();

        // Approve if needed (recheck allowance)
        const currentAllowance = await retryCall(() => weth.allowance(ownerWallet.address, STAKING_PROXY));
        if (currentAllowance < DISTRIBUTION_AMOUNT) {
            console.log("\n🔐 Approving staking contract...");
            const approveTx = await weth.approve(STAKING_PROXY, DISTRIBUTION_AMOUNT);
            console.log(`   ⏳ Approval transaction: ${approveTx.hash}`);
            console.log(`   Waiting for confirmation...`);
            const approveReceipt = await approveTx.wait();
            console.log(`   ✅ Approved in block ${approveReceipt.blockNumber}!\n`);

            // Wait a bit after approval to ensure state is updated
            await delay(2000);

            // Verify allowance was set
            const newAllowance = await retryCall(() => weth.allowance(ownerWallet.address, STAKING_PROXY));
            console.log(`   Verified allowance: ${ethers.formatEther(newAllowance)} WETH\n`);
        } else {
            console.log("\n✅ WETH already approved, proceeding...\n");
        }

        // Get balances before distribution
        console.log("📈 Getting balances before distribution...");
        const treasuryBefore = await retryCall(() => weth.balanceOf(treasuryAddress));
        const burnBefore = await retryCall(() => weth.balanceOf("0x000000000000000000000000000000000000dEaD"));
        const stakingBefore = await retryCall(() => weth.balanceOf(STAKING_PROXY));

        // Verify we have enough WETH
        const walletWethBalance = await retryCall(() => weth.balanceOf(ownerWallet.address));
        console.log(`   Your WETH balance: ${ethers.formatEther(walletWethBalance)} WETH`);
        if (walletWethBalance < DISTRIBUTION_AMOUNT) {
            throw new Error(`Insufficient WETH balance! Have ${ethers.formatEther(walletWethBalance)}, need ${ethers.formatEther(DISTRIBUTION_AMOUNT)}`);
        }

        // Distribute with better error handling
        let distributeTx;
        let receipt;

        console.log("🚀 Distributing fees...");
        try {
            // First try to estimate gas to see if it would revert
            console.log(`   Estimating gas...`);
            try {
                const gasEstimate = await stakingWrite.distributeFeesWETH.estimateGas(DISTRIBUTION_AMOUNT);
                console.log(`   ✅ Gas estimate: ${gasEstimate.toString()}\n`);
            } catch (estimateError) {
                console.error(`   ❌ Gas estimation failed: ${estimateError.message}`);
                if (estimateError.data) {
                    console.error(`   Revert data: ${estimateError.data}`);
                }
                throw new Error(`Transaction would revert: ${estimateError.message}`);
            }

            // Send transaction with explicit gas limit
            distributeTx = await stakingWrite.distributeFeesWETH(DISTRIBUTION_AMOUNT, {
                gasLimit: 500000 // Set explicit gas limit
            });
            console.log(`   ⏳ Transaction: ${distributeTx.hash}`);
            console.log(`   Waiting for confirmation...`);
            receipt = await distributeTx.wait();
            console.log(`   ✅ Confirmed in block ${receipt.blockNumber}!\n`);
        } catch (error) {
            // Try to decode revert reason
            if (error.data || error.reason) {
                console.error(`   ❌ Transaction reverted: ${error.reason || error.data}`);
            } else if (error.message) {
                console.error(`   ❌ Error: ${error.message}`);

                // Check for common issues
                if (error.message.includes('insufficient')) {
                    console.error(`   💡 Check: Do you have enough WETH in your wallet?`);
                }
                if (error.message.includes('allowance')) {
                    console.error(`   💡 Check: Was the approval transaction confirmed?`);
                }
                if (error.message.includes('No stakers')) {
                    console.error(`   💡 Check: Are there active stakers in the contract?`);
                }
            }
            throw error;
        }

        // Verify distribution and show recipients
        console.log("✅ Verifying distribution and checking recipients...");
        await delay(2000); // Wait for state to update

        const treasuryAfter = await retryCall(() => weth.balanceOf(treasuryAddress));
        const burnAfter = await retryCall(() => weth.balanceOf("0x000000000000000000000000000000000000dEaD"));
        const stakingAfter = await retryCall(() => weth.balanceOf(STAKING_PROXY));

        const treasuryReceived = treasuryAfter - treasuryBefore;
        const burnReceived = burnAfter - burnBefore;
        const stakingReceived = stakingAfter - stakingBefore;

        console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("💰 FUNDS DISTRIBUTED TO:");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

        console.log(`1️⃣  TREASURY (Direct Transfer):`);
        console.log(`   Address: ${treasuryAddress}`);
        console.log(`   Amount: ${ethers.formatEther(treasuryReceived)} WETH`);
        console.log(`   ✅ Sent directly to treasury wallet\n`);

        console.log(`2️⃣  BURN ADDRESS (Direct Transfer):`);
        console.log(`   Address: 0x000000000000000000000000000000000000dEaD`);
        console.log(`   Amount: ${ethers.formatEther(burnReceived)} WETH`);
        console.log(`   ✅ Sent directly to burn address (permanently removed)\n`);

        console.log(`3️⃣  STAKERS (Allocated in Contract):`);
        console.log(`   Contract: ${STAKING_PROXY}`);
        console.log(`   Amount Allocated: ${ethers.formatEther(stakingReceived)} WETH`);
        console.log(`   Total Weighted Stake: ${ethers.formatEther(totalWeightedStake)} FTHM`);
        console.log(`   ✅ Allocated proportionally - stakers can claim using:`);
        console.log(`      - claimAllFees() - claims all pending rewards`);
        console.log(`      - claimFees(stakeIndex) - claims for specific stake`);
        console.log(`   Each staker's share = (their_weighted_stake / ${ethers.formatEther(totalWeightedStake)} FTHM) * ${ethers.formatEther(stakingReceived)} WETH\n`);

        // Summary
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("✅ DISTRIBUTION COMPLETE!");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
        console.log(`📋 Summary:`);
        console.log(`   Total Distributed: ${ethers.formatEther(DISTRIBUTION_AMOUNT)} WETH`);
        console.log(`   To Stakers: ${ethers.formatEther(stakingReceived)} WETH (claimable by stakers)`);
        console.log(`   To Treasury: ${ethers.formatEther(treasuryReceived)} WETH`);
        console.log(`   To Burn: ${ethers.formatEther(burnReceived)} WETH`);

        if (distributeTx && receipt) {
            console.log(`   Transaction: ${distributeTx.hash}`);
            console.log(`   Block: ${receipt.blockNumber}\n`);
        } else {
            console.log(`   Transaction completed\n`);
        }

        console.log(`💡 Stakers can now claim their rewards using claimFees() or claimAllFees()`);
    } catch (error) {
        rl.close();
        throw error;
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Distribution failed:", error.message);
        if (error.message.includes("insufficient funds")) {
            console.error("\n💡 Make sure you have:");
            console.error("   1. 0.003 WETH in owner wallet");
            console.error("   2. ETH for gas fees");
            console.error(`   3. Owner wallet: ${process.env.FATHOM_EVM_PRIVATE_KEY ? "Set" : "Missing from .env"}`);
        }
        process.exit(1);
    });
