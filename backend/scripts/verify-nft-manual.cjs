const { run } = require("hardhat");

/**
 * Manual NFT Verification Script
 * Tries to verify with exact deployment settings
 *
 * If this fails, use manual verification on Basescan with:
 * - Compiler Type: Solidity (Multi-file)
 * - License: MIT License (MIT)
 * - Compiler: v0.8.22
 * - Optimization: Yes, 200 runs
 * - viaIR: Yes
 */

async function main() {
    const NFT_IMPLEMENTATION = "0x68C8cac7e81E4cE75a95C5b5A1E3C9b89E6Fd58b";

    console.log("🔍 Attempting to verify NFT Implementation...");
    console.log(`   Address: ${NFT_IMPLEMENTATION}`);
    console.log("");

    try {
        await run("verify:verify", {
            address: NFT_IMPLEMENTATION,
            constructorArguments: []
        });
        console.log("✅ NFT Implementation verified!");
    } catch (error) {
        if (error.message.includes("Already Verified")) {
            console.log("✅ NFT Implementation already verified!");
        } else if (error.message.includes("bytecode doesn't match")) {
            console.log("❌ Bytecode mismatch - contract was deployed with different settings");
            console.log("");
            console.log("📋 MANUAL VERIFICATION REQUIRED:");
            console.log("");
            console.log("Go to: https://basescan.org/address/" + NFT_IMPLEMENTATION + "#code");
            console.log("Click 'Verify and Publish'");
            console.log("");
            console.log("Settings:");
            console.log("  - Compiler Type: Solidity (Multi-file)");
            console.log("  - License: MIT License (MIT)");
            console.log("  - Compiler Version: v0.8.22+commit.4fc1097e");
            console.log("  - Optimization: Yes, 200 runs");
            console.log("  - viaIR: Yes");
            console.log("");
            console.log("You'll need to paste all source files:");
            console.log("  - contracts/FathomNFT.sol");
            console.log("  - All imported OpenZeppelin files");
            console.log("  - All imported ERC721A files");
        } else {
            console.error("❌ Verification failed:", error.message);
        }
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ ERROR:", error);
        process.exit(1);
    });

