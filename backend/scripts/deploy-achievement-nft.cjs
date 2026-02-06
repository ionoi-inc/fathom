const { ethers, upgrades, run } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Fathom Achievement NFT Deployment Script
 * 
 * Path: backend/scripts/deploy-achievement-nft.cjs
 */

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🚀 FATHOM ABYSS PIONEER NFT DEPLOYMENT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("Deploying with account:", deployer.address);

    const balance = await deployer.provider.getBalance(deployer.address);
    console.log("Account balance:", ethers.formatEther(balance), "ETH");

    // Configuration
    // Use environment variable if provided (for automation), otherwise fall back to placeholder
    const METADATA_CID = process.env.METADATA_CID || "QmPLACEHOLDER_UPDATE_WITH_METADATA_CID";
    const BASE_URI = `ipfs://${METADATA_CID}`;
    const SIGNER_ADDRESS = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126"; // FATHM Agent EVM Address

    console.log("\n📋 Configuration:");
    console.log("  Base URI:", BASE_URI);
    console.log("  Signer Address:", SIGNER_ADDRESS);
    console.log("  Owner:", deployer.address);

    // Deployment
    console.log("\n🔨 Deploying Proxy Contract...");
    const FathomAchievementNFT = await ethers.getContractFactory("FathomAchievementNFT");

    const nft = await upgrades.deployProxy(
        FathomAchievementNFT,
        [BASE_URI, SIGNER_ADDRESS, deployer.address],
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

    // Save deployment info (Project Tracking System)
    const network = await ethers.provider.getNetwork();
    const networkName = network.chainId === 8453n ? "base" : "baseSepolia";

    const deploymentInfo = {
        network: networkName,
        chainId: network.chainId.toString(),
        proxyAddress,
        implementationAddress: implAddress,
        deployer: deployer.address,
        timestamp: new Date().toISOString(),
        config: {
            baseURI: BASE_URI,
            signerAddress: SIGNER_ADDRESS
        }
    };

    const deploymentDir = path.join(__dirname, "../deployments");
    if (!fs.existsSync(deploymentDir)) fs.mkdirSync(deploymentDir, { recursive: true });

    // 1. Network-specific file
    const networkFile = `${networkName}-achievement-nft.json`;
    fs.writeFileSync(path.join(deploymentDir, networkFile), JSON.stringify(deploymentInfo, null, 2));

    // 2. Latest reference
    fs.writeFileSync(path.join(deploymentDir, "latest-deployment.json"), JSON.stringify({
        proxyAddress,
        implementationAddress: implAddress,
        network: networkName,
        deploymentFile: networkFile,
        timestamp: deploymentInfo.timestamp
    }, null, 2));

    // 3. Update master tracking file
    const allContractsPath = path.join(deploymentDir, "all-contracts.json");
    let allContracts = {};
    if (fs.existsSync(allContractsPath)) {
        allContracts = JSON.parse(fs.readFileSync(allContractsPath, "utf8"));
    } else {
        allContracts = { network: networkName, lastUpdated: new Date().toISOString() };
    }

    if (!allContracts[networkName]) allContracts[networkName] = {};
    allContracts[networkName].achievementNft = {
        proxy: proxyAddress,
        implementation: implAddress,
        deployed: deploymentInfo.timestamp,
        config: deploymentInfo.config
    };
    allContracts.lastUpdated = new Date().toISOString();
    fs.writeFileSync(allContractsPath, JSON.stringify(allContracts, null, 2));

    console.log("\n💾 Deployment tracked in all-contracts.json");

    // Verification
    console.log("\n⏳ Waiting 30 seconds for indexing...");
    await new Promise(resolve => setTimeout(resolve, 30000));

    try {
        await run("verify:verify", {
            address: implAddress,
            constructorArguments: []
        });
        console.log("✅ Implementation verified on Basescan!");
    } catch (error) {
        console.error("❌ Verification failed:", error.message);
    }

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🎉 ALL DONE!");
    console.log("Proxy:", proxyAddress);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

main().catch(console.error);
