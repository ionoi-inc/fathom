const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Deploy test tokens (FATHOM and WETH) to local node
 * Save deployment addresses for use in other test scripts
 */

const DEPLOYMENT_FILE = path.join(__dirname, '../test/local-deployments.json');

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🪙 DEPLOYING TEST TOKENS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const [deployer] = await hre.ethers.getSigners();
    console.log(`📝 Deployer: ${deployer.address}`);

    const balance = await hre.ethers.provider.getBalance(deployer.address);
    console.log(`💰 Balance: ${hre.ethers.formatEther(balance)} ETH\n`);

    // Deploy TestWETH
    console.log("🔨 Deploying TestWETH...");
    const TestWETH = await hre.ethers.getContractFactory("TestWETH");
    const weth = await TestWETH.deploy();
    await weth.waitForDeployment();
    const wethAddress = await weth.getAddress();
    console.log(`✅ TestWETH deployed: ${wethAddress}\n`);

    // Deploy TestFathomToken
    console.log("🔨 Deploying TestFathomToken...");
    const TestFathomToken = await hre.ethers.getContractFactory("TestFathomToken");
    const fathom = await TestFathomToken.deploy();
    await fathom.waitForDeployment();
    const fathomAddress = await fathom.getAddress();
    console.log(`✅ TestFathomToken deployed: ${fathomAddress}\n`);

    // Check initial balances
    const fathomBalance = await fathom.balanceOf(deployer.address);
    console.log(`📊 Deployer FATHOM balance: ${hre.ethers.formatEther(fathomBalance)} TFTHM`);

    // Save deployment info
    const deploymentData = {
        network: 'localhost',
        chainId: 31337,
        deployer: deployer.address,
        contracts: {
            TestWETH: wethAddress,
            TestFathomToken: fathomAddress
        },
        deployedAt: new Date().toISOString()
    };

    // Ensure test directory exists
    const testDir = path.dirname(DEPLOYMENT_FILE);
    if (!fs.existsSync(testDir)) {
        fs.mkdirSync(testDir, { recursive: true });
    }

    fs.writeFileSync(DEPLOYMENT_FILE, JSON.stringify(deploymentData, null, 2));

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("💾 DEPLOYMENT INFO SAVED");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`📁 File: ${DEPLOYMENT_FILE}`);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
