const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Distribute test tokens to local wallets for testing
 */

const WALLET_INFO_FILE = path.join(__dirname, '../test/local-wallets.json');
const DEPLOYMENT_FILE = path.join(__dirname, '../test/local-deployments.json');

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("💸 DISTRIBUTING TEST TOKENS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Load wallet info
    if (!fs.existsSync(WALLET_INFO_FILE)) {
        console.error("❌ Wallet info file not found. Run start-local-node.cjs first.");
        process.exit(1);
    }

    const walletInfo = JSON.parse(fs.readFileSync(WALLET_INFO_FILE, 'utf8'));
    console.log(`📂 Loaded ${walletInfo.wallets.length} wallets from ${WALLET_INFO_FILE}\n`);

    // Load deployment info
    if (!fs.existsSync(DEPLOYMENT_FILE)) {
        console.error("❌ Deployment file not found. Run test-deploy-tokens.cjs first.");
        process.exit(1);
    }

    const deploymentInfo = JSON.parse(fs.readFileSync(DEPLOYMENT_FILE, 'utf8'));
    console.log(`📂 Loaded deployment info from ${DEPLOYMENT_FILE}\n`);

    const [deployer] = await hre.ethers.getSigners();
    console.log(`📝 Deployer: ${deployer.address}\n`);

    // Get contract instances
    const weth = await hre.ethers.getContractAt(
        "TestWETH",
        deploymentInfo.contracts.TestWETH
    );

    const fathom = await hre.ethers.getContractAt(
        "TestFathomToken",
        deploymentInfo.contracts.TestFathomToken
    );

    console.log(`🪙 WETH: ${await weth.getAddress()}`);
    console.log(`🪙 FATHOM: ${await fathom.getAddress()}\n`);

    // Distribution amounts
    const WETH_AMOUNT = hre.ethers.parseEther("100"); // 100 WETH per wallet
    const FATHOM_AMOUNT = hre.ethers.parseEther("10000"); // 10,000 FATHOM per wallet

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("📊 DISTRIBUTION PLAN");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`Per wallet: ${hre.ethers.formatEther(WETH_AMOUNT)} WETH`);
    console.log(`Per wallet: ${hre.ethers.formatEther(FATHOM_AMOUNT)} FATHOM`);
    console.log(`Recipients: ${walletInfo.wallets.length - 1} wallets (skip deployer)\n`);

    // Distribute to all wallets except the first one (deployer)
    for (let i = 1; i < walletInfo.wallets.length && i < 5; i++) {
        const wallet = walletInfo.wallets[i];
        console.log(`\n💸 Distributing to Wallet #${i}: ${wallet.address}`);

        // Mint and send WETH
        const wethTx = await weth.mint(wallet.address, WETH_AMOUNT);
        await wethTx.wait();
        console.log(`  ✅ Sent ${hre.ethers.formatEther(WETH_AMOUNT)} WETH`);

        // Transfer FATHOM
        const fathomTx = await fathom.transfer(wallet.address, FATHOM_AMOUNT);
        await fathomTx.wait();
        console.log(`  ✅ Sent ${hre.ethers.formatEther(FATHOM_AMOUNT)} FATHOM`);
    }

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ TOKEN DISTRIBUTION COMPLETE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Show final balances
    console.log("📊 Final Balances:");
    for (let i = 0; i < Math.min(walletInfo.wallets.length, 5); i++) {
        const wallet = walletInfo.wallets[i];
        const wethBal = await weth.balanceOf(wallet.address);
        const fathomBal = await fathom.balanceOf(wallet.address);

        console.log(`\nWallet #${i}: ${wallet.address}`);
        console.log(`  WETH: ${hre.ethers.formatEther(wethBal)}`);
        console.log(`  FATHOM: ${hre.ethers.formatEther(fathomBal)}`);
    }

    console.log("\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
