"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ethers_1 = require("ethers");
// Usage: npx tsx scripts/derive_address_from_key.ts <private_key>
const privateKey = process.argv[2];
if (!privateKey) {
    console.error("Usage: npx tsx scripts/derive_address_from_key.ts <private_key>");
    console.error("Example: npx tsx scripts/derive_address_from_key.ts 0xYOUR_PRIVATE_KEY_HERE");
    process.exit(1);
}
try {
    const wallet = new ethers_1.Wallet(privateKey);
    console.log("=".repeat(60));
    console.log("ADDRESS DERIVATION");
    console.log("=".repeat(60));
    console.log(`Private Key: ${privateKey.substring(0, 10)}...${privateKey.substring(privateKey.length - 8)}`);
    console.log(`EVM Address: ${wallet.address}`);
    console.log("=".repeat(60));
    // Check against treasury constant
    const TREASURY_CONSTANT = '0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126';
    if (wallet.address.toLowerCase() === TREASURY_CONSTANT.toLowerCase()) {
        console.log("✅ This address MATCHES the treasury constant!");
    }
    else {
        console.log(`⚠️  This address does NOT match treasury constant: ${TREASURY_CONSTANT}`);
        console.log(`   You may need to update src/lib/constants.ts`);
    }
}
catch (e) {
    console.error(`❌ Error: ${e.message}`);
    process.exit(1);
}
