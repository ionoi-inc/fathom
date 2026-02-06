const { ethers } = require("ethers");
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });
require("dotenv").config({ path: require("path").join(__dirname, "..", ".env.local") });

const WALLET_TO_CHECK = "0x1934c902cd90aef3a378163a97ac87e38673d498";
const STAKING_CONTRACT = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";

const STAKING_ABI = [
    "function totalStaked(address user) external view returns (uint256)",
    "function totalPendingFees(address user) external view returns (uint256)",
    "function getStakeCount(address user) external view returns (uint256)",
    "function getStake(uint256 stakeId) external view returns (uint256 amount, uint256 lockPeriod, uint256 startTime, uint256 weightedAmount)",
    "function getUserStakes(address user) external view returns (uint256[] memory)",
    "event FeesClaimed(address indexed user, uint256 amount)",
    "event FeesDistributedWETH(uint256 totalFees, uint256 toStakers, uint256 toTreasury, uint256 toBurn)"
];

const WETH_ABI = [
    "function balanceOf(address account) external view returns (uint256)"
];

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 CHECKING WALLET STAKING STATUS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const alchemyKey = process.env.ALCHEMY_API_KEY;
    if (!alchemyKey) {
        console.error("❌ ERROR: ALCHEMY_API_KEY not set!");
        process.exit(1);
    }
    const rpcUrl = `https://base-mainnet.g.alchemy.com/v2/${alchemyKey}`;
    const provider = new ethers.JsonRpcProvider(rpcUrl);

    const stakingContract = new ethers.Contract(STAKING_CONTRACT, STAKING_ABI, provider);
    const weth = new ethers.Contract(WETH_ADDRESS, WETH_ABI, provider);

    console.log(`📋 Wallet: ${WALLET_TO_CHECK}\n`);

    try {
        // Check total staked
        const totalStaked = await stakingContract.totalStaked(WALLET_TO_CHECK);
        console.log(`💰 Total Staked: ${ethers.formatEther(totalStaked)} FATHOM`);

        // Check pending fees
        const totalPendingFees = await stakingContract.totalPendingFees(WALLET_TO_CHECK);
        console.log(`💎 Pending Fees: ${ethers.formatEther(totalPendingFees)} WETH`);

        // Check stake count
        const stakeCount = await stakingContract.getStakeCount(WALLET_TO_CHECK);
        console.log(`📊 Number of Stakes: ${stakeCount.toString()}\n`);

        if (stakeCount > 0n) {
            console.log("📋 Stake Details:\n");
            try {
                const userStakes = await stakingContract.getUserStakes(WALLET_TO_CHECK);
                for (let i = 0; i < userStakes.length; i++) {
                    const stakeId = userStakes[i];
                    const stake = await stakingContract.getStake(stakeId);
                    const lockPeriodDays = Number(stake.lockPeriod) / 86400;
                    const startDate = new Date(Number(stake.startTime) * 1000);
                    console.log(`   Stake #${stakeId.toString()}:`);
                    console.log(`      Amount: ${ethers.formatEther(stake.amount)} FATHOM`);
                    console.log(`      Lock Period: ${lockPeriodDays.toFixed(1)} days`);
                    console.log(`      Weighted Amount: ${ethers.formatEther(stake.weightedAmount)} FATHOM`);
                    console.log(`      Start Time: ${startDate.toISOString()}\n`);
                }
            } catch (error) {
                console.log(`   Error fetching stake details: ${error.message}\n`);
            }
        } else {
            console.log("⚠️  This wallet has NO staking positions\n");
        }

        // Check WETH balance
        const wethBalance = await weth.balanceOf(WALLET_TO_CHECK);
        console.log(`💧 WETH Balance: ${ethers.formatEther(wethBalance)} WETH\n`);

        // Check recent claim events
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("📜 RECENT FEE CLAIMS");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

        try {
            const currentBlock = await provider.getBlockNumber();
            const fromBlock = currentBlock - 10000; // Last ~10000 blocks (~1.5 days)

            const claimFilter = stakingContract.filters.FeesClaimed(WALLET_TO_CHECK);
            const claimEvents = await stakingContract.queryFilter(claimFilter, fromBlock, currentBlock);

            if (claimEvents.length > 0) {
                console.log(`✅ Found ${claimEvents.length} claim event(s) in last ${currentBlock - fromBlock} blocks:\n`);
                for (const event of claimEvents) {
                    const block = await provider.getBlock(event.blockNumber);
                    const timestamp = new Date(block.timestamp * 1000);
                    console.log(`   📅 ${timestamp.toISOString()}`);
                    console.log(`   💰 Amount: ${ethers.formatEther(event.args.amount)} WETH`);
                    console.log(`   🔗 Transaction: https://basescan.org/tx/${event.transactionHash}\n`);
                }
            } else {
                console.log(`⚠️  No claim events found in last ${currentBlock - fromBlock} blocks`);
                console.log(`   (This wallet has not claimed fees recently)\n`);
            }
        } catch (error) {
            console.log(`❌ Error checking claim events: ${error.message}\n`);
        }

        // Summary
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("📊 SUMMARY");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

        if (totalStaked > 0n) {
            console.log(`✅ Wallet IS staking: ${ethers.formatEther(totalStaked)} FATHOM`);
            if (totalPendingFees > 0n) {
                console.log(`✅ Has pending fees: ${ethers.formatEther(totalPendingFees)} WETH (ready to claim)`);
            } else {
                console.log(`⚪ No pending fees (all claimed or no distributions yet)`);
            }
        } else {
            console.log(`❌ Wallet is NOT staking (no staked FATHOM)`);
            console.log(`   → This wallet is NOT receiving staking fees`);
        }

        console.log(`\n🔗 Basescan: https://basescan.org/address/${WALLET_TO_CHECK}`);
        console.log(`🔗 Staking Contract: https://basescan.org/address/${STAKING_CONTRACT}`);

    } catch (error) {
        console.error("\n❌ Error:", error.message);
        console.error(error.stack);
        process.exit(1);
    }
}

main().catch(console.error);
