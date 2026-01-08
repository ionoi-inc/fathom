const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Deploy mock Uniswap V3 contracts and create a test LP position
 */

const WALLET_INFO_FILE = path.join(__dirname, '../test/local-wallets.json');
const DEPLOYMENT_FILE = path.join(__dirname, '../test/local-deployments.json');

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🦄 SETTING UP MOCK UNISWAP V3");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Load wallet and deployment info
    const walletInfo = JSON.parse(fs.readFileSync(WALLET_INFO_FILE, 'utf8'));
    const deploymentInfo = JSON.parse(fs.readFileSync(DEPLOYMENT_FILE, 'utf8'));

    const [deployer, lpCreator] = await hre.ethers.getSigners();
    console.log(`📝 Deployer: ${deployer.address}`);
    console.log(`👤 LP Creator: ${lpCreator.address}\n`);

    // Deploy Mock Uniswap contracts
    console.log("🔨 Deploying MockUniswapV3PositionManager...");
    const PositionManager = await hre.ethers.getContractFactory("MockUniswapV3PositionManager");
    const positionManager = await PositionManager.deploy();
    await positionManager.waitForDeployment();
    const positionManagerAddress = await positionManager.getAddress();
    console.log(`✅ Position Manager: ${positionManagerAddress}\n`);

    console.log("🔨 Deploying MockUniswapV3SwapRouter...");
    const SwapRouter = await hre.ethers.getContractFactory("MockUniswapV3SwapRouter");
    const swapRouter = await SwapRouter.deploy();
    await swapRouter.waitForDeployment();
    const swapRouterAddress = await swapRouter.getAddress();
    console.log(`✅ Swap Router: ${swapRouterAddress}\n`);

    // Get token contracts
    const weth = await hre.ethers.getContractAt("TestWETH", deploymentInfo.contracts.TestWETH);
    const fathom = await hre.ethers.getContractAt("TestFathomToken", deploymentInfo.contracts.TestFathomToken);

    // Fund swap router with FATHOM so it can execute swaps
    console.log("💰 Funding swap router with FATHOM...");
    const routerFunding = hre.ethers.parseEther("10000000"); // 10M FATHOM
    await fathom.transfer(swapRouterAddress, routerFunding);
    console.log(`✅ Funded router with ${hre.ethers.formatEther(routerFunding)} FATHOM\n`);

    // Create LP position as lpCreator (wallet #1)
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("💧 CREATING LP POSITION");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const lpAmount0 = hre.ethers.parseEther("50"); // 50 WETH
    const lpAmount1 = hre.ethers.parseEther("5000"); // 5000 FATHOM

    console.log(`Amounts: ${hre.ethers.formatEther(lpAmount0)} WETH, ${hre.ethers.formatEther(lpAmount1)} FATHOM`);

    // Get lpCreator's contracts
    const wethAsLpCreator = weth.connect(lpCreator);
    const fathomAsLpCreator = fathom.connect(lpCreator);
    const positionManagerAsLpCreator = positionManager.connect(lpCreator);

    // Approve position manager
    console.log("\n🔓 Approving tokens...");
    await wethAsLpCreator.approve(positionManagerAddress, lpAmount0);
    await fathomAsLpCreator.approve(positionManagerAddress, lpAmount1);
    console.log("✅ Approvals complete\n");

    // Mint position
    console.log("🏊 Minting LP position...");
    const tx = await positionManagerAsLpCreator.mint(
        await weth.getAddress(),
        await fathom.getAddress(),
        10000, // 1% fee tier
        -887220, // tickLower (full range)
        887220, // tickUpper (full range)
        lpAmount0,
        lpAmount1,
        0, // amount0Min
        0, // amount1Min
        lpCreator.address, // recipient
        Math.floor(Date.now() / 1000) + 3600 // deadline
    );
    const receipt = await tx.wait();

    // Get token ID from Transfer event
    const transferEvent = receipt.logs.find(
        log => log.topics[0] === hre.ethers.id("Transfer(address,address,uint256)")
    );
    const tokenId = BigInt(transferEvent.topics[3]);

    console.log(`✅ LP Position created!`);
    console.log(`   Token ID: ${tokenId.toString()}`);
    console.log(`   Owner: ${lpCreator.address}\n`);

    // Simulate fee accumulation
    console.log("💸 Simulating fee accumulation...");
    const fees0 = hre.ethers.parseEther("1"); // 1 WETH in fees
    const fees1 = hre.ethers.parseEther("100"); // 100 FATHOM in fees

    // Transfer fees to position manager
    await weth.transfer(positionManagerAddress, fees0);
    await fathom.transfer(positionManagerAddress, fees1);

    // Add fees to the position
    await positionManager.addFees(tokenId, fees0, fees1);
    console.log(`✅ Added ${hre.ethers.formatEther(fees0)} WETH and ${hre.ethers.formatEther(fees1)} FATHOM in fees\n`);

    // Update deployment file
    deploymentInfo.contracts.MockUniswapV3PositionManager = positionManagerAddress;
    deploymentInfo.contracts.MockUniswapV3SwapRouter = swapRouterAddress;
    deploymentInfo.lpPosition = {
        tokenId: tokenId.toString(),
        owner: lpCreator.address,
        token0: await weth.getAddress(),
        token1: await fathom.getAddress(),
        fee: 10000
    };

    fs.writeFileSync(DEPLOYMENT_FILE, JSON.stringify(deploymentInfo, null, 2));

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ UNISWAP SETUP COMPLETE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log(`LP Position Token ID: ${tokenId.toString()}`);
    console.log(`Position Owner: ${lpCreator.address}`);
    console.log(`Uncollected Fees: ${hre.ethers.formatEther(fees0)} WETH, ${hre.ethers.formatEther(fees1)} FATHOM`);
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
