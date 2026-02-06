const { ethers } = require("hardhat");

/**
 * URGENT: Check staking contract fee distribution settings
 *
 * Usage:
 *   npx hardhat run scripts/check-contract-settings.cjs --network base
 */

const STAKING_PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";

const STAKING_ABI = [
    "function stakerFeePercent() external view returns (uint256)",
    "function treasuryFeePercent() external view returns (uint256)",
    "function burnFeePercent() external view returns (uint256)",
    "function unclaimedFees() external view returns (uint256)",
    "function totalWeightedStake() external view returns (uint256)"
];

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🚨 URGENT: CHECKING CONTRACT SETTINGS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const staking = new ethers.Contract(STAKING_PROXY, STAKING_ABI, provider);

    // Check current settings
    const stakerPercent = await staking.stakerFeePercent();
    const treasuryPercent = await staking.treasuryFeePercent();
    const burnPercent = await staking.burnFeePercent();
    const unclaimedFees = await staking.unclaimedFees();
    const totalWeightedStake = await staking.totalWeightedStake();

    console.log("📊 CURRENT CONTRACT SETTINGS:");
    console.log(`   Staker Fee Percent: ${stakerPercent.toString()} (${(Number(stakerPercent) / 100).toFixed(2)}%)`);
    console.log(`   Treasury Fee Percent: ${treasuryPercent.toString()} (${(Number(treasuryPercent) / 100).toFixed(2)}%)`);
    console.log(`   Burn Fee Percent: ${burnPercent.toString()} (${(Number(burnPercent) / 100).toFixed(2)}%)`);
    console.log(`   Total: ${((Number(stakerPercent) + Number(treasuryPercent) + Number(burnPercent)) / 100).toFixed(2)}%\n`);

    console.log("💰 CURRENT STATE:");
    console.log(`   Unclaimed Fees: ${ethers.formatEther(unclaimedFees)} WETH`);
    console.log(`   Total Weighted Stake: ${ethers.formatEther(totalWeightedStake)} FTHM\n`);

    if (Number(burnPercent) > 0) {
        console.log("🚨 WARNING: BURN PERCENTAGE IS > 0!");
        console.log("   This means fees are being BURNED as WETH!");
        console.log("   Need to set burnPercent to 0 immediately!\n");
    }

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Error:", error.message);
        process.exit(1);
    });
