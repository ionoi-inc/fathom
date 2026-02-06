const { ethers, upgrades } = require("hardhat");
const { parseEther, formatEther } = require("ethers");
const fs = require("fs");
const path = require("path");

/**
 * Daily Reward Faucet Test Script
 * 
 * Verifies:
 * 1. Correct deployment
 * 2. Daily claim logic (epoch based)
 * 3. Double claim prevention (same day)
 * 4. Next day claim success
 * 5. Solvency checks
 * 6. Admin emergency withdrawals
 * 7. Pause/Unpause
 */

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🧪 FATHOM DAILY REWARD TEST SUITE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    const [deployer, user1, user2, attacker] = await ethers.getSigners();
    const CLAIM_AMOUNT = parseEther("10000"); // 10K FATHOM

    // ============ STEP 1: Deploy MockToken ============
    console.log("1️⃣  DEPLOYING MOCK TOKEN");
    const MockToken = await ethers.getContractFactory("MockToken");
    const token = await MockToken.deploy();
    await token.waitForDeployment();
    const tokenAddress = await token.getAddress();
    console.log(`   ✅ MockToken deployed: ${tokenAddress}\n`);

    // ============ STEP 2: Deploy Daily Reward Faucet ============
    console.log("2️⃣  DEPLOYING DAILY REWARD FAUCET");
    const DailyReward = await ethers.getContractFactory("FathomDailyReward");
    const faucet = await upgrades.deployProxy(
        DailyReward,
        [tokenAddress, deployer.address],
        { initializer: "initialize", kind: "uups" }
    );
    await faucet.waitForDeployment();
    const faucetAddress = await faucet.getAddress();
    console.log(`   ✅ FathomDailyReward deployed: ${faucetAddress}\n`);

    // ============ STEP 3: Fund Faucet ============
    console.log("3️⃣  FUNDING FAUCET");
    const fundingAmount = parseEther("1000000"); // 1M FATHOM
    await token.transfer(faucetAddress, fundingAmount);
    console.log(`   ✅ Faucet funded with ${formatEther(fundingAmount)} FATHOM\n`);

    // ============ STEP 4: RUN TESTS ============
    console.log("4️⃣  RUNNING TESTS");
    let testsPassed = 0;
    let testsFailed = 0;

    // Test 1: Successful initial claim
    console.log("   🧪 TEST 1: First Claim");
    try {
        const initialBalance = await token.balanceOf(user1.address);
        await faucet.connect(user1).claim();
        const finalBalance = await token.balanceOf(user1.address);
        if (finalBalance - initialBalance === CLAIM_AMOUNT) {
            console.log("      ✅ PASS: User1 claimed 10k FTH successfully");
            testsPassed++;
        } else {
            throw new Error(`Incorrect amount received: ${formatEther(finalBalance - initialBalance)}`);
        }
    } catch (error) {
        console.log("      ❌ FAIL:", error.message);
        testsFailed++;
    }

    // Test 2: Double claim same day
    console.log("\n   🧪 TEST 2: Double Claim (Same Day)");
    try {
        await faucet.connect(user1).claim();
        console.log("      ❌ FAIL: Should have been denied");
        testsFailed++;
    } catch (error) {
        if (error.message.includes("Already claimed today")) {
            console.log("      ✅ PASS: Correctly denied second claim on the same day");
            testsPassed++;
        } else {
            console.log("      ❌ FAIL: Unexpected error:", error.message);
            testsFailed++;
        }
    }

    // Test 3: Claim next day
    console.log("\n   🧪 TEST 3: Next Day Claim");
    try {
        // Fast forward 24 hours + 1 second
        console.log("      ⏳ Fast-forwarding 24 hours...");
        await ethers.provider.send("evm_increaseTime", [86401]);
        await ethers.provider.send("evm_mine");

        const initialBalance = await token.balanceOf(user1.address);
        await faucet.connect(user1).claim();
        const finalBalance = await token.balanceOf(user1.address);
        if (finalBalance - initialBalance === CLAIM_AMOUNT) {
            console.log("      ✅ PASS: User1 claimed successfully on the next day");
            testsPassed++;
        } else {
            throw new Error("Incorrect amount received");
        }
    } catch (error) {
        console.log("      ❌ FAIL:", error.message);
        testsFailed++;
    }

    // Test 4: Insufficient balance
    console.log("\n   🧪 TEST 4: Insufficient Balance Denial");
    try {
        // Withdraw all but 5k tokens
        const balance = await token.balanceOf(faucetAddress);
        const withdrawal = balance - parseEther("5000");
        await faucet.connect(deployer).withdrawTokens(withdrawal, deployer.address);

        await faucet.connect(user2).claim();
        console.log("      ❌ FAIL: Should have been denied due to low balance");
        testsFailed++;
    } catch (error) {
        if (error.message.includes("Insufficient contract balance")) {
            console.log("      ✅ PASS: Correctly denied claim when balance < 10k");
            testsPassed++;
        } else {
            console.log("      ❌ FAIL: Unexpected error:", error.message);
            testsFailed++;
        }
    }

    // Test 5: Emergency withdrawal
    console.log("\n   🧪 TEST 5: Emergency Withdrawal & Pause");
    try {
        await faucet.connect(deployer).pause();
        if (!(await faucet.paused())) throw new Error("Pause failed");
        console.log("      ✅ PASS: Contract paused");

        try {
            await faucet.connect(user2).claim();
            console.log("      ❌ FAIL: Should be denied while paused");
            testsFailed++;
        } catch (e) {
            console.log("      ✅ PASS: Claim denied while paused");
            testsPassed++;
        }

        await faucet.connect(deployer).unpause();
        console.log("      ✅ PASS: Contract unpaused");
    } catch (error) {
        console.log("      ❌ FAIL:", error.message);
        testsFailed++;
    }

    // ============ SUMMARY ============
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📊 TEST SUMMARY");
    console.log(`   ✅ Passed: ${testsPassed}`);
    console.log(`   ❌ Failed: ${testsFailed}`);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    if (testsFailed === 0) {
        console.log("🎉 ALL TESTS PASSED!");
    } else {
        console.log("⚠️  SOME TESTS FAILED.");
        process.exit(1);
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
