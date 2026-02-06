const { ethers } = require("hardhat");
const axios = require("axios");
require("dotenv").config({ path: require("path").resolve(__dirname, "../../.env.local") });

async function main() {
    console.log("🕵️  Verifying Public Metadata & Image");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    // 1. Get On-Chain URI
    const PROXY_ADDRESS = "0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E";
    // ^ Address from check-and-set-baseuri.cjs

    const FathomNFT = await ethers.getContractFactory("FathomNFT");
    const nft = FathomNFT.attach(PROXY_ADDRESS);

    console.log(`\n1️⃣  Querying Contract at ${PROXY_ADDRESS}...`);
    let tokenURI;
    try {
        // Checking token ID 1 (Standard test case)
        tokenURI = await nft.tokenURI(1);
        console.log(`   ✅ Token URI: ${tokenURI}`);
    } catch (e) {
        console.error(`   ❌ Failed to get Token URI: ${e.message}`);
        process.exit(1);
    }

    // 2. Fetch Metadata from IPFS Gateway
    console.log(`\n2️⃣  Fetching Metadata from Public Gateway...`);

    // Convert ipfs:// to https://ipfs.io/ipfs/
    const httpURI = tokenURI.replace("ipfs://", "https://gateway.pinata.cloud/ipfs/");
    console.log(`   🌐 URL: ${httpURI}`);

    let metadata;
    try {
        const response = await axios.get(httpURI);
        metadata = response.data;
        console.log(`   ✅ Metadata Fetched!`);
        console.log(`   ----------------------------------------`);
        console.log(`   Name:        ${metadata.name}`);
        console.log(`   Description: ${metadata.description.substring(0, 50)}...`);
        console.log(`   Image Field: ${metadata.image}`);
        console.log(`   ----------------------------------------`);
    } catch (e) {
        console.error(`   ❌ Failed to fetch metadata: ${e.message}`);
        /* If Pinata fails, try generic ipfs.io */
        try {
            const fallbackURI = tokenURI.replace("ipfs://", "https://ipfs.io/ipfs/");
            console.log(`   ⚠️  Retrying with ipfs.io...`);
            const response = await axios.get(fallbackURI);
            metadata = response.data;
            console.log(`   ✅ Metadata Fetched (Fallback)!`);
            console.log(`   Image Field: ${metadata.image}`);
        } catch (e2) {
            console.error(`   ❌ Failed fallback also. IPFS might be slow to propagate.`);
            process.exit(1);
        }
    }

    // 3. Check Image
    if (metadata && metadata.image) {
        console.log(`\n3️⃣  Verifying Image Accessibility...`);
        const imageHttpURI = metadata.image.replace("ipfs://", "https://gateway.pinata.cloud/ipfs/");
        console.log(`   🌐 Image URL: ${imageHttpURI}`);

        try {
            const imgResponse = await axios.head(imageHttpURI);
            console.log(`   ✅ Image is accessible! (Status: ${imgResponse.status})`);
            console.log(`   Type: ${imgResponse.headers['content-type']}`);
            console.log(`   Size: ${(imgResponse.headers['content-length'] / 1024 / 1024).toFixed(2)} MB`);
        } catch (e) {
            console.error(`   ⚠️  Could not HEAD image (might just be slow): ${e.message}`);
        }
    }

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✨ CONCLUSION:");
    console.log("If the checks above passed, the Blockchain and IPFS are correct.");
    console.log("Wallets (Rainbow, MetaMask) verify by caching this data.");
    console.log("If you don't see it in your wallet yet:");
    console.log("  1. Go to OpenSea/Rarible page for the collection.");
    console.log("  2. Click 'Refresh Metadata'.");
    console.log("  3. Wallets usually update within minutes of OpenSea updating.");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
}

main().catch(console.error);
