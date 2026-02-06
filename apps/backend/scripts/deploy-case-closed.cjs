const { ethers, upgrades, run } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Deployment script for "Case Closed!" NFT reward
 */
async function main() {
    const signers = await ethers.getSigners();
    if (!signers || signers.length === 0) {
        console.error("❌ ERROR: No signers found!");
        process.exit(1);
    }

    const [deployer] = signers;
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🚀 CASE CLOSED! NFT DEPLOYMENT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("Deploying with account:", deployer.address);

    try {
        const balance = await deployer.provider.getBalance(deployer.address);
        console.log("Account balance:", ethers.formatEther(balance), "ETH");
    } catch (error) {
        console.error("❌ Error fetching balance:", error.message);
    }

    // Configuration
    const FATHOM_TOKEN = "0x945320509683cfc75190684a8d258e8711353b07"; // FATHOM on Base
    const MAX_SUPPLY = 5000n; // 5000 NFT supply

    // CID points to metadata.json for the gift NFT
    const BASE_URI = "ipfs://bafkreibh4prgrg32ehds5i4w3maul2z6jybyio5gkychjlforc7afktjo4/metadata.json";

    console.log("\n📋 Configuration:");
    console.log("  Fathom Token:", FATHOM_TOKEN);
    console.log("  Max Supply:", MAX_SUPPLY.toString());
    console.log("  Base URI:", BASE_URI);

    // Deployment
    console.log("\n🔨 Deploying Proxy Contract...");
    const CaseClosedNFT = await ethers.getContractFactory("CaseClosedNFT");

    const nft = await upgrades.deployProxy(
        CaseClosedNFT,
        [FATHOM_TOKEN, MAX_SUPPLY, BASE_URI],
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

    // Save deployment info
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
            fathomToken: FATHOM_TOKEN,
            maxSupply: MAX_SUPPLY.toString(),
            baseURI: BASE_URI
        }
    };

    const deploymentDir = path.join(__dirname, "../deployments");
    if (!fs.existsSync(deploymentDir)) {
        fs.mkdirSync(deploymentDir, { recursive: true });
    }

    // Save to network-specific file
    const networkFile = `${networkName}-case-closed.json`;
    fs.writeFileSync(path.join(deploymentDir, networkFile), JSON.stringify(deploymentInfo, null, 2));

    // Update master all-contracts.json
    const allContractsPath = path.join(deploymentDir, "all-contracts.json");
    let allContracts = {};
    if (fs.existsSync(allContractsPath)) {
        try {
            allContracts = JSON.parse(fs.readFileSync(allContractsPath, "utf8"));
        } catch (e) {
            allContracts = {};
        }
    }

    if (!allContracts[networkName]) allContracts[networkName] = {};
    allContracts[networkName].caseClosedNFT = {
        proxy: proxyAddress,
        implementation: implAddress,
        deployed: deploymentInfo.timestamp,
        config: deploymentInfo.config
    };
    allContracts.lastUpdated = new Date().toISOString();

    fs.writeFileSync(allContractsPath, JSON.stringify(allContracts, null, 2));
    console.log("\n💾 Deployment info saved to:", networkFile, "and master tracking file.");

    // Verification
    console.log("\n⏳ Waiting for indexing (30s)...");
    await new Promise(resolve => setTimeout(resolve, 30000));

    try {
        await run("verify:verify", {
            address: implAddress,
            constructorArguments: []
        });
        console.log("✅ Implementation verified on Basescan!");
    } catch (error) {
        console.log("ℹ️ Verification skipped or failed:", error.message);
    }

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🎉 DEPLOYMENT READY!");
    console.log(`📍 Proxy: ${proxyAddress}`);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
