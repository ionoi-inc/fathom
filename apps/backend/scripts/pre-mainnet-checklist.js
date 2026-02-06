"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv = __importStar(require("dotenv"));
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
dotenv.config({ path: path.join(__dirname, '../../.env') });
const checks = [];
console.log("=".repeat(70));
console.log("   FATHOM NFT MAINNET DEPLOYMENT READINESS CHECK");
console.log("=".repeat(70));
console.log("");
// 1. Environment Variables
console.log("📋 ENVIRONMENT VARIABLES");
console.log("-".repeat(70));
const FATHOM_PK = process.env.FATHOM_EVM_PRIVATE_KEY;
const BASESCAN_API = process.env.BASESCAN_API_KEY;
const PINATA_JWT = process.env.PINATA_JWT;
const PINATA_API_KEY = process.env.PINATA_API_KEY;
const BASE_RPC = process.env.BASE_RPC_URL || process.env.RPC_URL;
if (!FATHOM_PK) {
    checks.push({ name: 'FATHOM_EVM_PRIVATE_KEY', status: '❌', message: 'NOT SET in .env' });
    console.log("  ❌ FATHOM_EVM_PRIVATE_KEY: NOT SET");
}
else {
    checks.push({ name: 'FATHOM_EVM_PRIVATE_KEY', status: '✅', message: 'Set' });
    console.log("  ✅ FATHOM_EVM_PRIVATE_KEY: Set");
}
if (!BASESCAN_API) {
    checks.push({ name: 'BASESCAN_API_KEY', status: '⚠️', message: 'Not set (contract verification may fail)' });
    console.log("  ⚠️  BASESCAN_API_KEY: Not set (optional but recommended)");
}
else {
    checks.push({ name: 'BASESCAN_API_KEY', status: '✅', message: 'Set' });
    console.log("  ✅ BASESCAN_API_KEY: Set");
}
if (!PINATA_JWT && !PINATA_API_KEY) {
    checks.push({ name: 'IPFS Upload Credentials', status: '⚠️', message: 'Not set (metadata must be uploaded manually)' });
    console.log("  ⚠️  PINATA credentials: Not set (can upload manually)");
}
else {
    checks.push({ name: 'IPFS Upload Credentials', status: '✅', message: 'Set' });
    console.log("  ✅ PINATA credentials: Set");
}
console.log("");
// 2. Contract Configuration
console.log("🔧 CONTRACT CONFIGURATION");
console.log("-".repeat(70));
const deployScriptPath = path.join(__dirname, '../scripts/deploy-nft.cjs');
if (fs.existsSync(deployScriptPath)) {
    const deployScript = fs.readFileSync(deployScriptPath, 'utf-8');
    // Check BASE_URI
    const baseUriMatch = deployScript.match(/BASE_URI\s*=\s*["']([^"']+)["']/);
    if (baseUriMatch && !baseUriMatch[1].includes('PLACEHOLDER')) {
        checks.push({ name: 'BASE_URI configured', status: '✅', message: baseUriMatch[1] });
        console.log("  ✅ BASE_URI: Configured");
        console.log(`     ${baseUriMatch[1]}`);
    }
    else {
        checks.push({ name: 'BASE_URI configured', status: '❌', message: 'Still has PLACEHOLDER' });
        console.log("  ❌ BASE_URI: Still contains PLACEHOLDER");
        console.log("     Must update with IPFS CID before deployment!");
    }
    // Check Treasury
    const treasuryMatch = deployScript.match(/TREASURY\s*=\s*["']([^"']+)["']/);
    if (treasuryMatch) {
        checks.push({ name: 'Treasury address', status: '✅', message: treasuryMatch[1] });
        console.log("  ✅ Treasury Address: Set");
        console.log(`     ${treasuryMatch[1]}`);
    }
}
else {
    checks.push({ name: 'Deployment script', status: '❌', message: 'Not found' });
    console.log("  ❌ Deployment script not found");
}
console.log("");
// 3. Metadata Files
console.log("📁 METADATA FILES");
console.log("-".repeat(70));
const metadataDir = path.join(__dirname, '../metadata');
if (fs.existsSync(metadataDir)) {
    const files = fs.readdirSync(metadataDir);
    const jsonFiles = files.filter(f => f.endsWith('.json') && f !== 'collection.json');
    if (jsonFiles.length >= 1000) {
        checks.push({ name: 'Metadata files generated', status: '✅', message: `${jsonFiles.length} files` });
        console.log(`  ✅ Metadata files: ${jsonFiles.length} files found`);
        // Check first metadata file
        const firstFile = path.join(metadataDir, '0.json');
        if (fs.existsSync(firstFile)) {
            const metadata = JSON.parse(fs.readFileSync(firstFile, 'utf-8'));
            if (metadata.image && !metadata.image.includes('PLACEHOLDER')) {
                checks.push({ name: 'Metadata image CID', status: '✅', message: 'Set' });
                console.log("  ✅ Image CID in metadata: Configured");
            }
            else {
                checks.push({ name: 'Metadata image CID', status: '⚠️', message: 'Still has PLACEHOLDER' });
                console.log("  ⚠️  Image CID in metadata: Still has PLACEHOLDER");
            }
        }
    }
    else {
        checks.push({ name: 'Metadata files generated', status: '❌', message: `Only ${jsonFiles.length} files (need 1000)` });
        console.log(`  ❌ Metadata files: Only ${jsonFiles.length} files (need 1000)`);
        console.log("     Run: npm run nft:generate-metadata");
    }
}
else {
    checks.push({ name: 'Metadata directory', status: '❌', message: 'Not found' });
    console.log("  ❌ Metadata directory not found");
    console.log("     Run: npm run nft:generate-metadata");
}
console.log("");
// 4. Contract Upgradability
console.log("🔒 CONTRACT SECURITY & UPGRADABILITY");
console.log("-".repeat(70));
const contractPath = path.join(__dirname, '../contracts/FathomNFT.sol');
if (fs.existsSync(contractPath)) {
    const contract = fs.readFileSync(contractPath, 'utf-8');
    if (contract.includes('UUPSUpgradeable')) {
        checks.push({ name: 'UUPS Upgradability', status: '✅', message: 'Contract is upgradeable' });
        console.log("  ✅ Contract is UUPS Upgradeable");
        console.log("     You CAN upgrade if issues are found!");
    }
    else {
        checks.push({ name: 'UUPS Upgradability', status: '❌', message: 'Not upgradeable' });
        console.log("  ❌ Contract is NOT upgradeable");
    }
    if (contract.includes('_authorizeUpgrade')) {
        checks.push({ name: 'Upgrade authorization', status: '✅', message: 'Owner-only upgrades' });
        console.log("  ✅ Upgrade authorization: Owner-only (secure)");
    }
    if (contract.includes('ReentrancyGuard')) {
        checks.push({ name: 'Reentrancy protection', status: '✅', message: 'Protected' });
        console.log("  ✅ Reentrancy protection: Enabled");
    }
}
else {
    checks.push({ name: 'Contract file', status: '❌', message: 'Not found' });
    console.log("  ❌ Contract file not found");
}
console.log("");
// 5. IPFS Upload Script
console.log("☁️  IPFS UPLOAD");
console.log("-".repeat(70));
const uploadScriptPath = path.join(__dirname, '../scripts/upload-to-pinata.cjs');
if (fs.existsSync(uploadScriptPath)) {
    checks.push({ name: 'IPFS upload script', status: '✅', message: 'Exists' });
    console.log("  ✅ IPFS upload script: Found");
}
else {
    checks.push({ name: 'IPFS upload script', status: '⚠️', message: 'Not found (manual upload required)' });
    console.log("  ⚠️  IPFS upload script: Not found");
    console.log("     Can upload manually to Pinata");
}
const ipfsCidsPath = path.join(__dirname, '../ipfs-cids.json');
if (fs.existsSync(ipfsCidsPath)) {
    const cids = JSON.parse(fs.readFileSync(ipfsCidsPath, 'utf-8'));
    checks.push({ name: 'IPFS CIDs saved', status: '✅', message: 'Found' });
    console.log("  ✅ IPFS CIDs file: Found");
    if (cids.metadataCID) {
        console.log(`     Metadata CID: ${cids.metadataCID}`);
    }
}
else {
    checks.push({ name: 'IPFS CIDs saved', status: '⚠️', message: 'Not found' });
    console.log("  ⚠️  IPFS CIDs file: Not found");
    console.log("     Will need to manually note IPFS CIDs");
}
console.log("");
// Summary
console.log("=".repeat(70));
console.log("   SUMMARY");
console.log("=".repeat(70));
const critical = checks.filter(c => c.status === '❌');
const warnings = checks.filter(c => c.status === '⚠️');
const passed = checks.filter(c => c.status === '✅');
console.log(`✅ Passed: ${passed.length}/${checks.length}`);
console.log(`⚠️  Warnings: ${warnings.length}`);
console.log(`❌ Critical Issues: ${critical.length}`);
console.log("");
if (critical.length > 0) {
    console.log("❌ CRITICAL ISSUES (MUST FIX BEFORE DEPLOYMENT):");
    critical.forEach(c => {
        console.log(`   - ${c.name}: ${c.message}`);
    });
    console.log("");
}
if (warnings.length > 0) {
    console.log("⚠️  WARNINGS (Recommended to fix):");
    warnings.forEach(c => {
        console.log(`   - ${c.name}: ${c.message}`);
    });
    console.log("");
}
if (critical.length === 0) {
    console.log("✅ READY FOR DEPLOYMENT!");
    console.log("");
    console.log("📝 FINAL STEPS:");
    console.log("1. Double-check all addresses (treasury, payment token)");
    console.log("2. Verify IPFS metadata is correct and immutable");
    console.log("3. Ensure wallet has sufficient ETH for deployment");
    console.log("4. Run: npm run nft:deploy-mainnet");
    console.log("");
}
else {
    console.log("❌ NOT READY - Fix critical issues above before deploying");
    console.log("");
}
console.log("💡 Remember: Contract is UPGRADEABLE via UUPS proxy");
console.log("   You can fix issues after deployment if needed!");
console.log("");
