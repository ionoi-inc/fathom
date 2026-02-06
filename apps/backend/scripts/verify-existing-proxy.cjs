const { ethers, upgrades } = require("hardhat");
require("dotenv").config({ path: require("path").resolve(__dirname, "../../.env.local") });

async function main() {
    const EXISTING_PROXY = "0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E";
    const EXPECTED_IMPL = "0x68C8cac7e81E4cE75a95C5b5A1E3C9b89E6Fd58b";

    console.log("🔍 Verifying existing proxy deployment...\n");

    // Connect to existing proxy
    const FathomNFT = await ethers.getContractFactory("FathomNFT");
    const nft = FathomNFT.attach(EXISTING_PROXY);

    // Check implementation
    const actualImpl = await upgrades.erc1967.getImplementationAddress(EXISTING_PROXY);
    console.log(`✅ Proxy is valid`);
    console.log(`   Address: ${EXISTING_PROXY}`);
    console.log(`   Implementation: ${actualImpl}`);
    console.log(`   Matches expected: ${actualImpl.toLowerCase() === EXPECTED_IMPL.toLowerCase() ? "✅ YES" : "❌ NO"}\n`);

    // Check current configuration
    console.log("📋 Current Configuration:");
    try {
        const mintPrice = await nft.mintPrice();
        const maxSupply = await nft.maxSupply();
        const treasury = await nft.treasury();
        const paymentToken = await nft.paymentToken();
        const baseURI = await nft.baseTokenURI();

        console.log(`  Mint Price: ${ethers.formatEther(mintPrice)} FTHM`);
        console.log(`  Max Supply: ${maxSupply.toString()}`);
        console.log(`  Treasury: ${treasury}`);
        console.log(`  Payment Token: ${paymentToken}`);
        console.log(`  Base URI: ${baseURI}\n`);

        // Expected values
        const EXPECTED_PAYMENT_TOKEN = "0x945320509683cfc75190684a8d258e8711353b07";
        const EXPECTED_MINT_PRICE = ethers.parseEther("2000000");
        const EXPECTED_TREASURY = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
        const EXPECTED_BASE_URI = "ipfs://bafkreibjitb5ewgyitwqkt7ja4nxhuwhtgmpoidmgpgkcgasltvujxxuze";

        console.log("✅ Configuration Check:");
        console.log(`  Mint Price: ${mintPrice.toString() === EXPECTED_MINT_PRICE.toString() ? "✅ CORRECT" : "❌ WRONG (expected 2M FTHM)"}`);
        console.log(`  Treasury: ${treasury.toLowerCase() === EXPECTED_TREASURY.toLowerCase() ? "✅ CORRECT" : "❌ WRONG"}`);
        console.log(`  Payment Token: ${paymentToken.toLowerCase() === EXPECTED_PAYMENT_TOKEN.toLowerCase() ? "✅ CORRECT" : "❌ WRONG"}`);
        console.log(`  Base URI: ${baseURI === EXPECTED_BASE_URI ? "✅ CORRECT" : "❌ WRONG"}\n`);

        if (mintPrice.toString() === EXPECTED_MINT_PRICE.toString() &&
            treasury.toLowerCase() === EXPECTED_TREASURY.toLowerCase() &&
            paymentToken.toLowerCase() === EXPECTED_PAYMENT_TOKEN.toLowerCase() &&
            baseURI === EXPECTED_BASE_URI) {
            console.log("🎉 EXISTING PROXY IS CORRECTLY CONFIGURED!");
            console.log("   You can use it - no need to redeploy!\n");
            console.log("📍 Proxy Address (USE THIS):", EXISTING_PROXY);
        } else {
            console.log("⚠️  PROXY EXISTS BUT CONFIGURATION IS WRONG");
            console.log("   You may need to upgrade or redeploy.\n");
        }

    } catch (error) {
        console.error("❌ Error reading contract:", error.message);
        console.log("   The proxy may not be initialized.\n");
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

