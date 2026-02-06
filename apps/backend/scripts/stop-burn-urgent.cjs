const { ethers } = require("hardhat");

/**
 * URGENT: Stop WETH burning by setting burn percent to 0
 *
 * Usage:
 *   npx hardhat run scripts/stop-burn-urgent.cjs --network base
 *
 * IMPORTANT: This requires FATHOM_EVM_PRIVATE_KEY to be set
 */

const STAKING_PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";

const STAKING_ABI = [
    "function updateFeeDistribution(uint256 _stakerPercent, uint256 _treasuryPercent, uint256 _burnPercent) external",
    "function stakerFeePercent() external view returns (uint256)",
    "function treasuryFeePercent() external view returns (uint256)",
    "function burnFeePercent() external view returns (uint256)"
];

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🚨 URGENT: STOPPING WETH BURNING");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const privateKey = process.env.FATHOM_EVM_PRIVATE_KEY;
    if (!privateKey) {
        console.error("❌ ERROR: FATHOM_EVM_PRIVATE_KEY not set!");
        console.error("   Cannot update contract without private key\n");
        process.exit(1);
    }

    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const wallet = new ethers.Wallet(privateKey, provider);
    const staking = new ethers.Contract(STAKING_PROXY, STAKING_ABI, wallet);

    // Check current settings
    const currentStaker = await staking.stakerFeePercent();
    const currentTreasury = await staking.treasuryFeePercent();
    const currentBurn = await staking.burnFeePercent();

    console.log("📊 CURRENT SETTINGS:");
    console.log(`   Staker: ${(Number(currentStaker) / 100).toFixed(2)}%`);
    console.log(`   Treasury: ${(Number(currentTreasury) / 100).toFixed(2)}%`);
    console.log(`   Burn: ${(Number(currentBurn) / 100).toFixed(2)}%`);
    console.log(`   Wallet: ${wallet.address}\n`);

    if (Number(currentBurn) === 0) {
        console.log("✅ Burn percentage is already 0. No action needed.\n");
        return;
    }

    // Calculate new percentages: distribute burn portion to stakers and treasury
    // Current: 60% stakers, 25% treasury, 15% burn
    // New: 100% split between stakers and treasury (70.59% stakers, 29.41% treasury)
    const totalNonBurn = Number(currentStaker) + Number(currentTreasury);
    const newStakerPercent = Math.round((Number(currentStaker) * 10000) / totalNonBurn);
    const newTreasuryPercent = 10000 - newStakerPercent;
    const newBurnPercent = 0;

    console.log("📊 NEW SETTINGS:");
    console.log(`   Staker: ${(newStakerPercent / 100).toFixed(2)}%`);
    console.log(`   Treasury: ${(newTreasuryPercent / 100).toFixed(2)}%`);
    console.log(`   Burn: 0.00%\n`);

    console.log("⚠️  Ready to update contract. This will STOP WETH burning.");
    console.log("   Press Ctrl+C to cancel, or wait 3 seconds to proceed...\n");
    await new Promise(resolve => setTimeout(resolve, 3000));

    try {
        console.log("📤 Sending transaction...\n");
        const tx = await staking.updateFeeDistribution(
            newStakerPercent,
            newTreasuryPercent,
            newBurnPercent
        );
        console.log(`   Transaction hash: ${tx.hash}`);
        console.log("   Waiting for confirmation...\n");

        const receipt = await tx.wait();
        console.log("✅ Transaction confirmed!");
        console.log(`   Block: ${receipt.blockNumber}`);
        console.log(`   Status: ${receipt.status === 1 ? 'Success' : 'Failed'}\n`);

        // Verify new settings
        const verifyStaker = await staking.stakerFeePercent();
        const verifyTreasury = await staking.treasuryFeePercent();
        const verifyBurn = await staking.burnFeePercent();

        console.log("✅ VERIFIED NEW SETTINGS:");
        console.log(`   Staker: ${(Number(verifyStaker) / 100).toFixed(2)}%`);
        console.log(`   Treasury: ${(Number(verifyTreasury) / 100).toFixed(2)}%`);
        console.log(`   Burn: ${(Number(verifyBurn) / 100).toFixed(2)}%\n`);
        console.log("🎉 WETH BURNING STOPPED!\n");
    } catch (error) {
        console.error("❌ Transaction failed:", error.message);
        if (error.reason) {
            console.error("   Reason:", error.reason);
        }
        process.exit(1);
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Error:", error.message);
        console.error(error.stack);
        process.exit(1);
    });
