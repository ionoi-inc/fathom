const fs = require("fs");
const path = require("path");

/**
 * Generate NFT Metadata for Fathom Collective
 *
 * Since all NFTs use the same image, we only need ONE metadata file.
 */

const OUTPUT_DIR = path.join(__dirname, "../metadata");

// NFT Collection Configuration
const COLLECTION_NAME = "Fathom Collective";
const DESCRIPTION = "Fathom Collective NFT - An early adopter badge for the Fathom autonomous trading network. " +
    "A limited edition collectible for supporters of the Fathom ecosystem.";

// Attributes (customize these)
const ATTRIBUTES = [
    {
        "trait_type": "Network",
        "value": "Base"
    },
    {
        "trait_type": "Edition",
        "value": "Early Adopter"
    },
    {
        "trait_type": "Mint Cost",
        "value": "2M FTHM"
    },
    {
        "trait_type": "Agent Access",
        "value": "Architect & Hunter"
    }
];

// IMPORTANT: Update this with your actual image CID after uploading to IPFS
const IMAGE_CID = "QmPLACEHOLDER_UPDATE_WITH_ACTUAL_CID";

function generateMetadata() {
    return {
        "name": COLLECTION_NAME,
        "description": DESCRIPTION,
        "image": `ipfs://${IMAGE_CID}/fathom-thinking-nft.png`,
        "external_url": "https://fathomtheabyss.xyz",
        "attributes": ATTRIBUTES
    };
}

function main() {
    console.log("🎨 Generating Fathom NFT Metadata");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    // Create output directory
    if (!fs.existsSync(OUTPUT_DIR)) {
        fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    }

    console.log(`📁 Output directory: ${OUTPUT_DIR}`);
    console.log(`📝 Generating single metadata file (same image for all NFTs)...`);

    // Generate single metadata file
    const metadata = generateMetadata();
    const metadataFile = path.join(OUTPUT_DIR, "metadata.json");
    fs.writeFileSync(metadataFile, JSON.stringify(metadata, null, 2));

    console.log(`  ✅ Generated: metadata.json`);

    // Generate collection metadata (for OpenSea)
    const collectionMetadata = {
        "name": COLLECTION_NAME,
        "description": DESCRIPTION,
        "image": `ipfs://${IMAGE_CID}/fathom-thinking-nft.png`,
        "external_link": "https://fathomtheabyss.xyz",
        "seller_fee_basis_points": 500, // 5% royalty
        "fee_recipient": "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126" // Treasury address
    };

    fs.writeFileSync(
        path.join(OUTPUT_DIR, "collection.json"),
        JSON.stringify(collectionMetadata, null, 2)
    );

    console.log(`  ✅ Generated: collection.json`);
    console.log("\n✅ Metadata generation complete!");
    console.log("\n📝 NEXT STEPS:");
    console.log("1. Upload fathom-thinking-nft.png to IPFS");
    console.log("2. Update IMAGE_CID in this script (line 37) with actual image CID");
    console.log("3. Regenerate: npm run nft:generate-metadata");
    console.log("4. Upload metadata.json to IPFS (same folder as image)");
    console.log("5. Update BASE_URI in deploy-nft.cjs to: ipfs://YOUR_CID/metadata.json");
    console.log("   (Contract updated to use single metadata file)");
    console.log("\n");
}

main();
