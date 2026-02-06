const axios = require("axios");
const FormData = require("form-data");
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

// Load ENV from parent directory (standard for this project)
require("dotenv").config({ path: path.resolve(__dirname, "../../.env.local") });
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

/**
 * Abyss Pioneer: Fully Automated Deployment
 * 
 * This script will:
 * 1. Upload redmonkey.png to Pinata
 * 2. Generate abyss-pioneer.json with the CID
 * 3. Upload abyss-pioneer.json to Pinata
 * 4. Run the Hardhat deployment with the final CID
 */

const PINATA_API_KEY = process.env.PINATA_API_KEY;
const PINATA_API_SECRET = process.env.PINATA_API_SECRET;
const PINATA_JWT = process.env.PINATA_JWT;

const IMAGE_PATH = path.join(__dirname, "../../public/images/redmonkey.png");
const METADATA_DIR = path.join(__dirname, "../metadata/achievements");
const METADATA_FILE = path.join(METADATA_DIR, "abyss-pioneer.json");

async function uploadFileToPinata(filePath, name) {
    const url = "https://api.pinata.cloud/pinning/pinFileToIPFS";
    const data = new FormData();
    data.append("file", fs.createReadStream(filePath));
    data.append("pinataMetadata", JSON.stringify({ name }));
    data.append("pinataOptions", JSON.stringify({ cidVersion: 1 }));

    const headers = PINATA_JWT
        ? { Authorization: `Bearer ${PINATA_JWT}` }
        : { pinata_api_key: PINATA_API_KEY, pinata_secret_api_key: PINATA_API_SECRET };

    const res = await axios.post(url, data, {
        maxBodyLength: "Infinity",
        headers: {
            "Content-Type": `multipart/form-data; boundary=${data._boundary}`,
            ...headers
        }
    });
    return res.data.IpfsHash;
}

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🌊 ABYSS PIONEER: AUTOMATED DEPLOYMENT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    if (!PINATA_API_KEY && !PINATA_JWT) {
        console.error("❌ Error: Missing Pinata credentials in .env.local");
        process.exit(1);
    }

    try {
        // Pre-flight: Check Manifest for Zombies
        console.log("\n🔍 Step 0: Checking manifest for corruption...");
        const manifestPath = path.join(__dirname, "../.openzeppelin/base.json");
        if (fs.existsSync(manifestPath)) {
            let manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
            const initialProxyCount = manifest.proxies.length;

            // Known stable proxies that we MUST NOT remove
            const knownGood = [
                "0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E", // NFT
                "0x0E7Bb36b5E846344451c74662480A5083625Ea18"  // Faucet
            ];

            // A proxy is "zombie" if it doesn't have a transaction hash or is a duplicate fail
            // We preserve known good ones and ones with hashes that we haven't identified as failures
            manifest.proxies = manifest.proxies.filter(p => knownGood.includes(p.address) || p.txHash);

            if (manifest.proxies.length < initialProxyCount) {
                fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
                console.log(`🧹 Cleaned ${initialProxyCount - manifest.proxies.length} zombie entries from manifest.`);
            } else {
                console.log("✅ Manifest looks healthy.");
            }
        }
        // 1. Upload Image
        console.log("\n🖼️  Step 1: Uploading redmonkey.png to IPFS...");
        const imageCID = await uploadFileToPinata(IMAGE_PATH, "Abyss Pioneer Asset");
        console.log(`✅ Image CID: ${imageCID}`);

        // 2. Generate Metadata
        console.log("\n📋 Step 2: Generating Metadata...");
        if (!fs.existsSync(METADATA_DIR)) fs.mkdirSync(METADATA_DIR, { recursive: true });

        const metadata = {
            name: "Fathom Abyss Pioneer",
            description: "Awarded to early explorers who demonstrated commitment through social engagement.",
            image: `ipfs://${imageCID}`,
            external_url: "https://fathomtheabyss.xyz",
            attributes: [
                { "trait_type": "Achievement", "value": "Abyss Pioneer" },
                { "trait_type": "Tier", "value": "Early Adopter" }
            ]
        };
        fs.writeFileSync(METADATA_FILE, JSON.stringify(metadata, null, 2));
        console.log(`✅ Metadata generated: ${METADATA_FILE}`);

        // 3. Upload Metadata
        console.log("\n📋 Step 3: Uploading Metadata to IPFS...");
        const metadataCID = await uploadFileToPinata(METADATA_FILE, "Abyss Pioneer Metadata");
        console.log(`✅ Metadata CID: ${metadataCID}`);

        // 4. Deploy
        console.log("\n🚀 Step 4: Launching Hardhat Deployment...");
        console.log("Lining up addresses and tracking system...");

        // Pass METADATA_CID as env var to the deployment script
        const deployCmd = `npx hardhat run scripts/deploy-achievement-nft.cjs --network base`;
        execSync(deployCmd, {
            stdio: "inherit",
            env: { ...process.env, METADATA_CID: metadataCID }
        });

        console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("🎉 DEPLOYMENT FINISHED SUCCESSFULLY!");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    } catch (error) {
        console.error("\n❌ Deployment failed:", error.message);
        if (error.response?.data) console.error("Details:", error.response.data);
        process.exit(1);
    }
}

main();
