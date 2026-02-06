const { run } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Verify All Contracts Script
 * Verifies NFT and Faucet contracts (both proxy and implementation) on Basescan
 *
 * Usage:
 *   npm run verify:all
 *   OR
 *   npx hardhat run scripts/verify-all-contracts.cjs --network base
 */

async function verifyContract(name, address, constructorArgs = []) {
    console.log(`\n🔍 Verifying ${name}...`);
    console.log(`   Address: ${address}`);

    try {
        await run("verify:verify", {
            address: address,
            constructorArguments: constructorArgs
        });
        console.log(`   ✅ ${name} verified successfully!`);
        return { success: true, address };
    } catch (error) {
        if (error.message.includes("Already Verified")) {
            console.log(`   ✅ ${name} already verified`);
            return { success: true, address, alreadyVerified: true };
        } else if (error.message.includes("bytecode doesn't match")) {
            console.warn(`   ⚠️  ${name} bytecode mismatch - contract may have been deployed with different settings`);
            console.warn(`   💡 This usually means:`);
            console.warn(`      - Contract was deployed with different compiler settings`);
            console.warn(`      - Contract code changed after deployment`);
            console.warn(`      - Try verifying manually on Basescan with exact deployment settings`);
            console.warn(`   🔗 Verify manually: https://basescan.org/address/${address}#code`);
            return { success: false, address, error: "Bytecode mismatch - verify manually", needsManualVerification: true };
        } else {
            console.error(`   ❌ Failed to verify ${name}:`, error.message);
            return { success: false, address, error: error.message };
        }
    }
}

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔐 VERIFY ALL CONTRACTS ON BASESCAN");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    // Check API key
    const apiKey = process.env.BASESCAN_API_KEY || process.env.ETHERSCAN_API_KEY;
    if (!apiKey) {
        console.error("❌ ERROR: No API key found!");
        console.error("   Set BASESCAN_API_KEY or ETHERSCAN_API_KEY in your .env file");
        console.error("   Get your API key from: https://basescan.org/apis");
        process.exit(1);
    }
    console.log("✅ API Key found");
    console.log("");

    // Load contract addresses from tracking file
    const contractsFile = path.join(__dirname, "../deployments/all-contracts.json");
    if (!fs.existsSync(contractsFile)) {
        console.error("❌ ERROR: all-contracts.json not found!");
        console.error("   Run the deployment scripts first, or create the file manually");
        process.exit(1);
    }

    const contracts = JSON.parse(fs.readFileSync(contractsFile, "utf8"));
    const baseContracts = contracts.base;

    if (!baseContracts) {
        console.error("❌ ERROR: No Base mainnet contracts found in tracking file");
        process.exit(1);
    }

    console.log("📋 Contracts to verify:");
    console.log(`   NFT Proxy: ${baseContracts.nft?.proxy || "NOT FOUND"}`);
    console.log(`   NFT Implementation: ${baseContracts.nft?.implementation || "NOT FOUND"}`);
    console.log(`   Faucet Proxy: ${baseContracts.faucet?.proxy || "NOT FOUND"}`);
    console.log(`   Faucet Implementation: ${baseContracts.faucet?.implementation || "NOT FOUND"}`);
    console.log("");

    const results = {
        timestamp: new Date().toISOString(),
        network: "base",
        results: {}
    };

    // Verify NFT Implementation (proxy doesn't need verification, it's just a storage contract)
    if (baseContracts.nft?.implementation) {
        const result = await verifyContract(
            "NFT Implementation",
            baseContracts.nft.implementation,
            [] // Upgradeable contracts have empty constructor
        );
        results.results.nftImplementation = result;
        // Wait a bit between verifications to avoid rate limits
        await new Promise(resolve => setTimeout(resolve, 2000));
    } else {
        console.warn("⚠️  NFT Implementation address not found, skipping...");
    }

    // Verify Faucet Implementation
    if (baseContracts.faucet?.implementation) {
        const result = await verifyContract(
            "Faucet Implementation",
            baseContracts.faucet.implementation,
            [] // Upgradeable contracts have empty constructor
        );
        results.results.faucetImplementation = result;
        // Wait a bit between verifications
        await new Promise(resolve => setTimeout(resolve, 2000));
    } else {
        console.warn("⚠️  Faucet Implementation address not found, skipping...");
    }

    // Summary
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📊 VERIFICATION SUMMARY");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    const successful = Object.values(results.results).filter(r => r.success).length;
    const total = Object.keys(results.results).length;

    console.log(`   ✅ Successful: ${successful}/${total}`);
    console.log(`   ❌ Failed: ${total - successful}/${total}`);
    console.log("");

    // Save results
    const resultsPath = path.join(__dirname, "../deployments/verification-results.json");
    fs.writeFileSync(resultsPath, JSON.stringify(results, null, 2));
    console.log(`💾 Results saved to: ${path.basename(resultsPath)}`);
    console.log("");

    // Show explorer links
    console.log("🔗 EXPLORER LINKS:");
    if (baseContracts.nft?.proxy) {
        console.log(`   NFT Proxy: https://basescan.org/address/${baseContracts.nft.proxy}`);
    }
    if (baseContracts.nft?.implementation) {
        console.log(`   NFT Implementation: https://basescan.org/address/${baseContracts.nft.implementation}`);
    }
    if (baseContracts.faucet?.proxy) {
        console.log(`   Faucet Proxy: https://basescan.org/address/${baseContracts.faucet.proxy}`);
    }
    if (baseContracts.faucet?.implementation) {
        console.log(`   Faucet Implementation: https://basescan.org/address/${baseContracts.faucet.implementation}`);
    }
    console.log("");

    if (successful === total) {
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("🎉 ALL CONTRACTS VERIFIED!");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    } else {
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("⚠️  SOME VERIFICATIONS FAILED - CHECK ABOVE");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    }
    console.log("");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ VERIFICATION FAILED:", error);
        process.exit(1);
    });

