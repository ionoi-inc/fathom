const { ethers, upgrades, run } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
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
    console.log("💰 FATHOM STAKING DEPLOYMENT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("Deploying with account:", deployer.address);

    try {
        const balance = await deployer.provider.getBalance(deployer.address);
        console.log("Account balance:", ethers.formatEther(balance), "ETH");

        if (balance === 0n) {
            console.warn("⚠️  WARNING: Account balance is 0 ETH!");
            console.warn("   You need ETH for gas fees. Deployment may fail.");
        }
    } catch (error) {
        console.error("❌ Error fetching balance:", error.message);
        console.error("   Continuing anyway...");
    }

    // Configuration
    const FATHOM_TOKEN = "0x945320509683cfc75190684a8d258e8711353b07"; // FATHOM on Base
    const TREASURY = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126"; // FATHM Agent EVM Address

    console.log("\n📋 Configuration:");
    console.log("  FATHOM Token:", FATHOM_TOKEN);
    console.log("  Treasury:", TREASURY);
    console.log("\n  Lock Periods:");
    console.log("    7 days:  1.0x multiplier");
    console.log("    30 days: 1.5x multiplier");
    console.log("    90 days: 2.0x multiplier");
    console.log("\n  Fee Distribution:");
    console.log("    60% → Stakers");
    console.log("    25% → Treasury");
    console.log("    15% → Burn");

    // Deployment
    console.log("\n🔨 Deploying FathomStaking Proxy Contract...");
    const FathomStaking = await ethers.getContractFactory("FathomStaking");

    const staking = await upgrades.deployProxy(
        FathomStaking,
        [FATHOM_TOKEN, TREASURY],
        {
            initializer: 'initialize',
            kind: 'uups'
        }
    );

    await staking.waitForDeployment();
    const proxyAddress = await staking.getAddress();
    const implAddress = await upgrades.erc1967.getImplementationAddress(proxyAddress);

    console.log("\n✅ Deployment Successful!");
    console.log("  Proxy Address:", proxyAddress);
    console.log("  Implementation:", implAddress);

    // Post-deployment validation
    console.log("\n🔍 Validating Deployment...");
    const fathomToken = await staking.fathomToken();
    const treasury = await staking.treasury();
    const stakerFeePercent = await staking.stakerFeePercent();
    const treasuryFeePercent = await staking.treasuryFeePercent();
    const burnFeePercent = await staking.burnFeePercent();
    const totalWeightedStake = await staking.totalWeightedStake();

    console.log("  FATHOM Token:", fathomToken);
    console.log("  Treasury:", treasury);
    console.log("  Fee Split:");
    console.log("    Stakers:", (stakerFeePercent.toString() / 100) + "%");
    console.log("    Treasury:", (treasuryFeePercent.toString() / 100) + "%");
    console.log("    Burn:", (burnFeePercent.toString() / 100) + "%");
    console.log("  Total Weighted Stake:", ethers.formatEther(totalWeightedStake), "FTHM");

    // Verify configuration
    if (fathomToken.toLowerCase() !== FATHOM_TOKEN.toLowerCase()) {
        throw new Error("FATHOM token mismatch!");
    }
    if (treasury.toLowerCase() !== TREASURY.toLowerCase()) {
        throw new Error("Treasury address mismatch!");
    }
    if (stakerFeePercent !== 6000n) {
        throw new Error("Staker fee percent mismatch!");
    }
    if (treasuryFeePercent !== 2500n) {
        throw new Error("Treasury fee percent mismatch!");
    }
    if (burnFeePercent !== 1500n) {
        throw new Error("Burn fee percent mismatch!");
    }

    console.log("✅ All validations passed!");

    // Save deployment info
    const deploymentInfo = {
        network: (await ethers.provider.getNetwork()).name,
        chainId: (await ethers.provider.getNetwork()).chainId.toString(),
        proxyAddress,
        implementationAddress: implAddress,
        deployer: deployer.address,
        timestamp: new Date().toISOString(),
        config: {
            fathomToken: FATHOM_TOKEN,
            treasury: TREASURY,
            stakerFeePercent: stakerFeePercent.toString(),
            treasuryFeePercent: treasuryFeePercent.toString(),
            burnFeePercent: burnFeePercent.toString()
        }
    };

    const deploymentDir = path.join(__dirname, "../deployments");
    if (!fs.existsSync(deploymentDir)) {
        fs.mkdirSync(deploymentDir, { recursive: true });
    }

    const filename = `staking-deployment-${Date.now()}.json`;
    fs.writeFileSync(
        path.join(deploymentDir, filename),
        JSON.stringify(deploymentInfo, null, 2)
    );

    console.log("\n💾 Deployment info saved to:", filename);

    // Contract Verification
    console.log("\n⏳ Waiting 30 seconds before verification...");
    await new Promise(resolve => setTimeout(resolve, 30000));

    console.log("🔐 Verifying Implementation Contract...");
    try {
        await run("verify:verify", {
            address: implAddress,
            constructorArguments: []
        });
        console.log("✅ Implementation verified!");
    } catch (error) {
        if (error.message.includes("Already Verified")) {
            console.log("ℹ️  Contract already verified");
        } else {
            console.error("❌ Verification failed:", error.message);
        }
    }

    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🎉 DEPLOYMENT COMPLETE!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("\n📍 IMPORTANT ADDRESSES:");
    console.log(`   Proxy Address:        ${proxyAddress} ⭐ USE THIS ADDRESS`);
    console.log(`   Implementation:       ${implAddress}`);
    console.log("\n💾 All addresses saved to:", filename);
    console.log("\n📋 POST-DEPLOYMENT ACTIONS:");
    console.log("\n1. Update frontend constants:");
    console.log("   Edit: src/lib/constants.ts");
    console.log(`   Set: STAKING_CONTRACT_ADDRESS = '${proxyAddress}'`);
    console.log("\n2. Verify contract on Basescan:");
    console.log(`   ${(await ethers.provider.getNetwork()).chainId === 8453n ? "https://basescan.org" : "https://sepolia.basescan.org"}/address/${proxyAddress}`);
    console.log("\n3. Test staking flow:");
    console.log("   - Stake FATHOM with different lock periods");
    console.log("   - Distribute test fees");
    console.log("   - Claim rewards");
    console.log("   - Check voting power");
    console.log("\n4. Backend integration:");
    console.log("   - Update fee distribution to call distributeFees()");
    console.log("   - Connect agent profits to staking contract");
    console.log("   - Add governance voting mechanism");
    console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
