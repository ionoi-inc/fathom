const { ethers, upgrades } = require("hardhat");
require("dotenv").config({ path: require("path").resolve(__dirname, "../../.env.local") });

async function main() {
    const PROXY_ADDRESS = "0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E";
    const EXPECTED_BASE_URI = "ipfs://bafkreibaoo2gxyj3bcn5th7og4zejnigkd2e4xev6gupzxgi5ltpmzhfpu";

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 CHECKING BASE URI");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const FathomNFT = await ethers.getContractFactory("FathomNFT");
    const nft = FathomNFT.attach(PROXY_ADDRESS);

    // Try to read tokenURI - if it works, baseURI is set
    let needsUpdate = false;
    let currentURI = null;

    try {
        // Try to get URI for a token that doesn't exist yet
        // Our contract should return baseURI for all tokens
        currentURI = await nft.tokenURI(1);
        console.log(`Current tokenURI(1): ${currentURI}`);

        if (currentURI !== EXPECTED_BASE_URI) {
            console.log(`\n⚠️  Base URI mismatch!`);
            console.log(`   Current: ${currentURI}`);
            console.log(`   Expected: ${EXPECTED_BASE_URI}`);
            needsUpdate = true;
        } else {
            console.log(`\n✅ Base URI is correct!`);
        }
    } catch (error) {
        if (error.message.includes("URIQueryForNonexistentToken") ||
            error.message.includes("nonexistent")) {
            // This means the contract is checking if token exists first
            // Let's try minting a test token or checking differently
            console.log(`\n⚠️  Cannot read tokenURI for unminted token`);
            console.log(`   This might mean baseURI needs to be set`);
            needsUpdate = true;
        } else {
            console.error(`\n❌ Error: ${error.message}`);
            needsUpdate = true;
        }
    }

    if (needsUpdate) {
        console.log(`\n📝 Setting Base URI...\n`);

        const [deployer] = await ethers.getSigners();
        console.log(`Using account: ${deployer.address}`);

        try {
            const tx = await nft.setBaseURI(EXPECTED_BASE_URI);
            console.log(`Transaction sent: ${tx.hash}`);
            console.log(`Waiting for confirmation...`);

            await tx.wait();
            console.log(`✅ Base URI updated successfully!\n`);

            // Verify
            const newURI = await nft.tokenURI(1);
            console.log(`Verified tokenURI(1): ${newURI}`);

            if (newURI === EXPECTED_BASE_URI) {
                console.log(`✅ Verification successful!\n`);
            }
        } catch (error) {
            console.error(`❌ Error setting base URI: ${error.message}`);
            if (error.message.includes("Ownable")) {
                console.error(`   Make sure you're using the owner account`);
            }
            process.exit(1);
        }
    } else {
        console.log(`\n✅ No update needed - contract is ready!\n`);
    }
}

main().catch((error) => {
    console.error("\n❌ ERROR:", error.message);
    process.exit(1);
});

