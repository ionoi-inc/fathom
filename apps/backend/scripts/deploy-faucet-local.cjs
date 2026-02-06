const { ethers, upgrades } = require("hardhat");
const { parseEther } = require("ethers");
const fs = require("fs");
const path = require("path");

/**
 * Local Testnet Faucet Deployment Script
 * Deploys FathomFaucet contract to local Hardhat network
 */

async function main() {
    const [deployer, user1, user2, user3] = await ethers.getSigners();

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🚰 FAUCET LOCAL TESTNET DEPLOYMENT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log("Deployer:", deployer.address);
    console.log("");

    // Check if local deployment exists
    const deploymentPath = path.join(__dirname, "../deployments/localhost-latest.json");
    if (!fs.existsSync(deploymentPath)) {
        console.error("❌ ERROR: Local deployment not found!");
        console.error("   Please run 'deploy-local.cjs' first to deploy MockToken");
        process.exit(1);
    }

    const localDeployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
    const tokenAddress = localDeployment.contracts?.fathomToken;

    if (!tokenAddress) {
        console.error("❌ ERROR: FATHOM token address not found in local deployment!");
        process.exit(1);
    }

    console.log("📋 Configuration:");
    console.log("  FATHOM Token:", tokenAddress);
    console.log("  Claim Amount: 100,000 FATHOM");
    console.log("");

    // Get token contract to verify it exists
    const Token = await ethers.getContractFactory("MockToken");
    const token = Token.attach(tokenAddress);

    try {
        const tokenName = await token.name();
        const tokenSymbol = await token.symbol();
        const tokenBalance = await token.balanceOf(deployer.address);
        console.log("  Token Name:", tokenName);
        console.log("  Token Symbol:", tokenSymbol);
        console.log("  Deployer Balance:", ethers.formatEther(tokenBalance), tokenSymbol);
        console.log("");
    } catch (error) {
        console.error("❌ ERROR: Could not connect to token contract!");
        console.error("   Make sure MockToken is deployed at:", tokenAddress);
        process.exit(1);
    }

    // 1. Deploy FathomFaucet as upgradeable (UUPS proxy)
    console.log("1️⃣  Deploying FathomFaucet (Upgradeable UUPS)...");
    const Faucet = await ethers.getContractFactory("FathomFaucet");
    const claimAmount = parseEther("100000"); // 100K FATHOM

    const faucet = await upgrades.deployProxy(
        Faucet,
        [tokenAddress, claimAmount, deployer.address],
        { initializer: "initialize", kind: "uups" }
    );
    await faucet.waitForDeployment();
    const faucetAddress = await faucet.getAddress();
    const implementationAddress = await upgrades.erc1967.getImplementationAddress(faucetAddress);

    console.log("   ✅ FathomFaucet (Proxy):", faucetAddress);
    console.log("   ✅ Implementation:", implementationAddress);
    console.log("   ✅ Claim Amount: 100,000 FATHOM");
    console.log("   ✅ Owner:", deployer.address);
    console.log("");

    // 2. Fund the faucet
    console.log("2️⃣  Funding faucet...");
    const faucetFunding = parseEther("10000000"); // 10M FATHOM
    const deployerBalance = await token.balanceOf(deployer.address);

    if (deployerBalance < faucetFunding) {
        console.warn("   ⚠️  WARNING: Insufficient balance to fund faucet");
        console.warn(`      Deployer has: ${ethers.formatEther(deployerBalance)} FATHOM`);
        console.warn(`      Need: ${ethers.formatEther(faucetFunding)} FATHOM`);
        console.warn("      Faucet will be funded with available balance");
    }

    const fundingAmount = deployerBalance < faucetFunding ? deployerBalance : faucetFunding;

    await token.transfer(faucetAddress, fundingAmount);
    const faucetBalance = await token.balanceOf(faucetAddress);
    console.log(`   ✅ Funded: ${ethers.formatEther(faucetBalance)} FATHOM`);
    console.log("");

    // 3. Test claims
    console.log("3️⃣  Testing claims...");
    const testUsers = [user1, user2, user3];

    // Distribute tokens to test users first (they need some for gas)
    for (const user of testUsers) {
        await token.transfer(user.address, parseEther("1000")); // Small amount for gas
    }

    // Test claim for each user
    for (let i = 0; i < testUsers.length; i++) {
        const user = testUsers[i];
        try {
            const tx = await faucet.connect(user).claim();
            await tx.wait();
            const userBalance = await token.balanceOf(user.address);
            console.log(`   ✅ ${user.address}: Claimed successfully (Balance: ${ethers.formatEther(userBalance)} FATHOM)`);
        } catch (error) {
            console.error(`   ❌ ${user.address}: Claim failed - ${error.message}`);
        }
    }
    console.log("");

    // 4. Set ETH claim amount (if needed)
    console.log("4️⃣  Setting ETH claim amount...");
    const ethClaimAmount = parseEther("0.00001"); // ~$0.02 worth of ETH
    try {
        await faucet.connect(deployer).setEthClaimAmount(ethClaimAmount);
        console.log(`   ✅ ETH Claim Amount: ${ethers.formatEther(ethClaimAmount)} ETH`);

        // Fund faucet with ETH
        await deployer.sendTransaction({
            to: faucetAddress,
            value: parseEther("1") // 1 ETH for testing
        });
        console.log("   ✅ Funded faucet with 1 ETH");
    } catch (error) {
        console.warn(`   ⚠️  Could not set ETH claim amount: ${error.message}`);
    }
    console.log("");

    // 5. Verify stats
    console.log("5️⃣  Faucet Statistics...");
    const stats = await faucet.getFaucetStats();
    console.log(`   Total Claims: ${stats.claims}`);
    console.log(`   Total Distributed: ${ethers.formatEther(stats.distributed)} FATHOM`);
    console.log(`   Total ETH Distributed: ${ethers.formatEther(stats.ethDistributed)} ETH`);
    console.log(`   Remaining Balance: ${ethers.formatEther(stats.balance)} FATHOM`);
    console.log(`   ETH Balance: ${ethers.formatEther(stats.ethBalance)} ETH`);
    console.log(`   Claim Amount: ${ethers.formatEther(stats.amount)} FATHOM`);
    console.log(`   ETH Claim Amount: ${ethers.formatEther(stats.ethAmount)} ETH`);
    console.log("");

    // 6. Save deployment info
    const deploymentInfo = {
        network: "localhost",
        chainId: 31337,
        timestamp: new Date().toISOString(),
        contracts: {
            ...localDeployment.contracts,
            fathomFaucet: faucetAddress
        },
        testUsers: {
            ...localDeployment.testUsers,
            faucetTestUsers: testUsers.map(u => u.address)
        },
        faucetConfig: {
            tokenAddress: tokenAddress,
            claimAmount: claimAmount.toString(),
            ethClaimAmount: ethClaimAmount.toString(),
            initialFunding: faucetBalance.toString(),
            implementationAddress: implementationAddress
        }
    };

    // Update the localhost deployment file
    fs.writeFileSync(
        deploymentPath,
        JSON.stringify(deploymentInfo, null, 2)
    );

    // Also save separate faucet deployment file
    const faucetDeploymentPath = path.join(__dirname, "../deployments/localhost-faucet.json");
    fs.writeFileSync(
        faucetDeploymentPath,
        JSON.stringify({
            network: "localhost",
            chainId: 31337,
            timestamp: new Date().toISOString(),
            faucetAddress: faucetAddress,
            implementationAddress: implementationAddress,
            tokenAddress: tokenAddress,
            claimAmount: claimAmount.toString(),
            ethClaimAmount: ethClaimAmount.toString(),
            initialFunding: faucetBalance.toString()
        }, null, 2)
    );

    // 7. Summary
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ FAUCET DEPLOYMENT COMPLETE!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log("📋 CONTRACT ADDRESS:");
    console.log(`   FathomFaucet: ${faucetAddress}`);
    console.log("");
    console.log("💡 NEXT STEPS:");
    console.log("   1. Update frontend .env.local:");
    console.log(`      NEXT_PUBLIC_FAUCET_CONTRACT_ADDRESS=${faucetAddress}`);
    console.log("");
    console.log("   2. Test the faucet:");
    console.log("      - Visit http://localhost:3000/miniapp/mint");
    console.log("      - Navigate to Faucet tab");
    console.log("      - Connect wallet and claim");
    console.log("");
    console.log("   3. Run tests:");
    console.log("      npm test -- FathomFaucet.test.js");
    console.log("");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`💾 Deployment info saved to: ${path.basename(deploymentPath)}`);
    console.log(`💾 Faucet deployment saved to: ${path.basename(faucetDeploymentPath)}`);
    console.log("");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });

