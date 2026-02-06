const { ethers } = require("hardhat");

/**
 * Verify fee distribution and check if stakers can claim
 *
 * Usage:
 *   npx hardhat run scripts/verify-distribution.cjs --network base
 */

const STAKING_PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";

const STAKING_ABI = [
    "function feePerWeightedStake() external view returns (uint256)",
    "function unclaimedFees() external view returns (uint256)",
    "function totalWeightedStake() external view returns (uint256)",
    "function treasury() external view returns (address)"
];

const ERC20_ABI = [
    "function balanceOf(address account) external view returns (uint256)"
];

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 VERIFYING DISTRIBUTION STATUS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const staking = new ethers.Contract(STAKING_PROXY, STAKING_ABI, provider);
    const weth = new ethers.Contract(WETH_ADDRESS, ERC20_ABI, provider);

    // Check contract state
    const feePerWeightedStake = await staking.feePerWeightedStake();
    const unclaimedFees = await staking.unclaimedFees();
    const totalWeightedStake = await staking.totalWeightedStake();
    const treasury = await staking.treasury();

    console.log("📊 Contract State:");
    console.log(`   Fee Per Weighted Stake: ${ethers.formatEther(feePerWeightedStake)} WETH per FTHM`);
    console.log(`   Unclaimed Fees (Total): ${ethers.formatEther(unclaimedFees)} WETH`);
    console.log(`   Total Weighted Stake: ${ethers.formatEther(totalWeightedStake)} FTHM`);
    console.log(`   Treasury Address: ${treasury}\n`);

    // Check balances
    const treasuryBalance = await weth.balanceOf(treasury);
    const burnBalance = await weth.balanceOf("0x000000000000000000000000000000000000dEaD");
    const contractBalance = await weth.balanceOf(STAKING_PROXY);

    console.log("💰 WETH Balances:");
    console.log(`   Staking Contract: ${ethers.formatEther(contractBalance)} WETH`);
    console.log(`   Treasury: ${ethers.formatEther(treasuryBalance)} WETH`);
    console.log(`   Burn Address: ${ethers.formatEther(burnBalance)} WETH\n`);

    // Calculate estimated per-staker payout
    if (totalWeightedStake > 0n && unclaimedFees > 0n) {
        const avgPayoutPerFTHM = unclaimedFees / totalWeightedStake;
        console.log("💡 Staker Information:");
        console.log(`   Unclaimed fees available: ${ethers.formatEther(unclaimedFees)} WETH`);
        console.log(`   Total weighted stake: ${ethers.formatEther(totalWeightedStake)} FTHM`);
        console.log(`   Estimated payout per weighted FTHM: ${ethers.formatEther(avgPayoutPerFTHM)} WETH`);
        console.log(`   \n✅ Distribution confirmed! Stakers can now claim their rewards using:`);
        console.log(`      - claimAllFees() - claims all pending rewards`);
        console.log(`      - claimFees(stakeIndex) - claims for specific stake position\n`);
    } else {
        console.log("⚠️  No unclaimed fees or no stakers detected\n");
    }

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ Verification complete!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Verification failed:", error.message);
        process.exit(1);
    });
