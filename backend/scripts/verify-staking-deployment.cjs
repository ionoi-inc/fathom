const { ethers, upgrades } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Verify and complete staking deployment
 * Use this if deployment succeeded but post-deployment steps failed
 */

async function main() {
    // The proxy address from the successful deployment
    const PROXY_ADDRESS = "0x933D048322066a8d3Bfce85cc23E03Bef3734f72";

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🔍 VERIFYING STAKING DEPLOYMENT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("Proxy Address:", PROXY_ADDRESS);

    try {
        // Get implementation address
        const implAddress = await upgrades.erc1967.getImplementationAddress(PROXY_ADDRESS);
        console.log("Implementation:", implAddress);

        // Connect to contract
        const FathomStaking = await ethers.getContractFactory("FathomStaking");
        const staking = FathomStaking.attach(PROXY_ADDRESS);

        // Validate deployment
        console.log("\n🔍 Validating Deployment...");
        const fathomToken = await staking.fathomToken();
        const treasury = await staking.treasury();
        const wethToken = await staking.wethToken();
        const stakerFeePercent = await staking.stakerFeePercent();
        const treasuryFeePercent = await staking.treasuryFeePercent();
        const burnFeePercent = await staking.burnFeePercent();
        const totalWeightedStake = await staking.totalWeightedStake();

        console.log("  FATHOM Token:", fathomToken);
        console.log("  Treasury:", treasury);
        console.log("  WETH Token:", wethToken);
        console.log("  Fee Split:");
        console.log("    Stakers:", (Number(stakerFeePercent) / 100) + "%");
        console.log("    Treasury:", (Number(treasuryFeePercent) / 100) + "%");
        console.log("    Burn:", (Number(burnFeePercent) / 100) + "%");
        console.log("  Total Weighted Stake:", ethers.formatEther(totalWeightedStake), "FTHM");

        // Verify configuration
        const FATHOM_TOKEN = "0x945320509683cfc75190684a8d258e8711353b07";
        const TREASURY = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
        const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";

        if (fathomToken.toLowerCase() !== FATHOM_TOKEN.toLowerCase()) {
            throw new Error("FATHOM token mismatch!");
        }
        if (treasury.toLowerCase() !== TREASURY.toLowerCase()) {
            throw new Error("Treasury address mismatch!");
        }
        if (wethToken.toLowerCase() !== WETH_ADDRESS.toLowerCase()) {
            throw new Error("WETH token mismatch!");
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
            proxyAddress: PROXY_ADDRESS,
            implementationAddress: implAddress,
            deployer: (await ethers.getSigners())[0].address,
            timestamp: new Date().toISOString(),
            config: {
                fathomToken: FATHOM_TOKEN,
                treasury: TREASURY,
                wethToken: WETH_ADDRESS,
                stakerFeePercent: stakerFeePercent.toString(),
                treasuryFeePercent: treasuryFeePercent.toString(),
                burnFeePercent: burnFeePercent.toString()
            }
        };

        const deploymentDir = path.join(__dirname, "../deployments");
        if (!fs.existsSync(deploymentDir)) {
            fs.mkdirSync(deploymentDir, { recursive: true });
        }

        // Save timestamped deployment file
        const filename = `staking-deployment-${Date.now()}.json`;
        fs.writeFileSync(
            path.join(deploymentDir, filename),
            JSON.stringify(deploymentInfo, null, 2)
        );

        // Save network-specific file
        const networkFile = `base-staking.json`;
        const networkPath = path.join(deploymentDir, networkFile);
        fs.writeFileSync(
            networkPath,
            JSON.stringify(deploymentInfo, null, 2)
        );

        // Save to latest-deployment.json
        const latestPath = path.join(deploymentDir, "latest-staking-deployment.json");
        fs.writeFileSync(
            latestPath,
            JSON.stringify({
                proxyAddress: PROXY_ADDRESS,
                implementationAddress: implAddress,
                network: (await ethers.provider.getNetwork()).name,
                chainId: (await ethers.provider.getNetwork()).chainId.toString(),
                deploymentFile: filename,
                timestamp: deploymentInfo.timestamp,
                config: deploymentInfo.config
            }, null, 2)
        );

        console.log("\n💾 Deployment info saved:");
        console.log("   Timestamped file:", filename);
        console.log("   Network file:", networkFile);
        console.log("   Latest reference: latest-staking-deployment.json");

        // Contract Verification
        console.log("\n⏳ Waiting 30 seconds before verification...");
        await new Promise(resolve => setTimeout(resolve, 30000));

        console.log("🔐 Verifying Implementation Contract...");
        try {
            const { run } = require("hardhat");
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
        console.log("🎉 DEPLOYMENT VERIFICATION COMPLETE!");
        console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
        console.log("\n📍 IMPORTANT ADDRESSES:");
        console.log(`   Proxy Address:        ${PROXY_ADDRESS} ⭐ USE THIS ADDRESS`);
        console.log(`   Implementation:       ${implAddress}`);
        console.log("\n📋 POST-DEPLOYMENT ACTIONS:");
        console.log("\n1. Update environment variables:");
        console.log(`   STAKING_CONTRACT_ADDRESS=${PROXY_ADDRESS}`);
        console.log(`   NEXT_PUBLIC_STAKING_CONTRACT_ADDRESS=${PROXY_ADDRESS}`);
        console.log("\n2. Verify contract on Basescan:");
        const chainId = (await ethers.provider.getNetwork()).chainId;
        console.log(`   ${chainId === 8453n ? "https://basescan.org" : "https://sepolia.basescan.org"}/address/${PROXY_ADDRESS}`);
        console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    } catch (error) {
        console.error("❌ Error:", error.message);
        process.exit(1);
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
