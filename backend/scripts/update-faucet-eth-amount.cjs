const { ethers } = require("hardhat");
const { parseEther, formatEther } = require("ethers");
const https = require("https");

/**
 * Update Faucet ETH Amount Script
 * Updates the ETH claim amount based on current ETH price
 *
 * Usage:
 *   npm run faucet:update-eth -- --address <faucet-address>
 *   OR set FAUCET_ADDRESS in .env
 */

async function fetchEthPrice() {
    return new Promise((resolve, reject) => {
        https.get('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd', (res) => {
            let data = '';
            res.on('data', (chunk) => { data += chunk; });
            res.on('end', () => {
                try {
                    const json = JSON.parse(data);
                    resolve(json?.ethereum?.usd || null);
                } catch (e) {
                    reject(e);
                }
            });
        }).on('error', reject);
    });
}

async function main() {
    const signers = await ethers.getSigners();
    if (!signers || signers.length === 0) {
        console.error("❌ ERROR: No signers found!");
        process.exit(1);
    }

    const [deployer] = signers;
    const ETH_USD_VALUE = 0.02; // $0.02 USD

    // Get faucet address
    const faucetAddress = process.argv.find(arg => arg.startsWith("--address"))?.split("=")[1]
        || process.env.FAUCET_ADDRESS
        || null;

    if (!faucetAddress) {
        console.error("❌ ERROR: Faucet address not provided!");
        console.error("Usage: npm run faucet:update-eth -- --address=0x...");
        process.exit(1);
    }

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("💱 UPDATE FAUCET ETH AMOUNT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log("Faucet Address:", faucetAddress);
    console.log("Deployer:", deployer.address);
    console.log("");

    // Get current ETH amount
    const Faucet = await ethers.getContractFactory("FathomFaucet");
    const faucet = Faucet.attach(faucetAddress);
    const currentEthAmount = await faucet.ethClaimAmount();
    console.log("📊 Current Configuration:");
    console.log(`   Current ETH Amount: ${formatEther(currentEthAmount)} ETH`);
    console.log("");

    // Fetch new ETH price
    console.log("💱 Fetching current ETH price...");
    const ethPrice = await fetchEthPrice();

    if (!ethPrice) {
        console.error("❌ ERROR: Could not fetch ETH price!");
        process.exit(1);
    }

    const newEthAmount = parseEther((ETH_USD_VALUE / ethPrice).toString());
    console.log(`   ✅ ETH Price: $${ethPrice.toFixed(2)} USD`);
    console.log(`   ✅ New ETH Amount: ${formatEther(newEthAmount)} ETH (~$${ETH_USD_VALUE.toFixed(2)})`);
    console.log("");

    // Check if update is needed
    const difference = newEthAmount > currentEthAmount
        ? newEthAmount - currentEthAmount
        : currentEthAmount - newEthAmount;
    const percentChange = Number(formatEther(difference)) / Number(formatEther(currentEthAmount)) * 100;

    if (percentChange < 1) {
        console.log("   ℹ️  ETH amount is already close to target (less than 1% difference)");
        console.log("   ℹ️  Update not necessary, but proceeding anyway...");
        console.log("");
    }

    // Update ETH amount
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("⚙️  UPDATING ETH CLAIM AMOUNT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log("   ⏳ Sending transaction...");

    const tx = await faucet.connect(deployer).setEthClaimAmount(newEthAmount);
    console.log("   📝 Transaction hash:", tx.hash);
    console.log("   ⏳ Waiting for confirmation...");

    await tx.wait();

    console.log("   ✅ ETH claim amount updated!");
    console.log("");

    // Verify
    const updatedAmount = await faucet.ethClaimAmount();
    console.log("📋 Updated Configuration:");
    console.log(`   ETH Claim Amount: ${formatEther(updatedAmount)} ETH`);
    console.log(`   USD Value: $${ETH_USD_VALUE.toFixed(2)}`);
    console.log("");
    console.log("🔗 View transaction:");
    console.log(`   https://basescan.org/tx/${tx.hash}`);
    console.log("");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ ERROR:", error);
        process.exit(1);
    });

