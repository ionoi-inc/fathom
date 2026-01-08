const { ethers, upgrades } = require("hardhat");
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: require("path").resolve(__dirname, "../../.env.local") });

async function main() {
    const EXISTING_PROXY = "0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E";

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 VERIFYING EXISTING PROXY");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Expected configuration
    const EXPECTED_PAYMENT_TOKEN = "0x945320509683cfc75190684a8d258e8711353b07";
    const EXPECTED_MINT_PRICE = ethers.parseEther("2000000");
    const EXPECTED_MAX_SUPPLY = 1000n;
    const EXPECTED_TREASURY = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
    const EXPECTED_BASE_URI = "ipfs://bafkreibjitb5ewgyitwqkt7ja4nxhuwhtgmpoidmgpgkcgasltvujxxuze";

    // Connect to existing proxy
    const FathomNFT = await ethers.getContractFactory("FathomNFT");
    const nft = FathomNFT.attach(EXISTING_PROXY);

    // Verify it's a valid proxy
    let implAddress;
    try {
        implAddress = await upgrades.erc1967.getImplementationAddress(EXISTING_PROXY);
        console.log("✅ Proxy is valid");
        console.log(`   Proxy: ${EXISTING_PROXY}`);
        console.log(`   Implementation: ${implAddress}\n`);
    } catch (error) {
        console.error("❌ ERROR: Not a valid ERC1967 proxy!");
        console.error(`   ${error.message}`);
        process.exit(1);
    }

    // Check current configuration
    console.log("📋 Verifying Configuration...\n");

    let mintPrice, maxSupply, treasury, paymentToken, tokenURI;

    try {
        mintPrice = await nft.mintPrice();
        maxSupply = await nft.maxSupply();
        treasury = await nft.treasury();
        paymentToken = await nft.paymentToken();

        // Try to get tokenURI - may fail if contract not initialized or no tokens minted
        try {
            tokenURI = await nft.tokenURI(0);
        } catch (e) {
            // If tokenURI fails, try to get baseURI through other means or skip
            console.log("⚠️  Note: tokenURI(0) call failed (contract may not be initialized or no tokens minted yet)");
            tokenURI = "N/A - cannot verify";
        }
    } catch (error) {
        console.error("❌ ERROR: Contract appears to not be initialized!");
        console.error(`   ${error.message}`);
        console.error("\n⚠️  The proxy exists but initialize() was never called.");
        console.error("   You may need to initialize it manually.\n");
        process.exit(1);
    }

    console.log(`  Mint Price: ${ethers.formatEther(mintPrice)} FTHM (expected: 2M FTHM)`);
    console.log(`  Max Supply: ${maxSupply.toString()} (expected: 1000)`);
    console.log(`  Treasury: ${treasury}`);
    console.log(`  Payment Token: ${paymentToken}`);
    console.log(`  Token URI (0): ${tokenURI}\n`);

    // Validate configuration
    let allCorrect = true;

    if (mintPrice.toString() !== EXPECTED_MINT_PRICE.toString()) {
        console.error(`❌ Mint Price MISMATCH: Expected ${ethers.formatEther(EXPECTED_MINT_PRICE)}, got ${ethers.formatEther(mintPrice)}`);
        allCorrect = false;
    } else {
        console.log(`✅ Mint Price: CORRECT`);
    }

    if (maxSupply.toString() !== EXPECTED_MAX_SUPPLY.toString()) {
        console.error(`❌ Max Supply MISMATCH: Expected ${EXPECTED_MAX_SUPPLY}, got ${maxSupply}`);
        allCorrect = false;
    } else {
        console.log(`✅ Max Supply: CORRECT`);
    }

    if (treasury.toLowerCase() !== EXPECTED_TREASURY.toLowerCase()) {
        console.error(`❌ Treasury MISMATCH: Expected ${EXPECTED_TREASURY}, got ${treasury}`);
        allCorrect = false;
    } else {
        console.log(`✅ Treasury: CORRECT`);
    }

    if (paymentToken.toLowerCase() !== EXPECTED_PAYMENT_TOKEN.toLowerCase()) {
        console.error(`❌ Payment Token MISMATCH: Expected ${EXPECTED_PAYMENT_TOKEN}, got ${paymentToken}`);
        allCorrect = false;
    } else {
        console.log(`✅ Payment Token: CORRECT`);
    }

    if (tokenURI !== "N/A - cannot verify") {
        if (tokenURI !== EXPECTED_BASE_URI) {
            console.error(`❌ Base URI MISMATCH: Expected ${EXPECTED_BASE_URI}, got ${tokenURI}`);
            allCorrect = false;
        } else {
            console.log(`✅ Base URI: CORRECT`);
        }
    } else {
        console.log(`⚠️  Base URI: Could not verify (but other config is correct)`);
    }

    console.log("");

    if (!allCorrect) {
        console.error("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.error("❌ CONFIGURATION VERIFICATION FAILED");
        console.error("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.error("\nThe proxy exists but is not configured correctly.");
        console.error("You may need to upgrade it or redeploy.\n");
        process.exit(1);
    }

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ ALL CONFIGURATION VERIFIED CORRECT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Register with OpenZeppelin using forceImport
    console.log("📝 Registering proxy with OpenZeppelin...\n");

    try {
        await upgrades.forceImport(EXISTING_PROXY, FathomNFT, { kind: 'uups' });
        console.log("✅ Successfully registered with OpenZeppelin!\n");
    } catch (error) {
        console.error("❌ Error registering:", error.message);
        // If it already exists in cache, that's okay
        if (error.message.includes("already registered") || error.message.includes("already exists")) {
            console.log("ℹ️  Proxy already registered (this is fine)\n");
        } else {
            throw error;
        }
    }

    // Get deployer address
    const [deployer] = await ethers.getSigners();

    // Save deployment info
    const deploymentInfo = {
        network: (await ethers.provider.getNetwork()).name,
        chainId: (await ethers.provider.getNetwork()).chainId.toString(),
        proxyAddress: EXISTING_PROXY,
        implementationAddress: implAddress,
        deployer: deployer.address,
        timestamp: new Date().toISOString(),
        note: "Registered existing proxy deployment",
        config: {
            paymentToken: paymentToken,
            mintPrice: mintPrice.toString(),
            maxSupply: maxSupply.toString(),
            treasury: treasury,
            baseURI: tokenURI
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

    // Also create/update latest-deployment.json
    const latestDeploymentPath = path.join(deploymentDir, "latest-deployment.json");
    fs.writeFileSync(latestDeploymentPath, JSON.stringify(deploymentInfo, null, 2));

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🎉 PROXY REGISTERED AND TRACKED");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
    console.log(`📍 Proxy Address (USE THIS): ${EXISTING_PROXY}`);
    console.log(`📍 Implementation: ${implAddress}`);
    console.log(`\n💾 Saved to:`);
    console.log(`   - ${filename}`);
    console.log(`   - latest-deployment.json\n`);
    console.log("✅ Ready to use! This proxy can now be upgraded if needed.\n");
}

main().catch((error) => {
    console.error("\n❌ ERROR:", error.message);
    console.error(error);
    process.exit(1);
});

