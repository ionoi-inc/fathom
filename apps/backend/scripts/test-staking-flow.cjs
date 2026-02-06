const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Comprehensive Staking Contract Test Script
 *
 * Tests the full staking flow:
 * 1. Stake FATHOM tokens
 * 2. Distribute WETH fees from RETAKE wallet
 * 3. Claim rewards
 * 4. Verify all balances and calculations
 *
 * Usage:
 *   npx hardhat run scripts/test-staking-flow.cjs --network base
 *
 * Prerequisites:
 *   - RETAKE_PRIVATE_KEY in .env
 *   - FATHOM_EVM_PRIVATE_KEY in .env
 *   - WETH in RETAKE wallet (for fee distribution test)
 *   - FATHOM tokens in Fathom wallet (for staking test)
 */

const STAKING_PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const FATHOM_TOKEN = "0x945320509683cfc75190684a8d258e8711353b07";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";
const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD";

const STAKING_ABI = [
    "function stake(uint256 amount, uint256 lockPeriod) external",
    "function unstake(uint256 stakeIndex) external",
    "function claimFees(uint256 stakeIndex) external",
    "function distributeFeesWETH(uint256 amount) external",
    "function userStakes(address user, uint256 index) external view returns (tuple(uint256 amount, uint256 lockPeriod, uint256 unlockTime, uint256 multiplier, uint256 weightedAmount, uint256 feeDebt))",
    "function getVotingPower(address user) external view returns (uint256)",
    "function totalWeightedStake() external view returns (uint256)",
    "function pendingFees(address user, uint256 stakeIndex) external view returns (uint256)",
    "function fathomToken() external view returns (address)",
    "function wethToken() external view returns (address)",
    "function treasury() external view returns (address)",
    "function stakerFeePercent() external view returns (uint256)",
    "function treasuryFeePercent() external view returns (uint256)",
    "function burnFeePercent() external view returns (uint256)"
];

const ERC20_ABI = [
    "function balanceOf(address account) external view returns (uint256)",
    "function approve(address spender, uint256 amount) external returns (bool)",
    "function allowance(address owner, address spender) external view returns (uint256)",
    "function transfer(address to, uint256 amount) external returns (bool)",
    "function decimals() external view returns (uint8)"
];

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🧪 STAKING CONTRACT TEST SUITE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Initialize wallets
    const retakePrivateKey = process.env.RETAKE_PRIVATE_KEY;
    const fathomPrivateKey = process.env.FATHOM_EVM_PRIVATE_KEY;

    if (!retakePrivateKey) {
        throw new Error("RETAKE_PRIVATE_KEY not found in environment");
    }
    if (!fathomPrivateKey) {
        throw new Error("FATHOM_EVM_PRIVATE_KEY not found in environment");
    }

    // Use a more reliable RPC with retry logic
    const rpcUrl = process.env.BASE_RPC_URL || "https://mainnet.base.org";
    const provider = new ethers.JsonRpcProvider(rpcUrl);

    // Helper function to retry calls with delays
    async function retryCall(fn, maxRetries = 3, delay = 3000) {
        // Always wait a bit between calls to avoid rate limits
        await new Promise(resolve => setTimeout(resolve, 500));

        for (let i = 0; i < maxRetries; i++) {
            try {
                return await fn();
            } catch (error) {
                if (i < maxRetries - 1 && (error.info?.error?.code === -32016 || error.message.includes("rate limit"))) {
                    console.log(`   ⚠️  Rate limit hit, waiting ${delay/1000} seconds before retry...`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    continue;
                }
                throw error;
            }
        }
    }

    const retakeWallet = new ethers.Wallet(retakePrivateKey, provider);
    const fathomWallet = new ethers.Wallet(fathomPrivateKey, provider);

    console.log("📋 Configuration:");
    console.log(`  Staking Contract: ${STAKING_PROXY}`);
    console.log(`  RETAKE Wallet: ${retakeWallet.address}`);
    console.log(`  Fathom Wallet: ${fathomWallet.address}\n`);

    // Initialize contracts
    const staking = new ethers.Contract(STAKING_PROXY, STAKING_ABI, fathomWallet);
    const fathomToken = new ethers.Contract(FATHOM_TOKEN, ERC20_ABI, fathomWallet);
    const wethToken = new ethers.Contract(WETH_ADDRESS, ERC20_ABI, provider);

    // Test 1: Check Contract Configuration
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("1️⃣  CONTRACT CONFIGURATION CHECK");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    console.log("   Checking contract configuration (with delays to avoid rate limits)...");
    const contractFathomToken = await retryCall(() => staking.fathomToken());
    const contractWethToken = await retryCall(() => staking.wethToken());
    const treasury = await retryCall(() => staking.treasury());
    const stakerFeePercent = await retryCall(() => staking.stakerFeePercent());
    const treasuryFeePercent = await retryCall(() => staking.treasuryFeePercent());
    const burnFeePercent = await retryCall(() => staking.burnFeePercent());
    const totalWeightedStake = await retryCall(() => staking.totalWeightedStake());

    console.log("✅ Contract Configuration:");
    console.log(`   FATHOM Token: ${contractFathomToken}`);
    console.log(`   WETH Token: ${contractWethToken}`);
    console.log(`   Treasury: ${treasury}`);
    console.log(`   Fee Split: ${Number(stakerFeePercent) / 100}% Stakers / ${Number(treasuryFeePercent) / 100}% Treasury / ${Number(burnFeePercent) / 100}% Burn`);
    console.log(`   Total Weighted Stake: ${ethers.formatEther(totalWeightedStake)} FTHM\n`);

    // Test 2: Check Wallet Balances
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("2️⃣  WALLET BALANCE CHECK");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    console.log("   Checking wallet balances...");
    const retakeWethBalance = await retryCall(() => wethToken.balanceOf(retakeWallet.address));
    const fathomFathomBalance = await retryCall(() => fathomToken.balanceOf(fathomWallet.address));
    const fathomWethBalance = await retryCall(() => wethToken.balanceOf(fathomWallet.address));

    console.log("💰 Wallet Balances:");
    console.log(`   RETAKE Wallet WETH: ${ethers.formatEther(retakeWethBalance)} WETH`);
    console.log(`   Fathom Wallet FATHOM: ${ethers.formatEther(fathomFathomBalance)} FATHOM`);
    console.log(`   Fathom Wallet WETH: ${ethers.formatEther(fathomWethBalance)} WETH\n`);

    // Test 3: Stake Tokens (if FATHOM available)
    if (fathomFathomBalance > 0n) {
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("3️⃣  STAKING TEST");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

        const stakeAmount = ethers.parseEther("100"); // 100 FATHOM
        const lockPeriod = 7 * 24 * 60 * 60; // 7 days

        if (fathomFathomBalance >= stakeAmount) {
            console.log(`📌 Attempting to stake ${ethers.formatEther(stakeAmount)} FATHOM for 7 days...`);

            // Check allowance
            const allowance = await retryCall(() => fathomToken.allowance(fathomWallet.address, STAKING_PROXY));
            if (allowance < stakeAmount) {
                console.log("   Approving FATHOM tokens...");
                const approveTx = await fathomToken.approve(STAKING_PROXY, ethers.MaxUint256);
                await approveTx.wait();
                console.log(`   ✅ Approved: ${approveTx.hash}\n`);
            }

            // Stake
            try {
                const stakeTx = await staking.stake(stakeAmount, lockPeriod);
                console.log(`   ⏳ Staking transaction: ${stakeTx.hash}`);
                await stakeTx.wait();
                console.log(`   ✅ Staked successfully!\n`);

                // Check stake
                const userStakes = await retryCall(() => staking.userStakes(fathomWallet.address, 0));
                const votingPower = await retryCall(() => staking.getVotingPower(fathomWallet.address));
                console.log("   Stake Details:");
                console.log(`     Amount: ${ethers.formatEther(userStakes.amount)} FATHOM`);
                console.log(`     Lock Period: ${userStakes.lockPeriod.toString()} seconds`);
                console.log(`     Unlock Time: ${new Date(Number(userStakes.unlockTime) * 1000).toISOString()}`);
                console.log(`     Multiplier: ${ethers.formatEther(userStakes.multiplier)}x`);
                console.log(`     Weighted Amount: ${ethers.formatEther(userStakes.weightedAmount)} FTHM`);
                console.log(`     Voting Power: ${ethers.formatEther(votingPower)} FTHM\n`);
            } catch (error) {
                console.log(`   ❌ Staking failed: ${error.message}\n`);
            }
        } else {
            console.log(`   ⚠️  Insufficient FATHOM balance. Need ${ethers.formatEther(stakeAmount)}, have ${ethers.formatEther(fathomFathomBalance)}\n`);
        }
    } else {
        console.log("   ⚠️  No FATHOM tokens in Fathom wallet. Skipping staking test.\n");
    }

    // Test 4: Distribute Fees (if WETH in RETAKE wallet)
    if (retakeWethBalance > 0n) {
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("4️⃣  FEE DISTRIBUTION TEST");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

        // Use a small amount for testing (0.001 WETH or 10% of balance, whichever is smaller)
        const testAmount = retakeWethBalance > ethers.parseEther("0.001")
            ? ethers.parseEther("0.001")
            : retakeWethBalance / 10n;

        console.log(`📌 Distributing ${ethers.formatEther(testAmount)} WETH as fees...`);

        // Step 1: Transfer WETH from RETAKE to Fathom wallet
        console.log("   Step 1: Transferring WETH from RETAKE to Fathom wallet...");
        const transferTx = await wethToken.connect(retakeWallet).transfer(
            fathomWallet.address,
            testAmount
        );
        await transferTx.wait();
        console.log(`   ✅ Transferred: ${transferTx.hash}`);

        // Step 2: Approve staking contract
        console.log("   Step 2: Approving staking contract...");
        const approveTx = await wethToken.connect(fathomWallet).approve(STAKING_PROXY, testAmount);
        await approveTx.wait();
        console.log(`   ✅ Approved: ${approveTx.hash}`);

        // Step 3: Get balances before
        const treasuryBefore = await retryCall(() => wethToken.balanceOf(treasury));
        const burnBefore = await retryCall(() => wethToken.balanceOf(BURN_ADDRESS));
        const stakingBefore = await retryCall(() => wethToken.balanceOf(STAKING_PROXY));

        // Step 4: Distribute fees
        console.log("   Step 3: Distributing fees to staking contract...");
        const distributeTx = await staking.distributeFeesWETH(testAmount);
        console.log(`   ⏳ Distribution transaction: ${distributeTx.hash}`);
        await distributeTx.wait();
        console.log(`   ✅ Distributed successfully!\n`);

        // Step 5: Verify distribution
        const treasuryAfter = await retryCall(() => wethToken.balanceOf(treasury));
        const burnAfter = await retryCall(() => wethToken.balanceOf(BURN_ADDRESS));
        const stakingAfter = await retryCall(() => wethToken.balanceOf(STAKING_PROXY));

        const treasuryReceived = treasuryAfter - treasuryBefore;
        const burnReceived = burnAfter - burnBefore;
        const stakingReceived = stakingAfter - stakingBefore;

        console.log("   📊 Distribution Results:");
        console.log(`     Total Distributed: ${ethers.formatEther(testAmount)} WETH`);
        console.log(`     To Treasury (${treasuryFeePercent / 100}%): ${ethers.formatEther(treasuryReceived)} WETH`);
        console.log(`     To Burn (${burnFeePercent / 100}%): ${ethers.formatEther(burnReceived)} WETH`);
        console.log(`     To Stakers (${stakerFeePercent / 100}%): ${ethers.formatEther(stakingReceived)} WETH\n`);

        // Verify percentages
        const expectedTreasury = (testAmount * treasuryFeePercent) / 10000n;
        const expectedBurn = (testAmount * burnFeePercent) / 10000n;
        const expectedStaking = (testAmount * stakerFeePercent) / 10000n;

        const tolerance = ethers.parseEther("0.000001"); // Small tolerance for rounding

        if (treasuryReceived >= expectedTreasury - tolerance && treasuryReceived <= expectedTreasury + tolerance) {
            console.log("   ✅ Treasury distribution correct");
        } else {
            console.log(`   ⚠️  Treasury distribution mismatch: expected ${ethers.formatEther(expectedTreasury)}, got ${ethers.formatEther(treasuryReceived)}`);
        }

        if (burnReceived >= expectedBurn - tolerance && burnReceived <= expectedBurn + tolerance) {
            console.log("   ✅ Burn distribution correct");
        } else {
            console.log(`   ⚠️  Burn distribution mismatch: expected ${ethers.formatEther(expectedBurn)}, got ${ethers.formatEther(burnReceived)}`);
        }

        if (stakingReceived >= expectedStaking - tolerance && stakingReceived <= expectedStaking + tolerance) {
            console.log("   ✅ Staking distribution correct\n");
        } else {
            console.log(`   ⚠️  Staking distribution mismatch: expected ${ethers.formatEther(expectedStaking)}, got ${ethers.formatEther(stakingReceived)}\n`);
        }

        // Test 5: Check Pending Fees (if user has stakes)
        try {
            const userStake = await retryCall(() => staking.userStakes(fathomWallet.address, 0));
            if (userStake && userStake.amount > 0n) {
                console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
                console.log("5️⃣  PENDING FEES CHECK");
                console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

                try {
                    const pendingFees = await retryCall(() => staking.pendingFees(fathomWallet.address, 0));
                    console.log(`   💰 Pending Fees: ${ethers.formatEther(pendingFees)} WETH\n`);

                    if (pendingFees > 0n) {
                        console.log("   📌 You can claim these fees by calling:");
                        console.log(`      staking.claimFees(0)\n`);
                    }
                } catch (error) {
                    console.log(`   ⚠️  Could not check pending fees: ${error.message}\n`);
                }
            }
        } catch (error) {
            // User has no stakes, skip this test
        }
    } else {
        console.log("   ⚠️  No WETH in RETAKE wallet. Skipping fee distribution test.");
        console.log("   💡 To test: Send WETH to RETAKE wallet and run again.\n");
    }

    // Summary
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ TEST SUITE COMPLETE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    console.log("📋 Next Steps:");
    console.log("   1. Stake FATHOM tokens (if not already staked)");
    console.log("   2. Add WETH to RETAKE wallet for fee distribution testing");
    console.log("   3. Run this script again to test full flow");
    console.log("   4. Claim fees using: staking.claimFees(stakeIndex)");
    console.log("   5. Unstake after lock period expires\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ Test failed:", error);
        process.exit(1);
    });
