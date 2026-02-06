const { ethers } = require("hardhat");
async function main() {
    const contract = await ethers.getContractAt("FathomStakingSunset", "0x933D048322066a8d3Bfce85cc23E03Bef3734f72");
    const staker = "0x1934c902cD90AeF3a378163a97ac87e38673D498";
    const count = await contract.getStakeCount(staker);
    console.log(`Staker ${staker} has ${count} total stakes.`);
    for (let i = 0; i < Number(count); i++) {
        const stake = await contract.getStake(staker, i);
        console.log(`Stake ${i}: amount ${ethers.formatEther(stake[0])} (is ${stake[0] > 0n ? "ACTIVE" : "RETURNED"})`);
    }
}
main().catch(console.error);
