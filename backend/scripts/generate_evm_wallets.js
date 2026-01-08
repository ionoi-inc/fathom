const { ethers } = require('ethers');
const fs = require('fs');
const path = require('path');

// Output file path
const OUTPUT_FILE = path.join(__dirname, '..', 'standalone_wallets_evm.txt');

async function main() {
    console.log("Generating 2 Fresh EVM Wallets...");

    const wallet1 = ethers.Wallet.createRandom();
    const wallet2 = ethers.Wallet.createRandom();

    const outputContent = `
========================================
GENERATED EVM WALLETS
Timestamp: ${new Date().toISOString()}
========================================

--- WALLET 1 ---
Address:     ${wallet1.address}
Private Key: ${wallet1.privateKey}

--- WALLET 2 ---
Address:     ${wallet2.address}
Private Key: ${wallet2.privateKey}

========================================
INSTRUCTIONS:
1. Copy these private keys to your secure storage (e.g., .env.local).
2. delete this file after use.
========================================
`;

    // Write to file
    fs.writeFileSync(OUTPUT_FILE, outputContent, { encoding: 'utf8' });

    console.log(`SUCCESS: Wallets generated.`);
    console.log(`Saved to: ${OUTPUT_FILE}`);
}

main().catch(console.error);
