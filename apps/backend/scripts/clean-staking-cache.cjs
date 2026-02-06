const fs = require("fs");
const path = require("path");

/**
 * Clean OpenZeppelin cache to remove invalid FathomStaking proxy entries
 * This allows fresh deployment
 */

const openZeppelinPath = path.join(__dirname, "../.openzeppelin/base.json");

if (!fs.existsSync(openZeppelinPath)) {
    console.log("✅ No OpenZeppelin cache found - ready for deployment!");
    process.exit(0);
}

try {
    const manifest = JSON.parse(fs.readFileSync(openZeppelinPath, "utf8"));

    console.log("🔍 Checking OpenZeppelin cache...");

    if (!manifest.proxies || manifest.proxies.length === 0) {
        console.log("✅ No proxies in cache - ready for deployment!");
        process.exit(0);
    }

    console.log(`\n📋 Found ${manifest.proxies.length} proxy entries in cache`);

    // Find FathomStaking-related proxies (check by implementation hash)
    const stakingImplHash = "f7f49f6b418fe327047f2433636d6d550699ba2b30192461d92d890dd1d46fac";
    const stakingProxies = manifest.proxies.filter(p => {
        // Check if this proxy uses FathomStaking implementation
        return p.implementation && p.implementation.address &&
               manifest.impls[stakingImplHash] &&
               manifest.impls[stakingImplHash].allAddresses &&
               manifest.impls[stakingImplHash].allAddresses.includes(p.implementation.address);
    });

    if (stakingProxies.length > 0) {
        console.log(`\n⚠️  Found ${stakingProxies.length} FathomStaking proxy(ies):`);
        stakingProxies.forEach((p, i) => {
            console.log(`   ${i + 1}. ${p.address}`);
        });

        // Backup original
        const backupPath = openZeppelinPath + `.backup.${Date.now()}`;
        fs.copyFileSync(openZeppelinPath, backupPath);
        console.log(`\n💾 Backed up cache to: ${path.basename(backupPath)}`);

        // Remove FathomStaking proxies
        manifest.proxies = manifest.proxies.filter(p => !stakingProxies.includes(p));

        // Write cleaned manifest
        fs.writeFileSync(openZeppelinPath, JSON.stringify(manifest, null, 2));

        console.log(`\n✅ Removed ${stakingProxies.length} FathomStaking proxy(ies) from cache`);
        console.log(`   ${manifest.proxies.length} other proxy(ies) remain`);
        console.log("\n🚀 Ready for fresh FathomStaking deployment!");
    } else {
        console.log("\n✅ No FathomStaking proxies found in cache");
        console.log("   Cache is clean - ready for deployment!");
    }

} catch (error) {
    console.error("❌ Error cleaning cache:", error.message);
    process.exit(1);
}
