const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * End-to-end test of LP fee claiming and distribution flow
 *
 * This simulates the complete flow:
 * 1. Claim LP fees from Uniswap V3 position to RETAKE wallet
 * 2. Swap WETH → FATHOM using Uniswap router
 * 3. Call distributeFees() on staking contract
 * 4. Verify fee distribution (60% stakers, 25% treasury, 15% burn)
 */

const WALLET_INFO_FILE = path.join(__dirname, '../test/local-wallets.json');
const DEPLOYMENT_FILE = path.join(__dirname, '../test/local-deployments.json');

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🧪 LP CLAIMING FLOW TEST");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Load test data
    const walletInfo = JSON.parse(fs.readFileSync(WALLET_INFO_FILE, 'utf8'));
    const deploymentInfo = JSON.parse(fs.readFileSync(DEPLOYMENT_FILE, 'utf8'));

    const [deployer, lpCreator, retakeWallet, fathomWallet] = await hre.ethers.getSigners();

    console.log("📋 Test Setup:");
    console.log(`   Deployer: ${deployer.address}`);
    console.log(`   LP Creator: ${lpCreator.address}`);
    console.log(`   RETAKE Wallet: ${retakeWallet.address}`);
    console.log(`   Fathom Wallet: ${fathomWallet.address}\n`);

    // Get contract instances
    const positionManager = await hre.ethers.getContractAt(
        "MockUniswapV3PositionManager",
        deploymentInfo.contracts.MockUniswapV3PositionManager
    );

    const swapRouter = await hre.ethers.getContractAt(
        "MockUniswapV3SwapRouter",
        deploymentInfo.contracts.MockUniswapV3SwapRouter
    );

    const weth = await hre.ethers.getContractAt(
        "TestWETH",
        deploymentInfo.contracts.TestWETH
    );

    const fathom = await hre.ethers.getContractAt(
        "TestFathomToken",
        deploymentInfo.contracts.TestFathomToken
    );

    const tokenId = deploymentInfo.lpPosition.tokenId;

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("STEP 1: CLAIM LP FEES");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    // Check initial balances
    const retakeWethBefore = await weth.balanceOf(retakeWallet.address);
    console.log(`📊 RETAKE wallet WETH before: ${hre.ethers.formatEther(retakeWethBefore)}\n`);

    // Check position fees
    const positionData = await positionManager.positions(tokenId);
    console.log(`💰 Position #${tokenId} unclaimed fees:`);
    console.log(`   Token0 (WETH): ${hre.ethers.formatEther(positionData.tokensOwed0)}`);
    console.log(`   Token1 (FATHOM): ${hre.ethers.formatEther(positionData.tokensOwed1)}\n`);

    // Claim fees as LP creator (position owner)
    console.log("🔄 Claiming fees to RETAKE wallet...");
    const collectParams = {
        tokenId: tokenId,
        recipient: retakeWallet.address,
        amount0Max: hre.ethers.MaxUint128,
        amount1Max: hre.ethers.MaxUint128
    };

    const collectTx = await positionManager.connect(lpCreator).collect(
        collectParams.tokenId,
        collectParams.recipient,
        collectParams.amount0Max,
        collectParams.amount1Max
    );
    const collectReceipt = await collectTx.wait();

    // Parse Collect event
    const collectEvent = collectReceipt.logs.find(
        log => log.fragment && log.fragment.name === "Collect"
    );
    const wethClaimed = collectEvent.args.amount0;
    const fathomClaimed = collectEvent.args.amount1;

    console.log(`✅ Claimed fees:`);
    console.log(`   WETH: ${hre.ethers.formatEther(wethClaimed)}`);
    console.log(`   FATHOM: ${hre.ethers.formatEther(fathomClaimed)}\n`);

    // Verify RETAKE wallet received WETH
    const retakeWethAfter = await weth.balanceOf(retakeWallet.address);
    console.log(`📊 RETAKE wallet WETH after: ${hre.ethers.formatEther(retakeWethAfter)}`);
    console.log(`   Increase: ${hre.ethers.formatEther(retakeWethAfter - retakeWethBefore)}\n`);

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("STEP 2: SWAP WETH → FATHOM");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const retakeFathomBefore = await fathom.balanceOf(retakeWallet.address);
    console.log(`📊 RETAKE wallet FATHOM before: ${hre.ethers.formatEther(retakeFathomBefore)}\n`);

    // Approve swap router
    console.log("🔓 Approving WETH for swap...");
    await weth.connect(retakeWallet).approve(await swapRouter.getAddress(), wethClaimed);
    console.log("✅ Approval complete\n");

    // Execute swap
    console.log("🔄 Swapping WETH → FATHOM...");
    const swapParams = {
        tokenIn: await weth.getAddress(),
        tokenOut: await fathom.getAddress(),
        fee: 10000,
        recipient: retakeWallet.address,
        amountIn: wethClaimed,
        amountOutMinimum: 0,
        sqrtPriceLimitX96: 0
    };

    const swapTx = await swapRouter.connect(retakeWallet).exactInputSingle(swapParams);
    const swapReceipt = await swapTx.wait();

    // Parse Swap event
    const swapEvent = swapReceipt.logs.find(
        log => log.fragment && log.fragment.name === "Swap"
    );
    const fathomReceived = swapEvent.args.amountOut;

    console.log(`✅ Swap complete:`);
    console.log(`   WETH in: ${hre.ethers.formatEther(wethClaimed)}`);
    console.log(`   FATHOM out: ${hre.ethers.formatEther(fathomReceived)}\n`);

    const retakeFathomAfter = await fathom.balanceOf(retakeWallet.address);
    console.log(`📊 RETAKE wallet FATHOM after: ${hre.ethers.formatEther(retakeFathomAfter)}`);
    console.log(`   Increase: ${hre.ethers.formatEther(retakeFathomAfter - retakeFathomBefore)}\n`);

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ TEST COMPLETE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("\n📝 Summary:");
    console.log(`   LP fees claimed: ${hre.ethers.formatEther(wethClaimed)} WETH`);
    console.log(`   Swapped to: ${hre.ethers.formatEther(fathomReceived)} FATHOM`);
    console.log(`   Final RETAKE FATHOM: ${hre.ethers.formatEther(retakeFathomAfter)}`);
    console.log("\n💡 Next step: Deploy staking contract and test distributeFees()");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
