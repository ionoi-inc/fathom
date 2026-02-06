const fs = require("fs");
const path = require("path");

/**
 * Generate Achievement NFT Metadata
 * 
 * Path: backend/scripts/generate-achievement-metadata.cjs
 */

const OUTPUT_DIR = path.join(__dirname, "../metadata/achievements");

// Achievement Configuration
const NAME = "Fathom Abyss Pioneer";
const DESCRIPTION = "This badge is awarded to early explorers of the Abyss who have demonstrated commitment to the Fathom network through consistent social engagement and sharing.";

// Attributes
const ATTRIBUTES = [
    {
        "trait_type": "Achievement",
        "value": "Abyss Pioneer"
    },
    {
        "trait_type": "Tier",
        "value": "Early Adopter"
    },
    {
        "trait_type": "Requirement",
        "value": "7-Day Streak or 14 Total Shares"
    },
    {
        "trait_type": "Utility",
        "value": "Ecosystem Multiplier"
    }
];

// Placeholder - User will update this after uploading redmonkey.png to Pinata
const IMAGE_CID = "QmPLACEHOLDER_UPDATE_WITH_REDMONKEY_CID";

function generateMetadata() {
    return {
        "name": NAME,
        "description": DESCRIPTION,
        "image": `ipfs://${IMAGE_CID}`,
        "external_url": "https://fathomtheabyss.xyz",
        "attributes": ATTRIBUTES
    };
}

function main() {
    console.log("🎨 Generating Fathom Achievement NFT Metadata");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    if (!fs.existsSync(OUTPUT_DIR)) {
        fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    }

    const metadata = generateMetadata();
    const metadataFile = path.join(OUTPUT_DIR, "abyss-pioneer.json");
    fs.writeFileSync(metadataFile, JSON.stringify(metadata, null, 2));

    console.log(`✅ Generated: metadata/achievements/abyss-pioneer.json`);
    console.log(`🖼️  Asset: redmonkey.png`);
    console.log("\n📝 NEXT STEPS:");
    console.log("1. Upload public/images/redmonkey.png to IPFS");
    console.log("2. Update IMAGE_CID in this script (line 35) with actual CID");
    console.log("3. Run: node scripts/generate-achievement-metadata.cjs");
    console.log("4. Upload backend/metadata/achievements/abyss-pioneer.json to IPFS");
    console.log("5. Use the resulting Metadata CID as BASE_URI in deployment");
    console.log("\n");
}

main();
