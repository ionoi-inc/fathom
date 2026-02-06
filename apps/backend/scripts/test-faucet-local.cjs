const { ethers, upgrades } = require("hardhat");
const { parseEther, formatEther } = require("ethers");
const fs = require("fs");
const path = require("path");

/**
 * Comprehensive Faucet Test Script
 *
 * This script:
 * 1. Deploys MockToken (FATHOM) if not exists
 * 2. Deploys FathomFaucet (upgradeable)
 * 3. Funds the faucet with tokens and ETH
 * 4. Tests all scenarios:
 *    - Successful claims
 *    - Double claim denial
 *    - Insufficient balance denial
 *    - Pause/unpause
 *    - Admin functions
 *    - Upgrade functionality
 */

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🧪 COMPREHENSIVE FAUCET TEST SUITE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    // Get signers
    const [deployer, user1, user2, user3, attacker, recipient] = await ethers.getSigners();

    console.log("👥 Test Accounts:");
    console.log(`   Deployer: ${deployer.address}`);
    console.log(`   User1: ${user1.address}`);
    console.log(`   User2: ${user2.address}`);
    console.log(`   User3: ${user3.address}`);
    console.log(`   Attacker: ${attacker.address}`);
    console.log("");

    // Get private keys - Hardhat uses deterministic accounts
    // When you run `npx hardhat node`, it uses these well-known private keys
    console.log("🔑 Private Keys (for wallet import in MetaMask):");
    console.log("");
    console.log("   💡 These are Hardhat's default test accounts (deterministic)");
    console.log("   💡 When you run 'npx hardhat node', these same keys are used");
    console.log("");

    // Hardhat's well-known test account private keys
    // These are from the default mnemonic: "test test test test test test test test test test test junk"
    const hardhatPrivateKeys = [
        "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80", // Account 0
        "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d", // Account 1
        "0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a", // Account 2
        "0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6", // Account 3
        "0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a", // Account 4
        "0x8b3a350cf5c34c9194ca85829a2df0ec3153be0318b5e2d3348e872092edffba", // Account 5
    ];

    const testAccounts = [
        { name: "Deployer", signer: deployer, index: 0 },
        { name: "User1", signer: user1, index: 1 },
        { name: "User2", signer: user2, index: 2 },
        { name: "User3", signer: user3, index: 3 },
        { name: "Attacker", signer: attacker, index: 4 },
    ];

    for (const { name, signer, index } of testAccounts) {
        const key = hardhatPrivateKeys[index];
        const address = await signer.getAddress();
        console.log(`   ${name.padEnd(10)} ${address} ${key}`);
    }
    console.log("");
    console.log("   📝 To import in MetaMask:");
    console.log("      1. Open MetaMask → Import Account");
    console.log("      2. Paste the private key above");
    console.log("      3. Add network: Localhost 8545, Chain ID: 31337");
    console.log("");

    // ============ STEP 1: Deploy or Load MockToken ============
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("1️⃣  DEPLOYING MOCK TOKEN");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    let tokenAddress;
    let token;
    const deploymentPath = path.join(__dirname, "../deployments/localhost-latest.json");

    if (fs.existsSync(deploymentPath)) {
        const localDeployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
        tokenAddress = localDeployment.contracts?.fathomToken;

        if (tokenAddress) {
            console.log("   📦 Using existing MockToken:", tokenAddress);
            const Token = await ethers.getContractFactory("MockToken");
            token = Token.attach(tokenAddress);
            const name = await token.name();
            const symbol = await token.symbol();
            console.log(`   ✅ Token: ${name} (${symbol})`);
        }
    }

    if (!tokenAddress) {
        console.log("   📦 Deploying new MockToken...");
        const MockToken = await ethers.getContractFactory("MockToken");
        token = await MockToken.deploy(); // MockToken constructor takes no parameters
        await token.waitForDeployment();
        tokenAddress = await token.getAddress();
        const totalSupply = await token.totalSupply();
        console.log("   ✅ MockToken deployed:", tokenAddress);
        console.log(`   ✅ Total Supply: ${formatEther(totalSupply)} mFTHM`);
    }

    const tokenBalance = await token.balanceOf(deployer.address);
    console.log(`   ✅ Deployer Balance: ${formatEther(tokenBalance)} FTHM`);
    console.log("");

    // ============ STEP 2: Deploy Faucet ============
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("2️⃣  DEPLOYING FAUCET (UPGRADEABLE)");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    const Faucet = await ethers.getContractFactory("FathomFaucet");
    const claimAmount = parseEther("100000"); // 100K FATHOM
    const ethClaimAmount = parseEther("0.00001"); // ~$0.02 ETH

    console.log("   📦 Deploying FathomFaucet as UUPS upgradeable...");
    const faucet = await upgrades.deployProxy(
        Faucet,
        [tokenAddress, claimAmount, deployer.address],
        { initializer: "initialize", kind: "uups" }
    );
    await faucet.waitForDeployment();
    const faucetAddress = await faucet.getAddress();
    const implementationAddress = await upgrades.erc1967.getImplementationAddress(faucetAddress);

    console.log("   ✅ Faucet (Proxy):", faucetAddress);
    console.log("   ✅ Implementation:", implementationAddress);
    console.log("   ✅ Owner:", deployer.address);
    console.log("");

    // Set ETH claim amount
    console.log("   ⚙️  Setting ETH claim amount...");
    await faucet.connect(deployer).setEthClaimAmount(ethClaimAmount);
    console.log(`   ✅ ETH Claim Amount: ${formatEther(ethClaimAmount)} ETH`);
    console.log("");

    // ============ STEP 3: Fund Faucet ============
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("3️⃣  FUNDING FAUCET");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    // Fund with tokens
    const tokenFunding = parseEther("10000000"); // 10M FATHOM
    console.log(`   💰 Funding with ${formatEther(tokenFunding)} FATHOM...`);
    await token.transfer(faucetAddress, tokenFunding);
    const faucetTokenBalance = await token.balanceOf(faucetAddress);
    console.log(`   ✅ Token Balance: ${formatEther(faucetTokenBalance)} FATHOM`);

    // Fund with ETH
    const ethFunding = parseEther("1"); // 1 ETH
    console.log(`   💰 Funding with ${formatEther(ethFunding)} ETH...`);
    await deployer.sendTransaction({
        to: faucetAddress,
        value: ethFunding
    });
    const faucetEthBalance = await ethers.provider.getBalance(faucetAddress);
    console.log(`   ✅ ETH Balance: ${formatEther(faucetEthBalance)} ETH`);
    console.log("");

    // ============ STEP 4: Fund Test Users ============
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("4️⃣  FUNDING TEST USERS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    const testUsers = [user1, user2, user3, attacker];
    for (const user of testUsers) {
        // Give them some tokens for gas (if needed)
        const userTokenBalance = await token.balanceOf(user.address);
        if (userTokenBalance < parseEther("1000")) {
            await token.transfer(user.address, parseEther("1000"));
        }
        const balance = await ethers.provider.getBalance(user.address);
        console.log(`   ✅ ${user.address.slice(0, 10)}...: ${formatEther(balance)} ETH`);
    }
    console.log("");

    // ============ STEP 5: TEST SUITE ============
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("5️⃣  RUNNING TEST SUITE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    let testsPassed = 0;
    let testsFailed = 0;

    // Test 1: Successful claim
    console.log("   🧪 TEST 1: Successful Claim");
    try {
        const initialBalance = await token.balanceOf(user1.address);
        const initialEthBalance = await ethers.provider.getBalance(user1.address);

        const tx = await faucet.connect(user1).claim();
        const receipt = await tx.wait();
        const gasUsed = receipt.gasUsed * receipt.gasPrice;

        const finalBalance = await token.balanceOf(user1.address);
        const finalEthBalance = await ethers.provider.getBalance(user1.address);

        const tokenReceived = finalBalance - initialBalance;
        const ethReceived = finalEthBalance - initialEthBalance + gasUsed;

        if (tokenReceived === claimAmount && ethReceived === ethClaimAmount) {
            console.log("      ✅ PASS: User1 claimed tokens and ETH successfully");
            console.log(`         Token: ${formatEther(tokenReceived)} FTHM`);
            console.log(`         ETH: ${formatEther(ethReceived)} ETH`);
            testsPassed++;
        } else {
            throw new Error(`Token: ${formatEther(tokenReceived)}, ETH: ${formatEther(ethReceived)}`);
        }
    } catch (error) {
        console.log("      ❌ FAIL:", error.message);
        testsFailed++;
    }
    console.log("");

    // Test 2: Double claim denial
    console.log("   🧪 TEST 2: Double Claim Denial");
    try {
        await faucet.connect(user1).claim();
        console.log("      ❌ FAIL: Should have been denied");
        testsFailed++;
    } catch (error) {
        if (error.message.includes("Already claimed")) {
            console.log("      ✅ PASS: Double claim correctly denied");
            testsPassed++;
        } else {
            console.log("      ❌ FAIL: Wrong error:", error.message);
            testsFailed++;
        }
    }
    console.log("");

    // Test 3: Second user successful claim
    console.log("   🧪 TEST 3: Second User Claim");
    try {
        const initialBalance = await token.balanceOf(user2.address);
        await faucet.connect(user2).claim();
        const finalBalance = await token.balanceOf(user2.address);

        if (finalBalance - initialBalance === claimAmount) {
            console.log("      ✅ PASS: User2 claimed successfully");
            testsPassed++;
        } else {
            throw new Error("Incorrect amount");
        }
    } catch (error) {
        console.log("      ❌ FAIL:", error.message);
        testsFailed++;
    }
    console.log("");

    // Test 4: Non-owner cannot set claim amount
    console.log("   🧪 TEST 4: Non-Owner Access Denial");
    try {
        await faucet.connect(attacker).setClaimAmount(parseEther("200000"));
        console.log("      ❌ FAIL: Should have been denied");
        testsFailed++;
    } catch (error) {
        if (error.message.includes("OwnableUnauthorizedAccount") || error.message.includes("Ownable")) {
            console.log("      ✅ PASS: Non-owner correctly denied");
            testsPassed++;
        } else {
            console.log("      ❌ FAIL: Wrong error:", error.message);
            testsFailed++;
        }
    }
    console.log("");

    // Test 5: Pause functionality
    console.log("   🧪 TEST 5: Pause/Unpause");
    try {
        // Ensure faucet is not paused first
        const wasPaused = await faucet.paused();
        if (wasPaused) {
            await faucet.connect(deployer).unpause();
        }

        // Pause
        await faucet.connect(deployer).pause();
        const isPaused = await faucet.paused();
        if (!isPaused) throw new Error("Not paused");
        console.log("      ✅ PASS: Faucet paused successfully");
        testsPassed++;

        // Try to claim while paused
        try {
            await faucet.connect(user3).claim();
            console.log("      ❌ FAIL: Should have been denied while paused");
            testsFailed++;
        } catch (error) {
            if (error.message.includes("Pausable") || error.message.includes("paused") || error.message.includes("EnforcedPause")) {
                console.log("      ✅ PASS: Claim correctly denied while paused");
                testsPassed++;
            } else {
                throw error;
            }
        }

        // Unpause
        await faucet.connect(deployer).unpause();
        const isUnpaused = !(await faucet.paused());
        if (!isUnpaused) throw new Error("Still paused");
        console.log("      ✅ PASS: Faucet unpaused successfully");
        testsPassed++;

        // Claim should work now
        const initialBalance = await token.balanceOf(user3.address);
        await faucet.connect(user3).claim();
        const finalBalance = await token.balanceOf(user3.address);
        if (finalBalance - initialBalance === claimAmount) {
            console.log("      ✅ PASS: Claim works after unpause");
            testsPassed++;
        } else {
            throw new Error("Claim failed after unpause");
        }
    } catch (error) {
        console.log("      ❌ FAIL:", error.message);
        testsFailed++;
    }
    console.log("");

    // Test 6: Insufficient balance denial
    console.log("   🧪 TEST 6: Insufficient Balance Denial");
    try {
        // Ensure faucet is not paused
        const isPaused = await faucet.paused();
        if (isPaused) {
            await faucet.connect(deployer).unpause();
        }

        // Drain faucet tokens
        const remainingBalance = await token.balanceOf(faucetAddress);
        await faucet.connect(deployer).withdrawTokens(remainingBalance, deployer.address);

        // Try to claim
        try {
            await faucet.connect(attacker).claim();
            console.log("      ❌ FAIL: Should have been denied");
            testsFailed++;
        } catch (error) {
            if (error.message.includes("Insufficient")) {
                console.log("      ✅ PASS: Correctly denied due to insufficient balance");
                testsPassed++;
            } else {
                throw error;
            }
        }

        // Restore balance
        await token.transfer(faucetAddress, parseEther("1000000"));
    } catch (error) {
        console.log("      ❌ FAIL:", error.message);
        testsFailed++;
    }
    console.log("");

    // Test 7: Check claimed status
    console.log("   🧪 TEST 7: Check Claimed Status");
    try {
        const user1Claimed = await faucet.checkClaimed(user1.address);
        const user2Claimed = await faucet.checkClaimed(user2.address);
        const user3Claimed = await faucet.checkClaimed(user3.address);
        const attackerClaimed = await faucet.checkClaimed(attacker.address);

        console.log(`      User1 claimed: ${user1Claimed}`);
        console.log(`      User2 claimed: ${user2Claimed}`);
        console.log(`      User3 claimed: ${user3Claimed}`);
        console.log(`      Attacker claimed: ${attackerClaimed}`);

        if (user1Claimed && user2Claimed && !attackerClaimed) {
            console.log("      ✅ PASS: Claim status correctly tracked");
            testsPassed++;
        } else {
            throw new Error("Incorrect claim status");
        }
    } catch (error) {
        console.log("      ❌ FAIL:", error.message);
        testsFailed++;
    }
    console.log("");

    // Test 8: Faucet stats
    console.log("   🧪 TEST 8: Faucet Statistics");
    try {
        const stats = await faucet.getFaucetStats();
        console.log(`      Total Claims: ${stats.claims}`);
        console.log(`      Total Distributed: ${formatEther(stats.distributed)} FTHM`);
        console.log(`      Total ETH Distributed: ${formatEther(stats.ethDistributed)} ETH`);
        console.log(`      Remaining Balance: ${formatEther(stats.balance)} FTHM`);
        console.log(`      ETH Balance: ${formatEther(stats.ethBalance)} ETH`);

        // Check that stats are reasonable (at least 2 claims from user1 and user2, possibly 3 if user3 succeeded)
        if (stats.claims >= 2 && stats.distributed > 0n && stats.ethDistributed > 0n) {
            console.log("      ✅ PASS: Stats correctly tracked");
            testsPassed++;
        } else {
            throw new Error(`Incorrect stats - Claims: ${stats.claims}, Distributed: ${stats.distributed}, ETH: ${stats.ethDistributed}`);
        }
    } catch (error) {
        console.log("      ❌ FAIL:", error.message);
        testsFailed++;
    }
    console.log("");

    // Test 9: Upgrade functionality
    console.log("   🧪 TEST 9: Upgrade Functionality");
    try {
        const statsBefore = await faucet.getFaucetStats();

        // Deploy new implementation
        const FaucetV2 = await ethers.getContractFactory("FathomFaucet");
        const faucetV2 = await upgrades.upgradeProxy(faucetAddress, FaucetV2);
        await faucetV2.waitForDeployment();

        // Verify state preserved
        const statsAfter = await faucetV2.getFaucetStats();
        if (statsBefore.claims === statsAfter.claims &&
            statsBefore.distributed === statsAfter.distributed) {
            console.log("      ✅ PASS: State preserved after upgrade");
            testsPassed++;
        } else {
            throw new Error("State not preserved");
        }
    } catch (error) {
        console.log("      ❌ FAIL:", error.message);
        testsFailed++;
    }
    console.log("");

    // ============ SUMMARY ============
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📊 TEST SUMMARY");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log(`   ✅ Passed: ${testsPassed}`);
    console.log(`   ❌ Failed: ${testsFailed}`);
    console.log(`   📈 Success Rate: ${((testsPassed / (testsPassed + testsFailed)) * 100).toFixed(1)}%`);
    console.log("");

    // Final stats
    const finalStats = await faucet.getFaucetStats();
    console.log("📋 Final Faucet State:");
    console.log(`   Total Claims: ${finalStats.claims}`);
    console.log(`   Remaining Tokens: ${formatEther(finalStats.balance)} FTHM`);
    console.log(`   Remaining ETH: ${formatEther(finalStats.ethBalance)} ETH`);
    console.log("");

    // Save test results
    const testResults = {
        timestamp: new Date().toISOString(),
        faucetAddress,
        implementationAddress,
        tokenAddress,
        testsPassed,
        testsFailed,
        finalStats: {
            claims: finalStats.claims.toString(),
            distributed: finalStats.distributed.toString(),
            ethDistributed: finalStats.ethDistributed.toString(),
            balance: finalStats.balance.toString(),
            ethBalance: finalStats.ethBalance.toString()
        }
    };

    const resultsPath = path.join(__dirname, "../deployments/localhost-faucet-test-results.json");
    fs.writeFileSync(resultsPath, JSON.stringify(testResults, null, 2));
    console.log(`💾 Test results saved to: ${path.basename(resultsPath)}`);
    console.log("");

    if (testsFailed === 0) {
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("🎉 ALL TESTS PASSED!");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    } else {
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("⚠️  SOME TESTS FAILED - REVIEW ABOVE");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    }
    console.log("");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ FATAL ERROR:", error);
        process.exit(1);
    });

