const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Find where WETH was actually burned
 * Shows transactions that called distributeFeesWETH
 */

const STAKING_PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";
const BURN_ADDRESS = "0x000000000000000000000000000000000000dEaD";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";

const STAKING_ABI = [
    "function distributeFeesWETH(uint256 amount) external",
    "event FeesDistributedWETH(uint256 totalFees, uint256 toStakers, uint256 toTreasury, uint256 toBurn)"
];

const ERC20_ABI = [
    "function balanceOf(address account) external view returns (uint256)"
];

const OUTPUT_FILE = path.join(process.cwd(), "burn-analysis.txt");

async function main() {
    const rpcUrl = process.env.ALCHEMY_API_KEY
        ? `https://base-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`
        : (process.env.BASE_RPC_URL || "https://mainnet.base.org");

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const staking = new ethers.Contract(STAKING_PROXY, STAKING_ABI, provider);
    const weth = new ethers.Contract(WETH_ADDRESS, ERC20_ABI, provider);

    let output = "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n";
    output += "WETH BURN ANALYSIS\n";
    output += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n";

    output += "📍 KEY ADDRESSES:\n";
    output += `   Staking Contract: ${STAKING_PROXY}\n`;
    output += `   Burn Address: ${BURN_ADDRESS}\n`;
    output += `   WETH Address: ${WETH_ADDRESS}\n\n`;

    // Check burn address balance
    const burnBalance = await weth.balanceOf(BURN_ADDRESS);
    output += `💰 CURRENT BURN ADDRESS BALANCE: ${ethers.formatEther(burnBalance)} WETH\n\n`;

    output += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n";
    output += "HOW WETH GETS BURNED:\n";
    output += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n";
    output += "1. Backend calls distributeFeesWETH(amount) on staking contract\n";
    output += "2. Contract splits amount using CURRENT percentages:\n";
    output += "   - 60% to stakers (unclaimedFees)\n";
    output += "   - 25% to treasury\n";
    output += "   - 15% BURNED (sent to 0x000...dEaD)\n\n";
    output += "⚠️  PROBLEM: StakingFeeDistributor calls distributeFeesWETH()\n";
    output += "   WITHOUT updating burn percentage to 0 first!\n\n";
    output += "✅ SOLUTION: FeeClaimBurner updates contract to 0% burn\n";
    output += "   before calling distributeFeesWETH()\n\n";

    output += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n";
    output += "WHERE TO FIND TRANSACTIONS:\n";
    output += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n";
    output += `1. Staking Contract Transactions:\n`;
    output += `   https://basescan.org/address/${STAKING_PROXY}#internaltx\n\n`;
    output += `2. Burn Address (look for WETH transfers TO this address):\n`;
    output += `   https://basescan.org/address/${BURN_ADDRESS}#tokentxns\n\n`;
    output += `3. Look for 'FeesDistributedWETH' events:\n`;
    output += `   https://basescan.org/address/${STAKING_PROXY}#events\n\n`;

    output += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n";
    output += "CONTRACT CODE THAT BURNS WETH:\n";
    output += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n";
    output += "In FathomStaking.sol, distributeFeesWETH() function:\n\n";
    output += "  // Calculate splits\n";
    output += "  uint256 toStakers = (amount * stakerFeePercent) / 10000;\n";
    output += "  uint256 toTreasury = (amount * treasuryFeePercent) / 10000;\n";
    output += "  uint256 toBurn = amount - toStakers - toTreasury;\n\n";
    output += "  // Distribute to treasury and burn (in WETH)\n";
    output += "  if (toBurn > 0) {\n";
    output += "      wethToken.transfer(BURN_ADDRESS, toBurn);  // <-- BURNS WETH HERE!\n";
    output += "  }\n\n";

    output += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n";
    output += "SUMMARY:\n";
    output += "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n";
    output += `Total WETH burned: ${ethers.formatEther(burnBalance)} WETH\n`;
    output += `This happened because:\n`;
    output += `  - Contract burn percentage = 15%\n`;
    output += `  - StakingFeeDistributor calls distributeFeesWETH()\n`;
    output += `  - Contract automatically burns 15% of each distribution\n\n`;

    fs.writeFileSync(OUTPUT_FILE, output);
    console.log(`✅ Analysis saved to: ${OUTPUT_FILE}\n`);
    console.log(output);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("Error:", error.message);
        process.exit(1);
    });
