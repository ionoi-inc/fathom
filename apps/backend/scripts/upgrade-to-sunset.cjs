const { ethers, upgrades } = require("hardhat");

const PROXY_ADDRESS = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";

async function main() {
    // Use same pattern as deploy-staking.cjs
    const signers = await ethers.getSigners();
    if (!signers || signers.length === 0) {
        console.error("❌ ERROR: No signers found!");
        process.exit(1);
    }

    const [deployer] = signers;
    if (!deployer) {
        console.error("❌ ERROR: Deployer signer is undefined!");
        process.exit(1);
    }

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔄 UPGRADING TO FATHOMSTAKINGSUNSET");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("Deploying with account:", deployer.address);

    const balance = await deployer.provider.getBalance(deployer.address);
    console.log("Account balance:", ethers.formatEther(balance), "ETH\n");

    const FathomStakingSunset = await ethers.getContractFactory("FathomStakingSunset");

    console.log("Deploying new implementation...");
    const upgraded = await upgrades.upgradeProxy(PROXY_ADDRESS, FathomStakingSunset, {
        kind: 'uups',
        unsafeAllow: ['constructor', 'state-variable-immutable', 'delegatecall']
    });

    await upgraded.waitForDeployment();

    const newImplAddress = await upgrades.erc1967.getImplementationAddress(PROXY_ADDRESS);

    console.log("\n✅ Upgrade successful!");
    console.log("Proxy:", PROXY_ADDRESS);
    console.log("New Implementation:", newImplAddress);

    console.log("\n📝 Next step:");
    console.log("npx hardhat run scripts/execute-sunset.cjs --network base");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Error:", error);
        process.exit(1);
    });
