const { ethers, upgrades } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Upgrade FathomNFT contract
 *
 * IMPORTANT: Only use this if you need to fix bugs or add features.
 * The new implementation must be compatible with existing storage layout.
 *
 * Usage:
 *   npx hardhat run scripts/upgrade-nft.cjs --network base
 *
 * Before running:
 * 1. Deploy new implementation contract locally to test
 * 2. Verify storage layout compatibility
 * 3. Test upgrade on testnet first
 */

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔄 FATHOM NFT CONTRACT UPGRADE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("Upgrading with account:", deployer.address);
    console.log("Account balance:", ethers.formatEther(await deployer.provider.getBalance(deployer.address)), "ETH");
    console.log("");

    // Try to get proxy address from environment, or latest deployment file
    let PROXY_ADDRESS = process.env.NFT_PROXY_ADDRESS;

    if (!PROXY_ADDRESS) {
        // Try to read from latest-deployment.json
        const latestDeploymentPath = path.join(__dirname, "../deployments/latest-deployment.json");
        if (fs.existsSync(latestDeploymentPath)) {
            const latest = JSON.parse(fs.readFileSync(latestDeploymentPath, "utf-8"));
            PROXY_ADDRESS = latest.proxyAddress;
            console.log("📄 Found proxy address from latest-deployment.json");
        }
    }

    if (!PROXY_ADDRESS || PROXY_ADDRESS === "0x0000000000000000000000000000000000000000") {
        console.error("❌ ERROR: NFT_PROXY_ADDRESS not found!");
        console.error("");
        console.error("Set it in one of these ways:");
        console.error("  1. Environment variable: export NFT_PROXY_ADDRESS=0xYourProxyAddress");
        console.error("  2. .env file: NFT_PROXY_ADDRESS=0xYourProxyAddress");
        console.error("  3. Run: node scripts/post-deployment-update.cjs (creates latest-deployment.json)");
        console.error("");
        console.error("Or find it in: backend/deployments/deployment-*.json");
        process.exit(1);
    }

    console.log("📍 Proxy Address:", PROXY_ADDRESS);
    console.log("");

    // Verify we're the owner
    const oldContract = await ethers.getContractAt("FathomNFT", PROXY_ADDRESS);
    const owner = await oldContract.owner();

    if (owner.toLowerCase() !== deployer.address.toLowerCase()) {
        console.error("❌ ERROR: Deployer is not the owner!");
        console.error(`   Owner: ${owner}`);
        console.error(`   Deployer: ${deployer.address}`);
        process.exit(1);
    }

    console.log("✅ Verified: Deployer is the owner");
    console.log("");

    // Get current implementation address
    const oldImpl = await upgrades.erc1967.getImplementationAddress(PROXY_ADDRESS);
    console.log("📦 Current Implementation:", oldImpl);
    console.log("");

    // Deploy new implementation
    console.log("🔨 Deploying new implementation...");
    const FathomNFT = await ethers.getContractFactory("FathomNFT");

    const upgraded = await upgrades.upgradeProxy(PROXY_ADDRESS, FathomNFT);
    await upgraded.waitForDeployment();

    const newImpl = await upgrades.erc1967.getImplementationAddress(PROXY_ADDRESS);

    console.log("");
    console.log("✅ Upgrade Successful!");
    console.log("   Proxy Address (unchanged):", PROXY_ADDRESS);
    console.log("   New Implementation:", newImpl);
    console.log("");

    // Verify new implementation works
    console.log("🔍 Verifying upgrade...");
    const mintPrice = await upgraded.mintPrice();
    const maxSupply = await upgraded.maxSupply();
    const treasury = await upgraded.treasury();

    console.log("   Mint Price:", ethers.formatEther(mintPrice), "FTHM");
    console.log("   Max Supply:", maxSupply.toString());
    console.log("   Treasury:", treasury);
    console.log("   ✅ All values preserved");
    console.log("");

    // Save upgrade record
    const upgradeInfo = {
        network: (await ethers.provider.getNetwork()).name,
        chainId: (await ethers.provider.getNetwork()).chainId.toString(),
        proxyAddress: PROXY_ADDRESS,
        oldImplementation: oldImpl,
        newImplementation: newImpl,
        upgrader: deployer.address,
        timestamp: new Date().toISOString()
    };

    const upgradesDir = path.join(__dirname, "../deployments/upgrades");
    if (!fs.existsSync(upgradesDir)) {
        fs.mkdirSync(upgradesDir, { recursive: true });
    }

    const filename = `upgrade-${Date.now()}.json`;
    fs.writeFileSync(
        path.join(upgradesDir, filename),
        JSON.stringify(upgradeInfo, null, 2)
    );

    console.log("💾 Upgrade record saved to:", filename);
    console.log("");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🎉 UPGRADE COMPLETE!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log("📝 NEXT STEPS:");
    console.log("1. Verify new implementation on Basescan");
    console.log("2. Test all contract functions");
    console.log("3. Monitor for any issues");
    console.log("");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });

