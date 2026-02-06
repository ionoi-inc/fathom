const { ethers } = require("hardhat");

/**
 * Investigate recent staking contract activity
 *
 * Usage:
 *   npx hardhat run scripts/investigate-staking-activity.cjs --network base
 */

const STAKING_PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";
const FATHOM_TOKEN = "0x945320509683cfc75190684a8d258e8711353b07";

// Deployment block (from deployment file)
const DEPLOYMENT_BLOCK = 22000000; // Approximate, adjust if needed

const STAKING_ABI = [
    "function feePerWeightedStake() external view returns (uint256)",
    "function unclaimedFees() external view returns (uint256)",
    "function totalWeightedStake() external view returns (uint256)",
    "function totalStaked() external view returns (uint256)",
    "function treasury() external view returns (address)",
    "event Staked(address indexed user, uint256 indexed stakeIndex, uint256 amount, uint256 lockPeriod, uint256 unlockTime, uint256 multiplier)",
    "event Unstaked(address indexed user, uint256 indexed stakeIndex, uint256 amount)",
    "event FeesClaimed(address indexed user, uint256 indexed stakeIndex, uint256 amount)",
    "event FeesDistributed(uint256 totalAmount, uint256 stakerAmount, uint256 treasuryAmount, uint256 burnAmount)"
];

const ERC20_ABI = [
    "function balanceOf(address account) external view returns (uint256)",
    "function decimals() external view returns (uint8)"
];

async function main() {
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 INVESTIGATING STAKING CONTRACT ACTIVITY");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const staking = new ethers.Contract(STAKING_PROXY, STAKING_ABI, provider);
    const weth = new ethers.Contract(WETH_ADDRESS, ERC20_ABI, provider);
    const fathom = new ethers.Contract(FATHOM_TOKEN, ERC20_ABI, provider);

    // Get current block
    const currentBlock = await provider.getBlockNumber();
    console.log(`📦 Current Block: ${currentBlock}\n`);

    // Check contract state
    console.log("📊 Current Contract State:");
    const feePerWeightedStake = await staking.feePerWeightedStake();
    const unclaimedFees = await staking.unclaimedFees();
    const totalWeightedStake = await staking.totalWeightedStake();
    const treasury = await staking.treasury();

    console.log(`   Total Weighted Stake: ${ethers.formatEther(totalWeightedStake)} FTHM`);
    console.log(`   Fee Per Weighted Stake: ${ethers.formatEther(feePerWeightedStake)} WETH per FTHM`);
    console.log(`   Unclaimed Fees: ${ethers.formatEther(unclaimedFees)} WETH`);
    console.log(`   Treasury Address: ${treasury}\n`);

    // Check balances
    const contractWethBalance = await weth.balanceOf(STAKING_PROXY);
    const contractFathomBalance = await fathom.balanceOf(STAKING_PROXY);
    const treasuryWethBalance = await weth.balanceOf(treasury);
    const burnBalance = await weth.balanceOf("0x000000000000000000000000000000000000dEaD");

    console.log("💰 Token Balances:");
    console.log(`   Staking Contract WETH: ${ethers.formatEther(contractWethBalance)} WETH`);
    console.log(`   Staking Contract FATHOM: ${ethers.formatEther(contractFathomBalance)} FTHM`);
    console.log(`   Treasury WETH: ${ethers.formatEther(treasuryWethBalance)} WETH`);
    console.log(`   Burn Address WETH: ${ethers.formatEther(burnBalance)} WETH\n`);

    // Get recent events (last 10000 blocks, ~1.4 days)
    const fromBlock = Math.max(currentBlock - 10000, DEPLOYMENT_BLOCK);
    console.log(`📜 Recent Events (blocks ${fromBlock} to ${currentBlock}):\n`);

    try {
        // Staked events
        const stakedFilter = staking.filters.Staked();
        const stakedEvents = await staking.queryFilter(stakedFilter, fromBlock, currentBlock);
        console.log(`✅ Staked Events: ${stakedEvents.length}`);
        if (stakedEvents.length > 0) {
            const recentStakes = stakedEvents.slice(-5).reverse();
            for (const event of recentStakes) {
                const block = await provider.getBlock(event.blockNumber);
                console.log(`   - Block ${event.blockNumber} (${new Date(block.timestamp * 1000).toISOString()}):`);
                console.log(`     User: ${event.args.user}`);
                console.log(`     Amount: ${ethers.formatEther(event.args.amount)} FTHM`);
                console.log(`     Lock Period: ${event.args.lockPeriod.toString()} seconds`);
                console.log(`     Multiplier: ${ethers.formatUnits(event.args.multiplier, 2)}x`);
            }
        }
        console.log();

        // Unstaked events
        const unstakedFilter = staking.filters.Unstaked();
        const unstakedEvents = await staking.queryFilter(unstakedFilter, fromBlock, currentBlock);
        console.log(`❌ Unstaked Events: ${unstakedEvents.length}`);
        if (unstakedEvents.length > 0) {
            const recentUnstakes = unstakedEvents.slice(-5).reverse();
            for (const event of recentUnstakes) {
                const block = await provider.getBlock(event.blockNumber);
                console.log(`   - Block ${event.blockNumber} (${new Date(block.timestamp * 1000).toISOString()}):`);
                console.log(`     User: ${event.args.user}`);
                console.log(`     Amount: ${ethers.formatEther(event.args.amount)} FTHM`);
            }
        }
        console.log();

        // FeesClaimed events
        const claimedFilter = staking.filters.FeesClaimed();
        const claimedEvents = await staking.queryFilter(claimedFilter, fromBlock, currentBlock);
        console.log(`💰 Fees Claimed Events: ${claimedEvents.length}`);
        if (claimedEvents.length > 0) {
            const recentClaims = claimedEvents.slice(-5).reverse();
            for (const event of recentClaims) {
                const block = await provider.getBlock(event.blockNumber);
                console.log(`   - Block ${event.blockNumber} (${new Date(block.timestamp * 1000).toISOString()}):`);
                console.log(`     User: ${event.args.user}`);
                console.log(`     Amount: ${ethers.formatEther(event.args.amount)} WETH`);
            }
        }
        console.log();

        // FeesDistributed events
        const distributedFilter = staking.filters.FeesDistributed();
        const distributedEvents = await staking.queryFilter(distributedFilter, fromBlock, currentBlock);
        console.log(`📤 Fees Distributed Events: ${distributedEvents.length}`);
        if (distributedEvents.length > 0) {
            const recentDistributions = distributedEvents.slice(-5).reverse();
            for (const event of recentDistributions) {
                const block = await provider.getBlock(event.blockNumber);
                console.log(`   - Block ${event.blockNumber} (${new Date(block.timestamp * 1000).toISOString()}):`);
                console.log(`     Total Amount: ${ethers.formatEther(event.args.totalAmount)} WETH`);
                console.log(`     Staker Amount: ${ethers.formatEther(event.args.stakerAmount)} WETH`);
                console.log(`     Treasury Amount: ${ethers.formatEther(event.args.treasuryAmount)} WETH`);
                console.log(`     Burn Amount: ${ethers.formatEther(event.args.burnAmount)} WETH`);
            }
        }
        console.log();

    } catch (error) {
        console.error("⚠️  Error fetching events:", error.message);
    }

    // Get recent transactions from the contract
    console.log("📋 Recent Transactions:");
    try {
        const recentTxs = await provider.getLogs({
            address: STAKING_PROXY,
            fromBlock: fromBlock,
            toBlock: currentBlock,
        });
        console.log(`   Total transactions in last ~10000 blocks: ${recentTxs.length}`);
        if (recentTxs.length > 0) {
            const uniqueBlocks = [...new Set(recentTxs.map(tx => tx.blockNumber))].sort((a, b) => b - a);
            console.log(`   Unique blocks with activity: ${uniqueBlocks.length}`);
            console.log(`   Most recent activity in block: ${uniqueBlocks[0]}`);
        }
    } catch (error) {
        console.error("⚠️  Error fetching transactions:", error.message);
    }

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ Investigation complete!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Investigation failed:", error.message);
        console.error(error.stack);
        process.exit(1);
    });
