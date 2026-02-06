const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: '../.env.local' });
require("dotenv").config({ path: '../.env' });

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 PRE-DEPLOYMENT VERIFICATION");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const errors = [];
    const warnings = [];

    // 1. Check Environment Variables
    console.log("1️⃣  Checking Environment Variables...");
    if (!process.env.FATHM_EVM_PRIVATE_KEY) {
        errors.push("❌ FATHM_EVM_PRIVATE_KEY not set in .env.local");
    } else {
        console.log("   ✅ FATHM_EVM_PRIVATE_KEY is set");
    }

    if (!process.env.BASESCAN_API_KEY) {
        warnings.push("⚠️  BASESCAN_API_KEY not set (contract verification will fail)");
    } else {
        console.log("   ✅ BASESCAN_API_KEY is set");
    }

    // 2. Check Wallet Balance
    console.log("\n2️⃣  Checking Deployer Wallet...");
    const [deployer] = await ethers.getSigners();
    const balance = await ethers.provider.getBalance(deployer.address);
    const balanceEth = ethers.formatEther(balance);

    console.log(`   Deployer Address: ${deployer.address}`);
    console.log(`   Balance: ${balanceEth} ETH`);

    if (parseFloat(balanceEth) < 0.01) {
        errors.push(`❌ Insufficient balance: ${balanceEth} ETH (need at least 0.01 ETH)`);
    } else {
        console.log("   ✅ Sufficient balance for deployment");
    }

    // 3. Check Network
    console.log("\n3️⃣  Checking Network...");
    const network = await ethers.provider.getNetwork();
    console.log(`   Network: ${network.name}`);
    console.log(`   Chain ID: ${network.chainId}`);

    if (network.chainId !== 8453n) {
        errors.push(`❌ Wrong network! Expected Base Mainnet (8453), got ${network.chainId}`);
    } else {
        console.log("   ✅ Connected to Base Mainnet");
    }

    // 4. Verify Contract Compiles
    console.log("\n4️⃣  Verifying Contract Compilation...");
    try {
        await ethers.getContractFactory("FathomNFT");
        console.log("   ✅ Contract compiles successfully");
    } catch (error) {
        errors.push(`❌ Contract compilation failed: ${error.message}`);
    }

    // 5. Check Deployment Script Configuration
    console.log("\n5️⃣  Checking Deployment Script Configuration...");
    const deployScript = path.join(__dirname, "deploy-nft.cjs");
    const scriptContent = fs.readFileSync(deployScript, "utf8");

    // Check for placeholder BASE_URI
    if (scriptContent.includes("PLACEHOLDER_UPDATE_AFTER_METADATA_UPLOAD")) {
        errors.push("❌ BASE_URI still contains placeholder! Update with IPFS CID before deployment");
    } else if (scriptContent.includes("ipfs://")) {
        console.log("   ✅ BASE_URI appears to be set with IPFS CID");
    } else {
        warnings.push("⚠️  BASE_URI may not be set correctly");
    }

    // Check configuration values
    const paymentTokenMatch = scriptContent.match(/PAYMENT_TOKEN\s*=\s*"([^"]+)"/);
    const mintPriceMatch = scriptContent.match(/MINT_PRICE\s*=\s*parseEther\("([^"]+)"\)/);
    const maxSupplyMatch = scriptContent.match(/MAX_SUPPLY\s*=\s*(\d+)n/);
    const treasuryMatch = scriptContent.match(/TREASURY\s*=\s*"([^"]+)"/);

    if (paymentTokenMatch) {
        const expectedToken = "0x945320509683cfc75190684a8d258e8711353b07";
        if (paymentTokenMatch[1].toLowerCase() !== expectedToken.toLowerCase()) {
            errors.push(`❌ Payment token mismatch! Expected ${expectedToken}, got ${paymentTokenMatch[1]}`);
        } else {
            console.log(`   ✅ Payment Token: ${paymentTokenMatch[1]}`);
        }
    }

    if (mintPriceMatch) {
        if (mintPriceMatch[1] !== "1000000") {
            errors.push(`❌ Mint price mismatch! Expected 1000000, got ${mintPriceMatch[1]}`);
        } else {
            console.log(`   ✅ Mint Price: ${mintPriceMatch[1]} FTHM`);
        }
    }

    if (maxSupplyMatch) {
        if (maxSupplyMatch[1] !== "1000") {
            errors.push(`❌ Max supply mismatch! Expected 1000, got ${maxSupplyMatch[1]}`);
        } else {
            console.log(`   ✅ Max Supply: ${maxSupplyMatch[1]}`);
        }
    }

    if (treasuryMatch) {
        const expectedTreasury = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
        if (treasuryMatch[1].toLowerCase() !== expectedTreasury.toLowerCase()) {
            errors.push(`❌ Treasury address mismatch! Expected ${expectedTreasury}, got ${treasuryMatch[1]}`);
        } else {
            console.log(`   ✅ Treasury: ${treasuryMatch[1]}`);
        }
    }

    // 6. Check if contract is upgradeable
    console.log("\n6️⃣  Verifying Upgradeability...");
    const contractPath = path.join(__dirname, "../contracts/FathomNFT.sol");
    const contractContent = fs.readFileSync(contractPath, "utf8");

    if (contractContent.includes("UUPSUpgradeable")) {
        console.log("   ✅ Contract uses UUPS upgradeable pattern");
    } else {
        errors.push("❌ Contract is not upgradeable!");
    }

    if (contractContent.includes("_authorizeUpgrade")) {
        console.log("   ✅ Upgrade authorization is protected");
    } else {
        errors.push("❌ Upgrade authorization not found!");
    }

    // 7. Summary
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📊 VERIFICATION SUMMARY");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    if (warnings.length > 0) {
        console.log("⚠️  WARNINGS:");
        warnings.forEach(w => console.log(`   ${w}`));
        console.log("");
    }

    if (errors.length > 0) {
        console.log("❌ ERRORS (MUST FIX BEFORE DEPLOYMENT):");
        errors.forEach(e => console.log(`   ${e}`));
        console.log("\n🚫 DEPLOYMENT BLOCKED - Please fix errors above");
        process.exit(1);
    } else {
        console.log("✅ ALL CHECKS PASSED!");
        console.log("\n🚀 Ready to deploy to Base Mainnet");
        console.log("   Run: npm run nft:deploy-mainnet");
        console.log("\n");
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });










