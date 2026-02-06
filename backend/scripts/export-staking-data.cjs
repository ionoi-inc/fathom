const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Export staking contract addresses and transactions to file
 *
 * Usage:
 *   npx hardhat run scripts/export-staking-data.cjs --network base
 */

const STAKING_PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";
const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD";
const TREASURY_ADDRESS = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";

const STAKING_ABI = [
    "function stakerFeePercent() external view returns (uint256)",
    "function treasuryFeePercent() external view returns (uint256)",
    "function burnFeePercent() external view returns (uint256)",
    "event FeesDistributedWETH(uint256 totalFees, uint256 toStakers, uint256 toTreasury, uint256 toBurn)",
    "event Staked(address indexed user, uint256 indexed stakeIndex, uint256 amount, uint256 lockPeriod, uint256 multiplier, uint256 unlockTime)",
    "event FeesClaimed(address indexed user, uint256 amount)"
];

const ERC20_ABI = [
    "function balanceOf(address account) external view returns (uint256)"
];

async function main() {
    const outputDir = path.join(process.cwd(), 'investigation');
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    const outputFile = path.join(outputDir, `staking-investigation-${Date.now()}.json`);

    console.log("🔍 Collecting blockchain data...\n");

    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const staking = new ethers.Contract(STAKING_PROXY, STAKING_ABI, provider);
    const weth = new ethers.Contract(WETH_ADDRESS, ERC20_ABI, provider);

    const currentBlock = await provider.getBlockNumber();

    const data = {
        timestamp: new Date().toISOString(),
        currentBlock,
        addresses: {
            stakingContract: STAKING_PROXY,
            weth: WETH_ADDRESS,
            burnAddress: BURN_ADDRESS,
            treasury: TREASURY_ADDRESS,
            basescanStaking: `https://basescan.org/address/${STAKING_PROXY}`,
            basescanBurn: `https://basescan.org/address/${BURN_ADDRESS}`,
            basescanTreasury: `https://basescan.org/address/${TREASURY_ADDRESS}`
        },
        currentSettings: {},
        balances: {},
        distributions: [],
        stakes: [],
        claims: []
    };

    // Get current settings
    const stakerPercent = await staking.stakerFeePercent();
    const treasuryPercent = await staking.treasuryFeePercent();
    const burnPercent = await staking.burnFeePercent();

    data.currentSettings = {
        stakerPercent: stakerPercent.toString(),
        treasuryPercent: treasuryPercent.toString(),
        burnPercent: burnPercent.toString(),
        stakerPercentFormatted: `${(Number(stakerPercent) / 100).toFixed(2)}%`,
        treasuryPercentFormatted: `${(Number(treasuryPercent) / 100).toFixed(2)}%`,
        burnPercentFormatted: `${(Number(burnPercent) / 100).toFixed(2)}%`
    };

    // Get balances
    const contractBalance = await weth.balanceOf(STAKING_PROXY);
    const treasuryBalance = await weth.balanceOf(TREASURY_ADDRESS);
    const burnBalance = await weth.balanceOf(BURN_ADDRESS);

    data.balances = {
        stakingContract: contractBalance.toString(),
        stakingContractFormatted: ethers.formatEther(contractBalance),
        treasury: treasuryBalance.toString(),
        treasuryFormatted: ethers.formatEther(treasuryBalance),
        burnAddress: burnBalance.toString(),
        burnAddressFormatted: ethers.formatEther(burnBalance)
    };

    // Get distribution events (try smaller chunks for free RPC)
    console.log("📜 Fetching distribution events...");
    const fromBlock = Math.max(22000000, currentBlock - 5000); // Last 5000 blocks or from deployment

    try {
        const filter = staking.filters.FeesDistributedWETH();
        const events = await staking.queryFilter(filter, fromBlock, currentBlock);

        console.log(`   Found ${events.length} distribution events\n`);

        for (const event of events) {
            const block = await provider.getBlock(event.blockNumber);
            data.distributions.push({
                blockNumber: event.blockNumber,
                transactionHash: event.transactionHash,
                timestamp: new Date(block.timestamp * 1000).toISOString(),
                totalFees: event.args.totalFees.toString(),
                totalFeesFormatted: ethers.formatEther(event.args.totalFees),
                toStakers: event.args.toStakers.toString(),
                toStakersFormatted: ethers.formatEther(event.args.toStakers),
                toTreasury: event.args.toTreasury.toString(),
                toTreasuryFormatted: ethers.formatEther(event.args.toTreasury),
                toBurn: event.args.toBurn.toString(),
                toBurnFormatted: ethers.formatEther(event.args.toBurn),
                basescanTx: `https://basescan.org/tx/${event.transactionHash}`
            });
        }
    } catch (error) {
        console.log(`   Error fetching distributions: ${error.message}\n`);
    }

    // Get stake events (recent)
    console.log("📜 Fetching stake events...");
    try {
        const stakeFilter = staking.filters.Staked();
        const stakeEvents = await staking.queryFilter(stakeFilter, fromBlock, currentBlock);
        console.log(`   Found ${stakeEvents.length} stake events\n`);

        for (const event of stakeEvents) {
            const block = await provider.getBlock(event.blockNumber);
            data.stakes.push({
                blockNumber: event.blockNumber,
                transactionHash: event.transactionHash,
                timestamp: new Date(block.timestamp * 1000).toISOString(),
                user: event.args.user,
                stakeIndex: event.args.stakeIndex.toString(),
                amount: event.args.amount.toString(),
                amountFormatted: ethers.formatEther(event.args.amount),
                lockPeriod: event.args.lockPeriod.toString(),
                multiplier: event.args.multiplier.toString(),
                unlockTime: event.args.unlockTime.toString(),
                basescanTx: `https://basescan.org/tx/${event.transactionHash}`,
                basescanUser: `https://basescan.org/address/${event.args.user}`
            });
        }
    } catch (error) {
        console.log(`   Error fetching stakes: ${error.message}\n`);
    }

    // Get claim events (recent)
    console.log("📜 Fetching claim events...");
    try {
        const claimFilter = staking.filters.FeesClaimed();
        const claimEvents = await staking.queryFilter(claimFilter, fromBlock, currentBlock);
        console.log(`   Found ${claimEvents.length} claim events\n`);

        for (const event of claimEvents) {
            const block = await provider.getBlock(event.blockNumber);
            data.claims.push({
                blockNumber: event.blockNumber,
                transactionHash: event.transactionHash,
                timestamp: new Date(block.timestamp * 1000).toISOString(),
                user: event.args.user,
                amount: event.args.amount.toString(),
                amountFormatted: ethers.formatEther(event.args.amount),
                basescanTx: `https://basescan.org/tx/${event.transactionHash}`,
                basescanUser: `https://basescan.org/address/${event.args.user}`
            });
        }
    } catch (error) {
        console.log(`   Error fetching claims: ${error.message}\n`);
    }

    // Calculate totals
    const totalDistributed = data.distributions.reduce((sum, d) => sum + BigInt(d.totalFees), 0n);
    const totalToStakers = data.distributions.reduce((sum, d) => sum + BigInt(d.toStakers), 0n);
    const totalToTreasury = data.distributions.reduce((sum, d) => sum + BigInt(d.toTreasury), 0n);
    const totalBurned = data.distributions.reduce((sum, d) => sum + BigInt(d.toBurn), 0n);
    const totalClaimed = data.claims.reduce((sum, c) => sum + BigInt(c.amount), 0n);

    data.summary = {
        totalDistributions: data.distributions.length,
        totalDistributed: totalDistributed.toString(),
        totalDistributedFormatted: ethers.formatEther(totalDistributed),
        totalToStakers: totalToStakers.toString(),
        totalToStakersFormatted: ethers.formatEther(totalToStakers),
        totalToTreasury: totalToTreasury.toString(),
        totalToTreasuryFormatted: ethers.formatEther(totalToTreasury),
        totalBurned: totalBurned.toString(),
        totalBurnedFormatted: ethers.formatEther(totalBurned),
        totalStakes: data.stakes.length,
        totalClaims: data.claims.length,
        totalClaimed: totalClaimed.toString(),
        totalClaimedFormatted: ethers.formatEther(totalClaimed)
    };

    // Write to file
    fs.writeFileSync(outputFile, JSON.stringify(data, null, 2));
    console.log(`✅ Data exported to: ${outputFile}\n`);

    console.log("📊 SUMMARY:");
    console.log(`   Total Distributions: ${data.summary.totalDistributions}`);
    console.log(`   Total Distributed: ${data.summary.totalDistributedFormatted} WETH`);
    console.log(`   To Stakers: ${data.summary.totalToStakersFormatted} WETH`);
    console.log(`   To Treasury: ${data.summary.totalToTreasuryFormatted} WETH`);
    console.log(`   BURNED: ${data.summary.totalBurnedFormatted} WETH`);
    console.log(`   Total Claimed: ${data.summary.totalClaimedFormatted} WETH\n`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Error:", error.message);
        console.error(error.stack);
        process.exit(1);
    });
