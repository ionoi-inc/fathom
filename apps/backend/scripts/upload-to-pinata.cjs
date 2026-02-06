const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, '../../.env.local') });
require("dotenv").config({ path: path.resolve(__dirname, '../../.env') });

/**
 * Upload metadata to Pinata (IPFS pinning service)
 *
 * You'll need to:
 * 1. Sign up at https://pinata.cloud
 * 2. Get your API Key and Secret
 * 3. Add to .env.local:
 *    PINATA_API_KEY=your_api_key
 *    PINATA_API_SECRET=your_api_secret
 */

const PINATA_API_KEY = process.env.PINATA_API_KEY;
const PINATA_API_SECRET = process.env.PINATA_API_SECRET;
const PINATA_JWT = process.env.PINATA_JWT; // Alternative: Use JWT token

const METADATA_DIR = path.join(__dirname, "../metadata");
const IMAGE_PATH = path.join(__dirname, "../../public/images/animated-fathom.png");

async function uploadFileToPinata(filePath, name) {
    const url = "https://api.pinata.cloud/pinning/pinFileToIPFS";

    const data = new FormData();
    data.append("file", fs.createReadStream(filePath));

    const metadata = JSON.stringify({ name });
    data.append("pinataMetadata", metadata);

    const options = JSON.stringify({
        cidVersion: 1,
    });
    data.append("pinataOptions", options);

    try {
        const headers = PINATA_JWT
            ? { Authorization: `Bearer ${PINATA_JWT}` }
            : {
                pinata_api_key: PINATA_API_KEY,
                pinata_secret_api_key: PINATA_API_SECRET
            };

        const res = await axios.post(url, data, {
            maxBodyLength: "Infinity",
            headers: {
                "Content-Type": `multipart/form-data; boundary=${data._boundary}`,
                ...headers
            }
        });

        return res.data.IpfsHash;
    } catch (error) {
        console.error("Error uploading file:", error.response?.data || error.message);
        throw error;
    }
}

async function uploadDirectoryToPinata(dirPath, name) {
    const url = "https://api.pinata.cloud/pinning/pinFileToIPFS";

    const data = new FormData();

    // Add all files in directory
    const files = fs.readdirSync(dirPath);
    for (const file of files) {
        const filePath = path.join(dirPath, file);
        if (fs.statSync(filePath).isFile()) {
            data.append("file", fs.createReadStream(filePath), {
                filepath: file
            });
        }
    }

    const metadata = JSON.stringify({ name });
    data.append("pinataMetadata", metadata);

    const options = JSON.stringify({
        cidVersion: 1,
        wrapWithDirectory: false
    });
    data.append("pinataOptions", options);

    try {
        const headers = PINATA_JWT
            ? { Authorization: `Bearer ${PINATA_JWT}` }
            : {
                pinata_api_key: PINATA_API_KEY,
                pinata_secret_api_key: PINATA_API_SECRET
            };

        const res = await axios.post(url, data, {
            maxBodyLength: "Infinity",
            headers: {
                "Content-Type": `multipart/form-data; boundary=${data._boundary}`,
                ...headers
            }
        });

        return res.data.IpfsHash;
    } catch (error) {
        console.error("Error uploading directory:", error.response?.data || error.message);
        throw error;
    }
}

async function main() {
    console.log("📤 Uploading to IPFS via Pinata");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    if (!PINATA_API_KEY && !PINATA_JWT) {
        console.error("❌ Error: Missing Pinata credentials!");
        console.log("\n📝 Setup Instructions:");
        console.log("1. Sign up at https://pinata.cloud");
        console.log("2. Get your API credentials");
        console.log("3. Add to .env.local:");
        console.log("   PINATA_API_KEY=your_api_key");
        console.log("   PINATA_API_SECRET=your_api_secret");
        console.log("   OR");
        console.log("   PINATA_JWT=your_jwt_token");
        process.exit(1);
    }

    try {
        // Step 1: Upload image
        console.log("\n🖼️  Step 1: Uploading NFT image...");
        if (!fs.existsSync(IMAGE_PATH)) {
            console.error(`❌ Image not found at: ${IMAGE_PATH}`);
            process.exit(1);
        }

        const imageCID = await uploadFileToPinata(IMAGE_PATH, "Fathom Thinking NFT");
        console.log("✅ Image uploaded!");
        console.log("   CID:", imageCID);
        console.log("   URL:", `https://ipfs.io/ipfs/${imageCID}`);

        // Step 2: Update metadata with image CID
        console.log("\n📋 Step 2: Updating metadata with image CID...");
        if (!fs.existsSync(METADATA_DIR)) {
            console.error(`❌ Metadata directory not found: ${METADATA_DIR}`);
            console.log("   Run: npm run nft:generate-metadata");
            process.exit(1);
        }

        const metadataFile = path.join(METADATA_DIR, "metadata.json");
        if (fs.existsSync(metadataFile)) {
            const metadata = JSON.parse(fs.readFileSync(metadataFile, 'utf-8'));
            // When uploading single file, CID points directly to the file (no filename needed)
            metadata.image = `ipfs://${imageCID}`;
            fs.writeFileSync(metadataFile, JSON.stringify(metadata, null, 2));
            console.log("✅ Updated metadata.json with image CID");
        }

        // Step 3: Upload metadata.json file
        console.log("\n📋 Step 3: Uploading metadata.json to IPFS...");

        // metadataFile already declared in Step 2
        const metadataCID = await uploadFileToPinata(metadataFile, "Fathom NFT Metadata");
        console.log("✅ Metadata uploaded!");
        console.log("   CID:", metadataCID);
        console.log("   URL:", `https://ipfs.io/ipfs/${metadataCID}`);

        // Summary
        console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("🎉 UPLOAD COMPLETE!");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("\n📝 Save these CIDs:");
        console.log(`Image CID: ${imageCID}`);
        console.log(`Metadata CID: ${metadataCID}`);
        console.log("\n🔧 Update deployment script:");
        console.log(`const BASE_URI = "ipfs://${metadataCID}";`);
        console.log("\n🌐 Test URLs:");
        console.log(`Image: https://ipfs.io/ipfs/${imageCID}/fathom-thinking-nft.png`);
        console.log(`Metadata: https://ipfs.io/ipfs/${metadataCID}/metadata.json`);
        console.log("\n");

        // Save CIDs to file
        const cidInfo = {
            imageCID,
            metadataCID,
            baseURI: `ipfs://${metadataCID}/metadata.json`,
            timestamp: new Date().toISOString()
        };

        fs.writeFileSync(
            path.join(__dirname, "../ipfs-cids.json"),
            JSON.stringify(cidInfo, null, 2)
        );
        console.log("💾 CIDs saved to: backend/ipfs-cids.json\n");

    } catch (error) {
        console.error("\n❌ Upload failed:", error.message);
        process.exit(1);
    }
}

main();
