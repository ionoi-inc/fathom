const { ethers, upgrades, run } = require("hardhat");
const { parseEther } = require("ethers");
const fs = require("fs");
const path = require("path");

async function main() {
    const signers = await ethers.getSigners();
    if (!signers || signers.length === 0) {
        console.error("❌ ERROR: No signers found!");
        console.error("");
        console.error("Possible issues:");
        console.error("1. FATHOM_EVM_PRIVATE_KEY not set in .env or .env.local");
        console.error("2. Hardhat can't connect to network");
        console.error("3. Network configuration incorrect");
        process.exit(1);
    }

    const [deployer] = signers;
    if (!deployer) {
        console.error("❌ ERROR: Deployer signer is undefined!");
        process.exit(1);
    }

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔮 PARIMUTUEL PREDICTION MARKET DEPLOYMENT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("Deploying with account:", deployer.address);

    try {
        const balance = await deployer.provider.getBalance(deployer.address);
        console.log("Account balance:", ethers.formatEther(balance), "ETH");

        if (balance === 0n) {
            console.warn("⚠️  WARNING: Account balance is 0 ETH!");
            console.warn("   You need ETH for gas fees. Deployment may fail.");
        }
    } catch (error) {
        console.error("❌ Error fetching balance:", error.message);
        console.error("   Continuing anyway...");
    }

    // Configuration
    const FATHOM_TOKEN = "0x945320509683cfc75190684a8d258e8711353b07"; // FATHOM on Base
    const FATHOM_NFT = "0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E"; // Your deployed NFT
    const TREASURY = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126"; // FATHM Agent EVM Address
    const PLATFORM_FEE_RATE = 300; // 3% (300 basis points)

    console.log("\n📋 Configuration:");
    console.log("  FATHOM Token:", FATHOM_TOKEN);
    console.log("  FATHOM NFT:", FATHOM_NFT);
    console.log("  Treasury:", TREASURY);
    console.log("  Platform Fee:", (PLATFORM_FEE_RATE / 100) + "%");
    console.log("  Default Max Bet:", "10M FTHM");
    console.log("  Default Min Market Size:", "1K FTHM");

    // Check if proxy already exists in OpenZeppelin cache
    const openZeppelinPath = path.join(__dirname, "../.openzeppelin/base.json");
    let existingProxy = null;

    if (fs.existsSync(openZeppelinPath)) {
        try {
            const ozManifest = JSON.parse(fs.readFileSync(openZeppelinPath, "utf8"));
            // Check if there's already a ParimutuelMarket proxy
            if (ozManifest.proxies && ozManifest.proxies.length > 1) {
                console.log(`\n⚠️  WARNING: Multiple proxies found in cache`);
                console.log(`   NFT Proxy: ${ozManifest.proxies[0].address}`);
                console.log(`   This deployment will create a new proxy for ParimutuelMarket`);
            }
        } catch (e) {
            // If JSON parse fails, continue with deployment
        }
    }

    // Deployment
    console.log("\n🔨 Deploying ParimutuelMarket Proxy Contract...");
    const ParimutuelMarket = await ethers.getContractFactory("ParimutuelMarket");

    const market = await upgrades.deployProxy(
        ParimutuelMarket,
        [FATHOM_TOKEN, FATHOM_NFT, TREASURY, PLATFORM_FEE_RATE],
        {
            initializer: 'initialize',
            kind: 'uups'
        }
    );

    await market.waitForDeployment();
    const proxyAddress = await market.getAddress();
    const implAddress = await upgrades.erc1967.getImplementationAddress(proxyAddress);

    console.log("\n✅ Deployment Successful!");
    console.log("  Proxy Address:", proxyAddress);
    console.log("  Implementation:", implAddress);

    // Post-deployment validation
    console.log("\n🔍 Validating Deployment...");
    const fathomToken = await market.fathomToken();
    const fathomNFT = await market.fathomNFT();
    const treasury = await market.treasury();
    const platformFeeRate = await market.platformFeeRate();
    const maxBetPerUser = await market.maxBetPerUser();
    const minMarketSize = await market.minMarketSize();
    const maxMarkets = await market.maxMarkets();
    const marketCount = await market.marketCount();

    console.log("  FATHOM Token:", fathomToken);
    console.log("  FATHOM NFT:", fathomNFT);
    console.log("  Treasury:", treasury);
    console.log("  Platform Fee:", (platformFeeRate.toString() / 100) + "%");
    console.log("  Max Bet Per User:", ethers.formatEther(maxBetPerUser), "FTHM");
    console.log("  Min Market Size:", ethers.formatEther(minMarketSize), "FTHM");
    console.log("  Max Markets Allowed:", maxMarkets.toString());
    console.log("  Current Market Count:", marketCount.toString());

    // Verify configuration
    if (fathomToken.toLowerCase() !== FATHOM_TOKEN.toLowerCase()) {
        throw new Error("FATHOM token mismatch!");
    }
    if (fathomNFT.toLowerCase() !== FATHOM_NFT.toLowerCase()) {
        throw new Error("FATHOM NFT mismatch!");
    }
    if (treasury.toLowerCase() !== TREASURY.toLowerCase()) {
        throw new Error("Treasury address mismatch!");
    }
    if (platformFeeRate.toString() !== PLATFORM_FEE_RATE.toString()) {
        throw new Error("Platform fee mismatch!");
    }

    console.log("✅ All validations passed!");

    // Save deployment info
    const deploymentInfo = {
        network: (await ethers.provider.getNetwork()).name,
        chainId: (await ethers.provider.getNetwork()).chainId.toString(),
        proxyAddress,
        implementationAddress: implAddress,
        deployer: deployer.address,
        timestamp: new Date().toISOString(),
        config: {
            fathomToken: FATHOM_TOKEN,
            fathomNFT: FATHOM_NFT,
            treasury: TREASURY,
            platformFeeRate: PLATFORM_FEE_RATE,
            maxBetPerUser: maxBetPerUser.toString(),
            minMarketSize: minMarketSize.toString()
        }
    };

    const deploymentDir = path.join(__dirname, "../deployments");
    if (!fs.existsSync(deploymentDir)) {
        fs.mkdirSync(deploymentDir, { recursive: true });
    }

    const filename = `prediction-market-deployment-${Date.now()}.json`;
    fs.writeFileSync(
        path.join(deploymentDir, filename),
        JSON.stringify(deploymentInfo, null, 2)
    );

    console.log("\n💾 Deployment info saved to:", filename);

    // Contract Verification
    console.log("\n⏳ Waiting 30 seconds before verification...");
    await new Promise(resolve => setTimeout(resolve, 30000));

    console.log("🔐 Verifying Implementation Contract...");
    try {
        await run("verify:verify", {
            address: implAddress,
            constructorArguments: []
        });
        console.log("✅ Implementation verified!");
    } catch (error) {
        if (error.message.includes("Already Verified")) {
            console.log("ℹ️  Contract already verified");
        } else {
            console.error("❌ Verification failed:", error.message);
        }
    }

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🎉 DEPLOYMENT COMPLETE!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("\n📍 IMPORTANT ADDRESSES:");
    console.log(`   Proxy Address:        ${proxyAddress} ⭐ USE THIS ADDRESS`);
    console.log(`   Implementation:       ${implAddress}`);
    console.log("\n💾 All addresses saved to:", filename);
    console.log("\n📋 POST-DEPLOYMENT ACTIONS:");
    console.log("\n1. Update frontend constants:");
    console.log("   Edit: src/lib/constants.ts");
    console.log(`   Set: PREDICTION_MARKET_ADDRESS = '${proxyAddress}'`);
    console.log("\n2. Verify contract on Basescan:");
    console.log(`   ${(await ethers.provider.getNetwork()).chainId === 8453n ? "https://basescan.org" : "https://sepolia.basescan.org"}/address/${proxyAddress}`);
    console.log("\n3. Create your first market:");
    console.log("   Use the createMarket function (owner only)");
    console.log("   Example: createMarket('Will BTC hit $100k?', 'By end of hackathon', 86400)");
    console.log("\n4. Test contract functions:");
    console.log("   - getActiveMarkets() → Should return []");
    console.log("   - platformFeeRate() → Should return 300 (3%)");
    console.log("   - maxBetPerUser() → Should return 10M FTHM");
    console.log("\n5. Backend integration:");
    console.log("   - Update backend/src/services/ParimutuelService.ts with contract address");
    console.log("   - Replace MockGnosisService imports");
    console.log("   - Update API endpoints to use real contract");
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
