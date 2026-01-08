import { Wallet } from 'ethers';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

// Load .env file
const envPath = path.join(__dirname, '../../.env');
dotenv.config({ path: envPath });

const FATHOM_PK = process.env.FATHOM_EVM_PRIVATE_KEY;
const ABYSS_PK = process.env.ABYSS_EVM_PRIVATE_KEY;

// Read constants file
const constantsPath = path.join(__dirname, '../../src/lib/constants.ts');
let treasuryAddress = 'NOT_FOUND';
try {
    const constantsContent = fs.readFileSync(constantsPath, 'utf-8');
    const match = constantsContent.match(/TREASURY_WALLET_ADDRESS\s*=\s*['"]([^'"]+)['"]/);
    if (match) {
        treasuryAddress = match[1];
    }
} catch (e) {
    console.warn('Could not read constants.ts:', e);
}

console.log("=" .repeat(60));
console.log("   CURRENT ENV CONFIGURATION & ADDRESS VERIFICATION");
console.log("=" .repeat(60));
console.log("");

// Check FATHOM
console.log("[FATHOM - ARCHITECT]");
if (!FATHOM_PK) {
    console.log("  ❌ FATHOM_EVM_PRIVATE_KEY: NOT SET in .env");
    console.log("  Address: Not Configured");
} else {
    const pkPrefix = FATHOM_PK.substring(0, 10) + '...' + FATHOM_PK.substring(FATHOM_PK.length - 8);
    console.log(`  ✅ FATHOM_EVM_PRIVATE_KEY: ${pkPrefix}`);
    try {
        const fathomWallet = new Wallet(FATHOM_PK);
        const derivedAddress = fathomWallet.address;
        console.log(`  ✅ Derived Address: ${derivedAddress}`);
        console.log(`  ${treasuryAddress === derivedAddress ? '✅' : '❌'} Treasury Constant: ${treasuryAddress}`);
        if (treasuryAddress !== derivedAddress && treasuryAddress !== 'NOT_FOUND') {
            console.log(`  ⚠️  MISMATCH! Treasury constant does not match derived FATHM address!`);
        }
    } catch (e: any) {
        console.log(`  ❌ Error deriving address: ${e.message}`);
    }
}
console.log("");

// Check ABYSS
console.log("[ABYSS - HUNTER]");
if (!ABYSS_PK) {
    console.log("  ❌ ABYSS_EVM_PRIVATE_KEY: NOT SET in .env");
    console.log("  Address: Not Configured");
} else {
    const pkPrefix = ABYSS_PK.substring(0, 10) + '...' + ABYSS_PK.substring(ABYSS_PK.length - 8);
    console.log(`  ✅ ABYSS_EVM_PRIVATE_KEY: ${pkPrefix}`);
    try {
        const abyssWallet = new Wallet(ABYSS_PK);
        const derivedAddress = abyssWallet.address;
        console.log(`  ✅ Derived Address: ${derivedAddress}`);
    } catch (e: any) {
        console.log(`  ❌ Error deriving address: ${e.message}`);
    }
}
console.log("");

console.log("=" .repeat(60));
console.log("SUMMARY:");
console.log("=" .repeat(60));
if (!FATHOM_PK) {
    console.log("❌ FATHM wallet is NOT CONFIGURED - add FATHOM_EVM_PRIVATE_KEY to .env");
}
if (!ABYSS_PK) {
    console.log("❌ ABYSS wallet is NOT CONFIGURED - add ABYSS_EVM_PRIVATE_KEY to .env");
}
if (FATHOM_PK && treasuryAddress !== 'NOT_FOUND') {
    const fathomWallet = new Wallet(FATHOM_PK);
    if (treasuryAddress !== fathomWallet.address) {
        console.log(`⚠️  WARNING: Treasury constant (${treasuryAddress}) does not match FATHM address (${fathomWallet.address})`);
        console.log(`   Update src/lib/constants.ts TREASURY_WALLET_ADDRESS to: ${fathomWallet.address}`);
    } else {
        console.log("✅ Treasury constant matches FATHM address");
    }
}

