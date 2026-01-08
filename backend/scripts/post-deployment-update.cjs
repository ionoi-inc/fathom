const fs = require("fs");
const path = require("path");

/**
 * Post-Deployment Helper Script
 *
 * After deployment, this script helps you:
 * 1. Extract proxy address from deployment JSON
 * 2. Update frontend constants automatically
 * 3. Set environment variable for upgrades
 */

async function main() {
    const updateFrontend = process.argv.includes("--update-frontend");

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📋 POST-DEPLOYMENT ADDRESS TRACKING");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    const deploymentsDir = path.join(__dirname, "../deployments");

    // Find latest deployment file
    const files = fs.readdirSync(deploymentsDir)
        .filter(f => f.startsWith("deployment-") && f.endsWith(".json"))
        .sort()
        .reverse(); // Most recent first

    if (files.length === 0) {
        console.error("❌ No deployment files found!");
        console.error("   Run deployment first: npm run nft:deploy-mainnet");
        process.exit(1);
    }

    const latestFile = files[0];
    const deploymentPath = path.join(deploymentsDir, latestFile);
    const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf-8"));

    console.log("📄 Latest deployment:", latestFile);
    console.log("");

    const proxyAddress = deployment.proxyAddress;
    const implAddress = deployment.implementationAddress;
    const network = deployment.network || deployment.chainId;

    console.log("📍 DEPLOYED ADDRESSES:");
    console.log("   Proxy Address:        ", proxyAddress);
    console.log("   Implementation:       ", implAddress);
    console.log("   Network:              ", network);
    console.log("   Deployment Time:      ", deployment.timestamp);
    console.log("");

    // Save to latest-deployment.json for easy reference
    const latestPath = path.join(deploymentsDir, "latest-deployment.json");
    fs.writeFileSync(latestPath, JSON.stringify({
        proxyAddress,
        implementationAddress: implAddress,
        network,
        deploymentFile: latestFile,
        timestamp: deployment.timestamp,
        config: deployment.config
    }, null, 2));

    console.log("✅ Saved to latest-deployment.json for easy reference");
    console.log("");

    // Show instructions for frontend update
    const constantsPath = path.join(__dirname, "../../src/lib/constants.ts");
    if (fs.existsSync(constantsPath)) {
        const constantsContent = fs.readFileSync(constantsPath, "utf-8");
        const currentMatch = constantsContent.match(/NFT_CONTRACT_ADDRESS\s*=\s*['"]([^'"]+)['"]/);
        const currentAddress = currentMatch ? currentMatch[1] : "NOT_FOUND";

        console.log("📝 FRONTEND UPDATE:");
        console.log("");
        console.log("   Current NFT_CONTRACT_ADDRESS:", currentAddress);
        console.log(`   New address: ${proxyAddress}`);
        console.log("");

        if (currentAddress !== proxyAddress) {
            if (updateFrontend) {
                // Auto-update frontend constants
                const updatedContent = constantsContent.replace(
                    /NFT_CONTRACT_ADDRESS\s*=\s*['"][^'"]+['"]/,
                    `NFT_CONTRACT_ADDRESS = '${proxyAddress}'`
                );
                fs.writeFileSync(constantsPath, updatedContent);
                console.log("   ✅ Auto-updated frontend constants!");
            } else {
                console.log("   ⚠️  Address mismatch - Update needed!");
                console.log("");
                console.log("   To auto-update (recommended):");
                console.log(`   node scripts/post-deployment-update.cjs --update-frontend`);
                console.log("");
                console.log("   Or manually edit: src/lib/constants.ts");
                console.log(`   Change NFT_CONTRACT_ADDRESS to: ${proxyAddress}`);
            }
        } else {
            console.log("   ✅ Frontend already has correct address!");
        }
        console.log("");
    }

    // Show instructions for upgrade script
    console.log("🔄 FOR FUTURE UPGRADES:");
    console.log("");
    console.log("   Option 1: Set environment variable");
    console.log(`   export NFT_PROXY_ADDRESS=${proxyAddress}`);
    console.log("   npx hardhat run scripts/upgrade-nft.cjs --network base");
    console.log("");
    console.log("   Option 2: Update .env file");
    console.log(`   NFT_PROXY_ADDRESS=${proxyAddress}`);
    console.log("");

    // Show verification commands
    console.log("🔍 VERIFY ON BASESCAN:");
    console.log(`   Proxy: https://basescan.org/address/${proxyAddress}`);
    console.log(`   Implementation: https://basescan.org/address/${implAddress}`);
    console.log("");

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ Addresses tracked and saved!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
}

main().catch(console.error);

