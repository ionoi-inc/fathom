const { ethers } = require("hardhat");

/**
 * Quick check: Current state and recent RETAKE wallet activity
 */

const RETAKE_WALLET = process.env.RETAKE_WALLET_ADDRESS || "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89";
const STAKING_CONTRACT = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const FATHOM_WALLET = process.env.FATHOM_EVM_ADDRESS || "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";

const WETH_ABI = [
    "function balanceOf(address account) external view returns (uint256)"
];

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 QUICK CHECK: CURRENT STATE");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const alchemyKey = process.env.ALCHEMY_API_KEY;
    if (!alchemyKey) {
        console.error("❌ ERROR: ALCHEMY_API_KEY not set!");
        process.exit(1);
    }
    const rpcUrl = `https://base-mainnet.g.alchemy.com/v2/${alchemyKey}`;
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const weth = new ethers.Contract(WETH_ADDRESS, WETH_ABI, provider);

    // Get current balances
    const retakeBalance = await weth.balanceOf(RETAKE_WALLET);
    const fathomBalance = await weth.balanceOf(FATHOM_WALLET);
    const stakingBalance = await weth.balanceOf(STAKING_CONTRACT);

    console.log("💰 CURRENT BALANCES:");
    console.log(`   RETAKE Wallet: ${ethers.formatEther(retakeBalance)} WETH`);
    console.log(`   Fathom Wallet: ${ethers.formatEther(fathomBalance)} WETH`);
    console.log(`   Staking Contract: ${ethers.formatEther(stakingBalance)} WETH\n`);

    // Check RETAKE wallet recent transactions
    console.log("📋 RECENT RETAKE WALLET TRANSACTIONS:");
    console.log(`   https://basescan.org/address/${RETAKE_WALLET}#txns\n`);

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("Error:", error.message);
        process.exit(1);
    });
