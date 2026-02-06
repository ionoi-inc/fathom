// Step-by-step execution guide for Hardhat console
// Run: npx hardhat console --network base

// 1. Get contract factory and upgrade proxy
const { upgrades } = require("hardhat");
const FathomStakingSunset = await ethers.getContractFactory("FathomStakingSunset");
const PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";

console.log("Upgrading proxy to FathomStakingSunset...");
const upgraded = await upgrades.upgradeProxy(PROXY, FathomStakingSunset, {
    kind: 'uups',
    unsafeAllow: ['constructor', 'state-variable-immutable', 'delegatecall']
});
await upgraded.waitForDeployment();
console.log("✅ Upgrade complete!");

// 2. Get the sunset contract instance
const sunset = await ethers.getContractAt("FathomStakingSunset", PROXY);

// 3. Sunset the contract
console.log("\nSunsetting contract...");
let tx = await sunset.sunset();
await tx.wait();
console.log("✅ Contract sunset");

// 4. Return stakes (run for each staker)
const stakers = [
    "0x1934c902cD90AeF3a378163a97ac87e38673D498",
    "0x0aF44F107dcb69F228C14c28e124140ad77407b5",
    "0x79022d8a4D34f7542F84358A6EF8479951cF395e",
    "0x994CACFba4451D2728CD1C10A0B54C9dD7b1fD39",
    "0x541422ACF8dcd32dD00d3b3C879C28f942f2E76D",
    "0xDa141666DfC0a4Db299784e87f5426C90dBfd8e1"
];

console.log("\nReturning stakes...");
for (const staker of stakers) {
    const count = await sunset.getStakeCount(staker);
    console.log(`\n${staker}: ${count} stakes`);

    for (let i = 0; i < Number(count); i++) {
        const stake = await sunset.getStake(staker, i);
        if (stake[0] > 0n) {
            console.log(`  Unstaking ${ethers.formatEther(stake[0])} FTHM (stake ${i})...`);
            tx = await sunset.adminUnstake(staker, i);
            await tx.wait();
            console.log(`  ✅ Returned`);
        }
    }
}

console.log("\n🎉 All stakes returned!");
