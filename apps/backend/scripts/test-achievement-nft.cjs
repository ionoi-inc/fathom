const { ethers, upgrades } = require("hardhat");
const { parseEther, formatEther } = require("ethers");

/**
 * Achievement NFT Test Script
 * 
 * Verifies:
 * 1. 7-day check-in streak logic
 * 2. Auto-minting after 7 days
 * 3. Signature verification for social tasks
 * 4. Streak reset on missed day
 */

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🧪 FATHOM ACHIEVEMENT NFT TEST SUITE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    const [deployer, user1, user2, signer] = await ethers.getSigners();

    // ============ STEP 1: Deploy Achievement NFT ============
    console.log("1️⃣  DEPLOYING ACHIEVEMENT NFT");
    const AchievementNFT = await ethers.getContractFactory("FathomAchievementNFT");
    const nft = await upgrades.deployProxy(
        AchievementNFT,
        ["ipfs://base/", signer.address, deployer.address],
        { initializer: "initialize", kind: "uups" }
    );
    await nft.waitForDeployment();
    const nftAddress = await nft.getAddress();
    console.log(`   ✅ FathomAchievementNFT deployed: ${nftAddress}\n`);

    // ============ STEP 2: RUN TESTS ============
    console.log("2️⃣  RUNNING TESTS");
    let testsPassed = 0;
    let testsFailed = 0;

    // Test 1: Daily Check-in Streak
    console.log("   🧪 TEST 1: 7-Day Streak Logic");
    try {
        for (let i = 1; i <= 7; i++) {
            console.log(`      Day ${i}: Checking in...`);
            await nft.connect(user1).checkIn();

            const streak = await nft.currentStreak(user1.address);
            if (Number(streak) !== i) throw new Error(`Expected streak ${i}, got ${streak}`);

            if (i < 7) {
                // Fast forward 24 hours
                await ethers.provider.send("evm_increaseTime", [86400]);
                await ethers.provider.send("evm_mine");
            }
        }

        const balance = await nft.balanceOf(user1.address);
        if (Number(balance) === 1) {
            console.log("      ✅ PASS: User1 earned an NFT after 7-day streak");
            testsPassed++;
        } else {
            throw new Error(`Expected 1 NFT, got ${balance}`);
        }
    } catch (error) {
        console.log("      ❌ FAIL:", error.message);
        testsFailed++;
    }

    // Test 2: Double check-in same day
    console.log("\n   🧪 TEST 2: Double Check-in Prevention");
    try {
        await nft.connect(user1).checkIn();
        console.log("      ❌ FAIL: Should have been denied");
        testsFailed++;
    } catch (error) {
        if (error.message.includes("Already checked in today")) {
            console.log("      ✅ PASS: Correctly denied second check-in on same day");
            testsPassed++;
        } else {
            console.log("      ❌ FAIL: Unexpected error:", error.message);
            testsFailed++;
        }
    }

    // Test 3: Streak Reset
    console.log("\n   🧪 TEST 3: Streak Reset on Missed Day");
    try {
        // Skip 2 days (48 hours)
        await ethers.provider.send("evm_increaseTime", [86400 * 2]);
        await ethers.provider.send("evm_mine");

        await nft.connect(user1).checkIn();
        const streak = await nft.currentStreak(user1.address);
        if (Number(streak) === 1) {
            console.log("      ✅ PASS: Streak reset to 1 after missing a day");
            testsPassed++;
        } else {
            throw new Error(`Expected streak 1, got ${streak}`);
        }
    } catch (error) {
        console.log("      ❌ FAIL:", error.message);
        testsFailed++;
    }

    // Test 4: Signature Claim (Social Task)
    console.log("\n   🧪 TEST 4: Signature-based Claim (Social Share)");
    try {
        const achievementType = 1; // SOCIAL_SHARE

        // Prepare signature: hash(user1.address, achievementType)
        const messageHash = ethers.solidityPackedKeccak256(
            ["address", "uint8"],
            [user1.address, achievementType]
        );
        const messageHashBinary = ethers.getBytes(messageHash);
        const signature = await signer.signMessage(messageHashBinary);

        const initialBalance = await nft.balanceOf(user1.address);
        await nft.connect(user1).claimWithSignature(achievementType, signature);
        const finalBalance = await nft.balanceOf(user1.address);

        if (Number(finalBalance) === Number(initialBalance) + 1) {
            console.log("      ✅ PASS: Claimed social achievement with valid signature");
            testsPassed++;
        } else {
            throw new Error("NFT not minted");
        }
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
        process.exit(1);
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
