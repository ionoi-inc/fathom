const { ethers, upgrades } = require("hardhat");
require("dotenv").config({ path: require("path").resolve(__dirname, "../../.env.local") });

async function main() {
    const proxyAddr = "0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E";
    const implAddr = "0x68C8cac7e81E4cE75a95C5b5A1E3C9b89E6Fd58b";

    console.log("🔍 Checking deployed contracts...\n");

    const provider = ethers.provider;

    // Check proxy
    const proxyCode = await provider.getCode(proxyAddr);
    console.log(`Proxy Address (${proxyAddr}):`);
    console.log(`  Code exists: ${proxyCode !== "0x" ? "✅ YES" : "❌ NO"}`);
    console.log(`  Code length: ${proxyCode.length} bytes\n`);

    // Check implementation
    const implCode = await provider.getCode(implAddr);
    console.log(`Implementation Address (${implAddr}):`);
    console.log(`  Code exists: ${implCode !== "0x" ? "✅ YES" : "❌ NO"}`);
    console.log(`  Code length: ${implCode.length} bytes\n`);

    // Try to check if proxy is valid
    try {
        const actualImpl = await upgrades.erc1967.getImplementationAddress(proxyAddr);
        console.log(`✅ Valid proxy detected!`);
        console.log(`   Implementation: ${actualImpl}`);
    } catch (e) {
        console.log(`❌ Not a valid ERC1967 proxy`);
        console.log(`   Error: ${e.message}\n`);
        console.log("⚠️  This means the contract exists but isn't properly set up as a proxy.");
        console.log("    We need to clean up the OpenZeppelin cache and redeploy.\n");
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});

