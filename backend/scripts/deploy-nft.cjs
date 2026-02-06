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
    // ============================================================================
    // ADDRESS TRACKING SYSTEM:
    // ============================================================================
    // All contract addresses are saved to multiple locations for safety:
    //
    // 1. Network-specific file: deployments/base-nft.json (or baseSepolia-nft.json)
    //    - Primary location for this deployment
    //    - Network-specific, easy to find
    //    - Used by upgrade scripts
    //
    // 2. Timestamped backup: deployments/deployment-{timestamp}.json
    //    - Historical record of all deployments
    //    - Useful for tracking deployment history
    //
    // 3. Latest reference: deployments/latest-deployment.json
    //    - Created by post-deployment-update.cjs script
    //    - Quick reference for most recent deployment
    //
    // TO UPDATE ADDRESSES:
    // - Frontend: Edit src/lib/constants.ts → NFT_CONTRACT_ADDRESS
    // - Environment: Set NFT_PROXY_ADDRESS in .env for upgrade scripts
    // - Always use PROXY address (not implementation) for interactions
    // ============================================================================

    const network = await ethers.provider.getNetwork();
    const networkName = network.chainId === 8453n ? "base" :
                       network.chainId === 84532n ? "baseSepolia" :
                       network.name || "unknown";

    const deploymentInfo = {
        network: networkName,
        chainId: network.chainId.toString(),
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
        },
        explorer: {
            proxy: `https://${networkName === "base" ? "basescan.org" : "sepolia.basescan.org"}/address/${proxyAddress}`,
            implementation: `https://${networkName === "base" ? "basescan.org" : "sepolia.basescan.org"}/address/${implAddress}`
        },
        // IMPORTANT: Always use proxyAddress for frontend and interactions
        // The implementation address is only needed for upgrades
        notes: {
            frontendConstant: "src/lib/constants.ts → NFT_CONTRACT_ADDRESS",
            envVariable: "NFT_PROXY_ADDRESS (for upgrade scripts)",
            upgradeScript: "Use proxyAddress with upgrades.upgradeProxy()"
        }
    };

    const deploymentDir = path.join(__dirname, "../deployments");
    if (!fs.existsSync(deploymentDir)) {
        fs.mkdirSync(deploymentDir, { recursive: true });
    }

    // Save to network-specific file (primary location)
    const networkFile = `${networkName}-nft.json`;
    const networkPath = path.join(deploymentDir, networkFile);
    fs.writeFileSync(networkPath, JSON.stringify(deploymentInfo, null, 2));
    console.log("\n💾 Deployment info saved to:", networkFile, "(PRIMARY LOCATION)");

    // Also save timestamped backup for history
    const timestampFile = `deployment-${Date.now()}.json`;
    fs.writeFileSync(
        path.join(deploymentDir, timestampFile),
        JSON.stringify(deploymentInfo, null, 2)
    );
    console.log("💾 Backup saved to:", timestampFile, "(HISTORICAL RECORD)");

    // Create/update latest-deployment.json for quick reference
    const latestPath = path.join(deploymentDir, "latest-deployment.json");
    fs.writeFileSync(latestPath, JSON.stringify({
        proxyAddress,
        implementationAddress: implAddress,
        network: networkName,
        chainId: network.chainId.toString(),
        deploymentFile: networkFile,
        timestamp: deploymentInfo.timestamp,
        config: deploymentInfo.config
    }, null, 2));
    console.log("💾 Latest reference saved to: latest-deployment.json");

    // Update master contracts tracking file
    const allContractsPath = path.join(deploymentDir, "all-contracts.json");
    let allContracts = {};
    if (fs.existsSync(allContractsPath)) {
        allContracts = JSON.parse(fs.readFileSync(allContractsPath, "utf8"));
    } else {
        allContracts = {
            network: networkName,
            chainId: network.chainId.toString(),
            lastUpdated: new Date().toISOString()
        };
        allContracts[networkName] = {};
    }

    if (!allContracts[networkName]) allContracts[networkName] = {};
    allContracts[networkName].nft = {
        proxy: proxyAddress,
        implementation: implAddress,
        deployed: deploymentInfo.timestamp,
        explorer: deploymentInfo.explorer,
        config: deploymentInfo.config,
        notes: {
            frontendConstant: "src/lib/constants.ts → NFT_CONTRACT_ADDRESS",
            useProxy: "Always use PROXY address for interactions"
        }
    };
    allContracts.lastUpdated = new Date().toISOString();

    fs.writeFileSync(allContractsPath, JSON.stringify(allContracts, null, 2));
    console.log("💾 Master contracts file updated: all-contracts.json");
    console.log("");

    console.log("📋 ADDRESS TRACKING:");
    console.log("   ✅ Network-specific: deployments/" + networkFile);
    console.log("   ✅ Historical backup: deployments/" + timestampFile);
    console.log("   ✅ Latest reference: deployments/latest-deployment.json");
    console.log("");
    console.log("💡 OPTIONAL: Run post-deployment helper for frontend auto-update:");
    console.log("   node scripts/post-deployment-update.cjs --update-frontend");
    console.log("   (This will auto-update src/lib/constants.ts if needed)");

    // Contract Verification (using Etherscan API v2)
    console.log("\n⏳ Waiting 30 seconds before verification...");
    console.log("   (Waiting for contract to be indexed on Basescan)");
    await new Promise(resolve => setTimeout(resolve, 30000));

    console.log("🔐 Verifying Implementation Contract (Etherscan API v2)...");
    try {
        await run("verify:verify", {
            address: implAddress,
            constructorArguments: [] // Upgradeable contracts have empty constructor
        });
        console.log("✅ Implementation verified on Basescan!");
    } catch (error) {
        if (error.message.includes("Already Verified")) {
            console.log("ℹ️  Contract already verified");
        } else {
            console.error("❌ Verification failed:", error.message);
            console.error("   You can verify manually at: https://basescan.org/address/" + implAddress);
            console.error("   Make sure BASESCAN_API_KEY is set in your .env file");
        }
    }

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🎉 DEPLOYMENT COMPLETE!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log("📍 IMPORTANT ADDRESSES:");
    console.log(`   Proxy Address:        ${proxyAddress} ⭐ USE THIS FOR ALL INTERACTIONS`);
    console.log(`   Implementation:       ${implAddress} (only needed for upgrades)`);
    console.log("");
    console.log("💾 ADDRESSES SAVED TO:");
    console.log(`   ✅ Primary: deployments/${networkFile}`);
    console.log(`   ✅ Backup: deployments/${timestampFile}`);
    console.log(`   ✅ Latest: deployments/latest-deployment.json`);
    console.log("");
    console.log("📋 POST-DEPLOYMENT ACTIONS:");
    console.log("");
    console.log("1. Update Frontend Constants:");
    console.log("   File: src/lib/constants.ts");
    console.log(`   Change: NFT_CONTRACT_ADDRESS = '${proxyAddress}'`);
    console.log("   OR run: node scripts/post-deployment-update.cjs --update-frontend");
    console.log("");
    console.log("2. Verify Contract on Basescan:");
    console.log(`   Proxy: ${deploymentInfo.explorer.proxy}`);
    console.log(`   Implementation: ${deploymentInfo.explorer.implementation}`);
    console.log("");
    console.log("3. Test Contract Functions:");
    console.log("   - mintPrice() → Should return 2M FTHM");
    console.log("   - maxSupply() → Should return 1000");
    console.log("   - treasury() → Should return treasury address");
    console.log("   - tokenURI(0) → Should return BASE_URI");
    console.log("");
    console.log("4. For Future Upgrades:");
    console.log("   Option A: Set in .env file");
    console.log(`   NFT_PROXY_ADDRESS=${proxyAddress}`);
    console.log("");
    console.log("   Option B: Use network-specific file (recommended)");
    console.log(`   Scripts automatically read from: deployments/${networkFile}`);
    console.log("");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
