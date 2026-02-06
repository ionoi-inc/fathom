const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Export addresses and transactions to file
 *
 * Usage:
 *   npx hardhat run scripts/export-addresses-txs.cjs --network base
 */

const STAKING_PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";
const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD";
const TREASURY_ADDRESS = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";

const STAKING_ABI = [
    "event FeesDistributedWETH(uint256 totalFees, uint256 toStakers, uint256 toTreasury, uint256 toBurn)",
    "event Staked(address indexed user, uint256 indexed stakeIndex, uint256 amount, uint256 lockPeriod, uint256 multiplier, uint256 unlockTime)",
    "event Unstaked(address indexed user, uint256 indexed stakeIndex, uint256 amount)",
    "event FeesClaimed(address indexed user, uint256 amount)"
];

const OUTPUT_FILE = path.join(process.cwd(), "staking-investigation.json");

async function main() {
    console.log("Exporting addresses and transactions...\n");

    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const staking = new ethers.Contract(STAKING_PROXY, STAKING_ABI, provider);

    const currentBlock = await provider.getBlockNumber();
    const fromBlock = 22000000; // Approximate deployment

    const result = {
        contractAddress: STAKING_PROXY,
        burnAddress: BURN_ADDRESS,
        treasuryAddress: TREASURY_ADDRESS,
        wethAddress: WETH_ADDRESS,
        currentBlock,
        fromBlock,
        transactions: [],
        distributions: [],
        stakes: [],
        unstakes: [],
        claims: []
    };

    try {
        // Get distribution events
        const distFilter = staking.filters.FeesDistributedWETH();
        const distEvents = await staking.queryFilter(distFilter, fromBlock, currentBlock);

        for (const event of distEvents) {
            const block = await provider.getBlock(event.blockNumber);
            result.distributions.push({
                txHash: event.transactionHash,
                blockNumber: event.blockNumber,
                timestamp: block.timestamp,
                totalFees: event.args.totalFees.toString(),
                toStakers: event.args.toStakers.toString(),
                toTreasury: event.args.toTreasury.toString(),
                toBurn: event.args.toBurn.toString()
            });
        }

        // Get staked events
        const stakedFilter = staking.filters.Staked();
        const stakedEvents = await staking.queryFilter(stakedFilter, fromBlock, currentBlock);

        for (const event of stakedEvents) {
            const block = await provider.getBlock(event.blockNumber);
            result.stakes.push({
                txHash: event.transactionHash,
                blockNumber: event.blockNumber,
                timestamp: block.timestamp,
                user: event.args.user,
                stakeIndex: event.args.stakeIndex.toString(),
                amount: event.args.amount.toString()
            });
        }

        // Get unstaked events
        const unstakedFilter = staking.filters.Unstaked();
        const unstakedEvents = await staking.queryFilter(unstakedFilter, fromBlock, currentBlock);

        for (const event of unstakedEvents) {
            const block = await provider.getBlock(event.blockNumber);
            result.unstakes.push({
                txHash: event.transactionHash,
                blockNumber: event.blockNumber,
                timestamp: block.timestamp,
                user: event.args.user,
                stakeIndex: event.args.stakeIndex.toString(),
                amount: event.args.amount.toString()
            });
        }

        // Get claim events
        const claimedFilter = staking.filters.FeesClaimed();
        const claimedEvents = await staking.queryFilter(claimedFilter, fromBlock, currentBlock);

        for (const event of claimedEvents) {
            const block = await provider.getBlock(event.blockNumber);
            result.claims.push({
                txHash: event.transactionHash,
                blockNumber: event.blockNumber,
                timestamp: block.timestamp,
                user: event.args.user,
                amount: event.args.amount.toString()
            });
        }

    } catch (error) {
        console.error("Error fetching events:", error.message);
    }

    // Write to file
    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(result, null, 2));
    console.log(`✅ Data exported to: ${OUTPUT_FILE}`);
    console.log(`   Distributions: ${result.distributions.length}`);
    console.log(`   Stakes: ${result.stakes.length}`);
    console.log(`   Unstakes: ${result.unstakes.length}`);
    console.log(`   Claims: ${result.claims.length}\n`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("Error:", error.message);
        process.exit(1);
    });
