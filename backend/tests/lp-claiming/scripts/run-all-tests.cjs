#!/usr/bin/env node
const { spawn } = require('child_process');
const path = require('path');

/**
 * Master test runner - executes all test scripts in order
 *
 * This script automates the complete local testing flow:
 * 1. Deploy test tokens
 * 2. Distribute tokens to test wallets
 * 3. Set up mock Uniswap V3 contracts
 * 4. Run LP claiming flow test
 *
 * Prerequisites: Local node must be running (use start-local-node.cjs)
 */

const scripts = [
    { name: "Deploy Test Tokens", file: "test-deploy-tokens.cjs" },
    { name: "Distribute Tokens", file: "test-distribute-tokens.cjs" },
    { name: "Setup Uniswap V3", file: "test-setup-uniswap.cjs" },
    { name: "LP Claiming Flow Test", file: "test-lp-claiming-flow.cjs" }
];

let currentScript = 0;

console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log("🧪 RUNNING ALL TESTS");
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
console.log(`Total scripts: ${scripts.length}\n`);

function runNextScript() {
    if (currentScript >= scripts.length) {
        console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("✅ ALL TESTS COMPLETE");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
        process.exit(0);
        return;
    }

    const script = scripts[currentScript];
    console.log(`\n${'='.repeat(60)}`);
    console.log(`[${currentScript + 1}/${scripts.length}] ${script.name}`);
    console.log(`${'='.repeat(60)}\n`);

    const scriptPath = path.join(__dirname, script.file);
    const child = spawn('node', [scriptPath], {
        cwd: path.join(__dirname, '..'),
        stdio: 'inherit',
        shell: true
    });

    child.on('close', (code) => {
        if (code !== 0) {
            console.error(`\n❌ Script "${script.name}" failed with code ${code}`);
            process.exit(code);
        }
        currentScript++;
        runNextScript();
    });
}

// Check if local node is running
const { execSync } = require('child_process');
const fs = require('fs');
const walletFile = path.join(__dirname, '../test/local-wallets.json');

if (!fs.existsSync(walletFile)) {
    console.error("❌ Local node not running!");
    console.error("\n💡 Please run this command in a separate terminal first:");
    console.error("   node scripts/start-local-node.cjs\n");
    process.exit(1);
}

// Start running scripts
runNextScript();
