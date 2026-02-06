const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

console.log("🧹 Cleaning OpenZeppelin cache for fresh deployment...\n");

const openZeppelinPath = path.join(__dirname, "../.openzeppelin/base.json");

if (fs.existsSync(openZeppelinPath)) {
    try {
        const manifest = JSON.parse(fs.readFileSync(openZeppelinPath, "utf8"));

        if (manifest.proxies && manifest.proxies.length > 0) {
            console.log(`⚠️  Found ${manifest.proxies.length} proxy entry(ies) in cache:`);
            manifest.proxies.forEach((p, i) => {
                console.log(`   ${i + 1}. ${p.address}`);
            });
            console.log("\n   These are from a previous deployment attempt.");
            console.log("   Clearing them to allow fresh deployment...\n");
        }

        // Clear proxies array but keep implementation info (might be useful)
        manifest.proxies = [];

        // Backup original
        const backupPath = openZeppelinPath + `.backup.${Date.now()}`;
        fs.copyFileSync(openZeppelinPath, backupPath);
        console.log(`💾 Backed up original to: ${path.basename(backupPath)}\n`);

        // Write cleaned manifest
        fs.writeFileSync(openZeppelinPath, JSON.stringify(manifest, null, 2));
        console.log("✅ Cleared proxy entries from OpenZeppelin cache\n");
        console.log("🚀 Ready for fresh deployment!");
        console.log("   Run: npm run nft:deploy-mainnet\n");

    } catch (error) {
        console.error("❌ Error cleaning cache:", error.message);
        process.exit(1);
    }
} else {
    console.log("✅ No OpenZeppelin cache found - ready for deployment!\n");
}

