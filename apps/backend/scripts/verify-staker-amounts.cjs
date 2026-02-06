const { ethers } = require("hardhat");

const STAKING_CONTRACT = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";

const STAKERS = [
    "0x1934c902cD90AeF3a378163a97ac87e38673D498",
    "0x87709024Cc323f519a89284181BD1800B851d68B",
    "0x0aF44F107dcb69F228C14c28e124140ad77407b5",
    "0x79022d8a4D34f7542F84358A6EF8479951cF395e",
    "0x994CACFba4451D2728CD1C10A0B54C9dD7b1fD39",
    "0x541422ACF8dcd32dD00d3b3C879C28f942f2E76D",
    "0xDa141666DfC0a4Db299784e87f5426C90dBfd8e1"
];

async function main() {
    console.log("🔍 Checking Stakes Before Return\n");

    const contract = await ethers.getContractAt("FathomStaking", STAKING_CONTRACT);

    const report = [];
    let totalFTHM = 0n;
    let totalWETH = 0n;

    for (const staker of STAKERS) {
        const stakeCount = await contract.getStakeCount(staker);
        const pendingFees = await contract.totalPendingFees(staker);

        let userTotalFTHM = 0n;
        const stakes = [];

        for (let i = 0; i < Number(stakeCount); i++) {
            const stake = await contract.getStake(staker, i);

            if (stake.amount > 0n) {
                userTotalFTHM += stake.amount;
                stakes.push({
                    index: i,
                    amount: stake.amount,
                    amountFormatted: ethers.formatEther(stake.amount),
                    unlockTime: new Date(Number(stake.unlockTime) * 1000).toISOString(),
                    pendingRewards: ethers.formatEther(stake.pendingRewards)
                });
            }
        }

        if (userTotalFTHM > 0n) {
            totalFTHM += userTotalFTHM;
            totalWETH += pendingFees;

            report.push({
                address: staker,
                activeStakes: stakes.length,
                totalFTHM: ethers.formatEther(userTotalFTHM),
                totalWETH: ethers.formatEther(pendingFees),
                stakes
            });

            console.log(`\n${staker}:`);
            console.log(`  Active Stakes: ${stakes.length}`);
            console.log(`  Total FTHM: ${ethers.formatEther(userTotalFTHM)}`);
            console.log(`  Pending WETH: ${ethers.formatEther(pendingFees)}`);

            stakes.forEach((s, idx) => {
                console.log(`    Stake ${idx}: ${s.amountFormatted} FTHM (unlocks ${s.unlockTime})`);
            });
        } else {
            console.log(`\n${staker}: No active stakes`);
        }
    }

    console.log(`\n\n📊 TOTAL TO RETURN:`);
    console.log(`  FTHM: ${ethers.formatEther(totalFTHM)}`);
    console.log(`  WETH: ${ethers.formatEther(totalWETH)}`);

    // Save report
    const fs = require("fs");
    fs.writeFileSync(
        "./staker-verification-report.json",
        JSON.stringify({ totalFTHM: ethers.formatEther(totalFTHM), totalWETH: ethers.formatEther(totalWETH), stakers: report }, null, 2)
    );

    console.log(`\n💾 Report saved to staker-verification-report.json`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
