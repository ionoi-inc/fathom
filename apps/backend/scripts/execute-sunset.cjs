const { ethers } = require("hardhat");

const PROXY = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";

const ABI = [
    "function sunset() external",
    "function adminUnstake(address user, uint256 stakeIndex) external",
    "function getStakeCount(address user) view returns (uint256)",
    "function getStake(address user, uint256 stakeIndex) view returns (uint256,uint256,uint256,uint256,uint256,uint256)",
    "event EmergencyUnstake(address indexed user, uint256 indexed stakeIndex, uint256 amount)"
];

async function main() {
    const [signer] = await ethers.getSigners();
    const contract = new ethers.Contract(PROXY, ABI, signer);

    // VERIFIED STAKERS (from blockchain query)
    const stakers = [
        "0x1934c902cD90AeF3a378163a97ac87e38673D498", // 1.76B FTHM
        "0x0aF44F107dcb69F228C14c28e124140ad77407b5", // 3.2M FTHM + 0.0000096 WETH
        "0x79022d8a4D34f7542F84358A6EF8479951cF395e", // 1.01B FTHM
        "0x994CACFba4451D2728CD1C10A0B54C9dD7b1fD39", // 100K FTHM + 0.00000031 WETH
        "0x541422ACF8dcd32dD00d3b3C879C28f942f2E76D", // 37.6K FTHM + 0.00000012 WETH
        "0xDa141666DfC0a4Db299784e87f5426C90dBfd8e1", // 187M FTHM
        "0x8DFBdEEC8c5d4970BB5F481C6ec7f73fa1C65be5", // Additional
        "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89"  // Additional
    ];

    if (stakers.length === 0) {
        console.log("⚠️  No stakers specified!");
        console.log("Add staker addresses to the 'stakers' array in this script.");
        return;
    }

    console.log("🌅 Executing Sunset Process...\n");

    // Step 1: Sunset contract
    console.log("1. Sunsetting contract (prevents new stakes)...");
    let tx = await contract.sunset();
    await tx.wait();
    console.log("✅ Contract sunset\n");

    // Step 2: Return stakes to all users
    console.log(`2. Returning stakes to ${stakers.length} users...\n`);

    for (let i = 0; i < stakers.length; i++) {
        const staker = stakers[i];

        try {
            const stakeCount = await contract.getStakeCount(staker);

            if (stakeCount > 0n) {
                console.log(`   [${i + 1}/${stakers.length}] ${staker}`);
                console.log(`      ${stakeCount} stake(s) to return`);

                let totalReturned = 0n;

                // Unstake each stake individually
                for (let j = 0; j < Number(stakeCount); j++) {
                    const stake = await contract.getStake(staker, j);

                    if (stake[0] > 0n) { // stake.amount
                        console.log(`      Unstaking ${ethers.formatEther(stake[0])} FTHM (stake ${j})...`);

                        tx = await contract.adminUnstake(staker, j);
                        await tx.wait();

                        totalReturned += stake[0];
                    }
                }

                console.log(`      ✅ Returned ${ethers.formatEther(totalReturned)} FTHM total\n`);
            } else {
                console.log(`   [${i + 1}/${stakers.length}] ${staker} - No active stakes\n`);
            }
        } catch (error) {
            console.error(`   ❌ Error unstaking ${staker}:`, error.message);
        }
    }

    console.log("\n🎉 Sunset complete!");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
