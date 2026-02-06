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

        // Get current nonce to ensure we're in sync
        const pendingNonce = await deployer.provider.getTransactionCount(deployer.address, "pending");
        const confirmedNonce = await deployer.provider.getTransactionCount(deployer.address, "latest");
        console.log("Pending nonce:", pendingNonce);
        console.log("Confirmed nonce:", confirmedNonce);

        if (pendingNonce > confirmedNonce) {
            const pendingCount = pendingNonce - confirmedNonce;
            console.warn(`⚠️  WARNING: ${pendingCount} pending transaction(s) detected!`);
            console.warn("   Waiting 60 seconds for pending transactions to confirm...");
            console.warn("   (This prevents 'replacement transaction underpriced' errors)");
            await new Promise(resolve => setTimeout(resolve, 60000));

            // Recheck after wait
            const newPendingNonce = await deployer.provider.getTransactionCount(deployer.address, "pending");
            const newConfirmedNonce = await deployer.provider.getTransactionCount(deployer.address, "latest");
            console.log("New pending nonce after wait:", newPendingNonce);
            console.log("New confirmed nonce after wait:", newConfirmedNonce);

            if (newPendingNonce > newConfirmedNonce) {
                console.warn(`⚠️  Still ${newPendingNonce - newConfirmedNonce} pending transaction(s).`);
                console.warn("   Will use higher gas price to replace if needed.");
            }
        }
    } catch (error) {
        console.error("❌ Error fetching balance:", error.message);
        console.error("   Continuing anyway...");
    }

    // Configuration
    const FATHOM_TOKEN = "0x945320509683cfc75190684a8d258e8711353b07"; // FATHOM on Base
    const TREASURY = "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126"; // FATHM Agent EVM Address
    const WETH_ADDRESS = "0x4200000000000000000000000000000000000006"; // WETH on Base

    console.log("\n📋 Configuration:");
    console.log("  FATHOM Token:", FATHOM_TOKEN);
    console.log("  Treasury:", TREASURY);
    console.log("  WETH Token:", WETH_ADDRESS);
    console.log("\n  Lock Periods:");
    console.log("    7 days:  1.0x multiplier");
    console.log("    30 days: 1.5x multiplier");
    console.log("    90 days: 2.0x multiplier");
    console.log("\n  Fee Distribution:");
    console.log("    60% → Stakers");
    console.log("    25% → Treasury");
    console.log("    15% → Burn");

    // Check if proxy already exists in OpenZeppelin cache
    const openZeppelinPath = path.join(__dirname, "../.openzeppelin/base.json");
    let existingStakingProxy = null;

    if (fs.existsSync(openZeppelinPath)) {
        try {
            const ozManifest = JSON.parse(fs.readFileSync(openZeppelinPath, "utf8"));
            if (ozManifest.proxies && ozManifest.proxies.length > 0) {
                // Check if there's already a FathomStaking proxy
                existingStakingProxy = ozManifest.proxies.find(p =>
                    p.implementation && p.implementation.contract === "FathomStaking"
                );
                if (existingStakingProxy) {
                    console.log(`\n⚠️  WARNING: Found existing FathomStaking proxy in cache: ${existingStakingProxy.address}`);
                    console.log(`   This script will deploy a NEW proxy.`);
                    console.log(`   If you want to upgrade existing, use upgrade script instead.`);
                    console.log("");
                    console.log("   To clear cache and deploy fresh:");
                    console.log(`   - Delete or backup: .openzeppelin/base.json`);
                    console.log("");
                    console.log("   Press Ctrl+C to cancel, or wait 5 seconds to continue...");
                    await new Promise(resolve => setTimeout(resolve, 5000));
                } else {
                    console.log(`\nℹ️  Found ${ozManifest.proxies.length} other proxy(ies) in cache (not FathomStaking)`);
                    console.log(`   This deployment will add a new FathomStaking proxy.`);
                }
            }
        } catch (e) {
            // If JSON parse fails, continue with deployment
            console.log("\n⚠️  Could not read OpenZeppelin cache, continuing with deployment...");
        }
    }

    // Deployment
    console.log("\n🔨 Deploying FathomStaking Proxy Contract...");
    const FathomStaking = await ethers.getContractFactory("FathomStaking");

    let staking;
    let proxyAddress;
    let implAddress;

    try {
        // Get current gas price for better transaction handling
        const feeData = await deployer.provider.getFeeData();
        const gasPrice = feeData.gasPrice ? (feeData.gasPrice * 110n / 100n) : undefined; // 10% buffer
        if (gasPrice) {
            console.log(`Gas price: ${ethers.formatUnits(gasPrice, "gwei")} gwei`);
        }

        // Try standard deployment first (let ethers handle nonce automatically)
        console.log("Deploying proxy and implementation...");
        staking = await upgrades.deployProxy(
            FathomStaking,
            [FATHOM_TOKEN, TREASURY, WETH_ADDRESS],
            {
                initializer: 'initialize',
                kind: 'uups',
                unsafeAllow: ['constructor', 'state-variable-immutable', 'delegatecall'],
                txOverrides: {
                    gasLimit: 5000000,
                    gasPrice: gasPrice
                }
            }
        );

        await staking.waitForDeployment();
        proxyAddress = await staking.getAddress();
        implAddress = await upgrades.erc1967.getImplementationAddress(proxyAddress);
    } catch (error) {
        // If deployment fails due to cache validation, try with workaround
        if (error.message.includes("doesn't look like an ERC 1967 proxy")) {
            console.log("\n⚠️  Cache validation issue detected, using workaround...");
            console.log("   This is safe for fresh deployments.");

            // Temporarily rename cache to bypass validation
            const cacheBackup = openZeppelinPath + `.temp.${Date.now()}`;
            if (fs.existsSync(openZeppelinPath)) {
                fs.renameSync(openZeppelinPath, cacheBackup);
                console.log("   Temporarily moved cache file for deployment...");
            }

            try {
                // Get current gas price
                const feeData = await deployer.provider.getFeeData();
                const gasPrice = feeData.gasPrice ? (feeData.gasPrice * 110n / 100n) : undefined;
                if (gasPrice) {
                    console.log(`   Gas price: ${ethers.formatUnits(gasPrice, "gwei")} gwei`);
                }

                console.log("   Deploying proxy and implementation...");
                // Let ethers handle nonce automatically (better for multiple transactions)
                staking = await upgrades.deployProxy(
                    FathomStaking,
                    [FATHOM_TOKEN, TREASURY, WETH_ADDRESS],
                    {
                        initializer: 'initialize',
                        kind: 'uups',
                        unsafeAllow: ['constructor', 'state-variable-immutable', 'delegatecall'],
                        txOverrides: {
                            gasLimit: 5000000,
                            gasPrice: gasPrice
                        }
                    }
                );

                await staking.waitForDeployment();
                proxyAddress = await staking.getAddress();
                implAddress = await upgrades.erc1967.getImplementationAddress(proxyAddress);

                // Restore cache (OpenZeppelin will update it with new deployment)
                if (fs.existsSync(cacheBackup)) {
                    // Keep backup, OpenZeppelin will create new cache
                    console.log("   Deployment successful, cache will be updated automatically.");
                }
            } catch (retryError) {
                // Restore cache on failure
                if (fs.existsSync(cacheBackup)) {
                    fs.renameSync(cacheBackup, openZeppelinPath);
                }
                throw retryError;
            }
        } else {
            throw error;
        }
    }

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

    // Save network-specific file for easy reference (matches other contracts)
    const chainId = (await ethers.provider.getNetwork()).chainId.toString();
    const networkFile = `base-staking.json`; // Base mainnet
    const networkPath = path.join(deploymentDir, networkFile);
    fs.writeFileSync(
        networkPath,
        JSON.stringify(deploymentInfo, null, 2)
    );

    // Save to latest-deployment.json for easy reference
    const latestPath = path.join(deploymentDir, "latest-staking-deployment.json");
    fs.writeFileSync(
        latestPath,
        JSON.stringify({
            proxyAddress,
            implementationAddress: implAddress,
            network: (await ethers.provider.getNetwork()).name,
            chainId: chainId,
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
