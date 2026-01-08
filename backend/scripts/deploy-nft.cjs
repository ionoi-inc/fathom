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
        console.error("");
        console.error("Check:");
        console.error("  - Is FATHOM_EVM_PRIVATE_KEY in your .env file?");
        console.error("  - Is BASE_RPC_URL set (optional)?");
        console.error("  - Is network 'base' configured in hardhat.config.cjs?");
        process.exit(1);
    }

    const [deployer] = signers;
    if (!deployer) {
        console.error("❌ ERROR: Deployer signer is undefined!");
        process.exit(1);
    }

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🚀 FATHOM NFT DEPLOYMENT");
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
    const PAYMENT_TOKEN = "0x945320509683cfc75190684a8d258e8711353b07"; // FATHOM on Base
    const MINT_PRICE = parseEther("2000000"); // 2 Million FTHM (1M to treasury, 1M burned)
    const MAX_SUPPLY = 1000n; // 1000 NFT supply
    const TREASURY = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126"; // FATHM Agent EVM Address

    // IMPORTANT: Update this with IPFS CID after uploading metadata
    // Format: ipfs://QmYourCIDHere (points directly to metadata.json file)
    const BASE_URI = "ipfs://bafkreibjitb5ewgyitwqkt7ja4nxhuwhtgmpoidmgpgkcgasltvujxxuze";

    console.log("\n📋 Configuration:");
    console.log("  Payment Token:", PAYMENT_TOKEN);
    console.log("  Mint Price:", ethers.formatEther(MINT_PRICE), "FTHM");
    console.log("  Max Supply:", MAX_SUPPLY.toString());
    console.log("  Treasury:", TREASURY);
    console.log("  Base URI:", BASE_URI);

    // Check if proxy already exists in OpenZeppelin cache
    const openZeppelinPath = path.join(__dirname, "../.openzeppelin/base.json");
    let existingProxy = null;

    if (fs.existsSync(openZeppelinPath)) {
        try {
            const ozManifest = JSON.parse(fs.readFileSync(openZeppelinPath, "utf8"));
            if (ozManifest.proxies && ozManifest.proxies.length > 0) {
                existingProxy = ozManifest.proxies[0].address;
                console.log(`\n⚠️  WARNING: Found existing proxy in cache: ${existingProxy}`);
                console.log(`   This will cause deployment to fail.`);
                console.log(`\n   Options:`);
                console.log(`   1. Delete the proxy entry from .openzeppelin/base.json`);
                console.log(`   2. Use the existing proxy if it's correctly configured`);
                console.log(`   3. Deploy to a new address by clearing the cache\n`);
                throw new Error(`Proxy already exists in OpenZeppelin cache at ${existingProxy}. Clear cache or use existing proxy.`);
            }
        } catch (e) {
            if (e.message.includes("Proxy already exists")) {
                throw e;
            }
            // If JSON parse fails, continue with deployment
        }
    }

    // Deployment
    console.log("\n🔨 Deploying Proxy Contract...");
    const FathomNFT = await ethers.getContractFactory("FathomNFT");

    const nft = await upgrades.deployProxy(
        FathomNFT,
        [PAYMENT_TOKEN, MINT_PRICE, MAX_SUPPLY, TREASURY, BASE_URI],
        {
            initializer: 'initialize',
            kind: 'uups'
        }
    );

    await nft.waitForDeployment();
    const proxyAddress = await nft.getAddress();
    const implAddress = await upgrades.erc1967.getImplementationAddress(proxyAddress);

    console.log("\n✅ Deployment Successful!");
    console.log("  Proxy Address:", proxyAddress);
    console.log("  Implementation:", implAddress);

    // Post-deployment validation
    console.log("\n🔍 Validating Deployment...");
    const mintPrice = await nft.mintPrice();
    const maxSupply = await nft.maxSupply();
    const treasury = await nft.treasury();
    const paymentToken = await nft.paymentToken();

    console.log("  Mint Price:", ethers.formatEther(mintPrice), "FTHM");
    console.log("  Max Supply:", maxSupply.toString());
    console.log("  Treasury:", treasury);
    console.log("  Payment Token:", paymentToken);

    // Verify configuration
    if (mintPrice.toString() !== MINT_PRICE.toString()) {
        throw new Error("Mint price mismatch!");
    }
    if (treasury.toLowerCase() !== TREASURY.toLowerCase()) {
        throw new Error("Treasury address mismatch!");
    }
    if (paymentToken.toLowerCase() !== PAYMENT_TOKEN.toLowerCase()) {
        throw new Error("Payment token mismatch!");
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
            paymentToken: PAYMENT_TOKEN,
            mintPrice: MINT_PRICE.toString(),
            maxSupply: MAX_SUPPLY.toString(),
            treasury: TREASURY,
            baseURI: BASE_URI
        }
    };

    const deploymentDir = path.join(__dirname, "../deployments");
    if (!fs.existsSync(deploymentDir)) {
        fs.mkdirSync(deploymentDir, { recursive: true });
    }

    const filename = `deployment-${Date.now()}.json`;
    fs.writeFileSync(
        path.join(deploymentDir, filename),
        JSON.stringify(deploymentInfo, null, 2)
    );

    console.log("\n💾 Deployment info saved to:", filename);
    console.log("\n📋 IMPORTANT: Run post-deployment helper to track addresses:");
    console.log("   node scripts/post-deployment-update.cjs");
    console.log("\n   This will:");
    console.log("   - Save addresses to latest-deployment.json");
    console.log("   - Show instructions for updating frontend");
    console.log("   - Prepare for future upgrades");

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
    console.log("\n1. Track addresses (RECOMMENDED):");
    console.log("   node scripts/post-deployment-update.cjs");
    console.log("   This creates latest-deployment.json and shows update instructions");
    console.log("\n2. Update frontend constants:");
    console.log("   Edit: src/lib/constants.ts");
    console.log(`   Set: NFT_CONTRACT_ADDRESS = '${proxyAddress}'`);
    console.log("\n3. Verify contract on Basescan:");
    console.log(`   ${(await ethers.provider.getNetwork()).chainId === 8453n ? "https://basescan.org" : "https://sepolia.basescan.org"}/address/${proxyAddress}`);
    console.log("\n4. Test contract functions:");
    console.log("   - mintPrice() → Should return 2M FTHM");
    console.log("   - maxSupply() → Should return 1000");
    console.log("   - treasury() → Should return treasury address");
    console.log("   - tokenURI(0) → Should return BASE_URI");
    console.log("\n5. For future upgrades:");
    console.log("   Add to .env: NFT_PROXY_ADDRESS=" + proxyAddress);
    console.log("   Or run: node scripts/post-deployment-update.cjs (auto-creates latest-deployment.json)");
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
