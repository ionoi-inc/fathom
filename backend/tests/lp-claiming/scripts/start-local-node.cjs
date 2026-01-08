#!/usr/bin/env node
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

/**
 * Start Hardhat local node and save wallet information to file
 * This makes it easy for test scripts to access the test wallets
 */

const WALLET_INFO_FILE = path.join(__dirname, '../test/local-wallets.json');

console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log("🚀 STARTING HARDHAT LOCAL NODE");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

// Start hardhat node
const hardhat = spawn('npx', ['hardhat', 'node'], {
    cwd: path.join(__dirname, '..'),
    stdio: ['inherit', 'pipe', 'pipe'],
    shell: true
});

const wallets = [];
let capturing = false;

hardhat.stdout.on('data', (data) => {
    const output = data.toString();
    process.stdout.write(output);

    // Detect when wallet info starts
    if (output.includes('Account #')) {
        capturing = true;
    }

    // Capture wallet addresses and private keys
    if (capturing) {
        // Match account addresses
        const addressMatch = output.match(/Account #(\d+): (0x[a-fA-F0-9]{40})/);
        if (addressMatch) {
            const index = parseInt(addressMatch[1]);
            if (!wallets[index]) {
                wallets[index] = { index, address: addressMatch[2] };
            }
        }

        // Match private keys
        const keyMatch = output.match(/Private Key: (0x[a-fA-F0-9]{64})/);
        if (keyMatch && wallets.length > 0) {
            // Find the last wallet without a private key
            for (let i = wallets.length - 1; i >= 0; i--) {
                if (wallets[i] && !wallets[i].privateKey) {
                    wallets[i].privateKey = keyMatch[1];
                    break;
                }
            }
        }

        // When we see "Started HTTP and WebSocket JSON-RPC server", save wallets
        if (output.includes('Started HTTP and WebSocket JSON-RPC server')) {
            capturing = false;
            saveWalletInfo();
        }
    }
});

hardhat.stderr.on('data', (data) => {
    process.stderr.write(data);
});

hardhat.on('close', (code) => {
    console.log(`\n🛑 Hardhat node exited with code ${code}`);
    process.exit(code);
});

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n\n🛑 Shutting down local node...');
    hardhat.kill('SIGINT');
});

process.on('SIGTERM', () => {
    hardhat.kill('SIGTERM');
});

function saveWalletInfo() {
    const walletData = {
        rpcUrl: 'http://127.0.0.1:8545',
        chainId: 31337,
        wallets: wallets.filter(w => w.address && w.privateKey),
        savedAt: new Date().toISOString()
    };

    // Ensure test directory exists
    const testDir = path.dirname(WALLET_INFO_FILE);
    if (!fs.existsSync(testDir)) {
        fs.mkdirSync(testDir, { recursive: true });
    }

    fs.writeFileSync(WALLET_INFO_FILE, JSON.stringify(walletData, null, 2));

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("💾 WALLET INFO SAVED");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`📁 File: ${WALLET_INFO_FILE}`);
    console.log(`👛 Wallets saved: ${walletData.wallets.length}`);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
    console.log("✅ Local node ready for testing!\n");
}
