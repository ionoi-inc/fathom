const { ethers, upgrades, run } = require("hardhat");
const { parseEther, formatEther, parseUnits } = require("ethers");
const fs = require("fs");
const path = require("path");

/**
 * Mainnet Faucet Deployment Script
 * Deploys FathomFaucet contract to Base Mainnet
 *
 * Requirements:
 * - FATHOM_EVM_PRIVATE_KEY in .env or .env.local
 * - Sufficient ETH balance for gas
 * - FATHOM token already deployed on Base
 */

async function fetchEthPrice() {
    try {
        const https = require('https');
        return new Promise((resolve, reject) => {
            https.get('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd', (res) => {
                let data = '';
                res.on('data', (chunk) => { data += chunk; });
                res.on('end', () => {
                    try {
                        const json = JSON.parse(data);
                        resolve(json?.ethereum?.usd || null);
                    } catch (e) {
                        reject(e);
                    }
                });
            }).on('error', reject);
        });
    } catch (error) {
        console.error("   ⚠️  Could not fetch ETH price:", error.message);
        return null;
    }
}

async function main() {
    const signers = await ethers.getSigners();
    if (!signers || signers.length === 0) {
        console.error("❌ ERROR: No signers found!");
        console.error("");
        console.error("Possible issues:");
        console.error("1. FATHOM_EVM_PRIVATE_KEY not set in .env or .env.local");
        console.error("2. Hardhat can't connect to Base network");
        console.error("3. Network configuration incorrect");
        console.error("");
        console.error("Check:");
        console.error("  - Is FATHOM_EVM_PRIVATE_KEY in your .env file?");
        console.error("  - Is BASE_RPC_URL set (optional, defaults to mainnet.base.org)?");
        console.error("  - Is network 'base' configured in hardhat.config.cjs?");
        process.exit(1);
    }

    const [deployer] = signers;
    if (!deployer) {
        console.error("❌ ERROR: Deployer signer is undefined!");
        process.exit(1);
    }

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🚀 FAUCET MAINNET DEPLOYMENT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log("Deployer:", deployer.address);
    console.log("Network: Base Mainnet (Chain ID: 8453)");
    console.log("");

    // Check balance
    try {
        const balance = await deployer.provider.getBalance(deployer.address);
        console.log("💰 Account Balance:", formatEther(balance), "ETH");

        if (balance === 0n) {
            console.error("❌ ERROR: Account balance is 0 ETH!");
            console.error("   You need ETH for gas fees. Deployment cannot proceed.");
            process.exit(1);
        }

        // Estimate gas costs (rough estimate: ~0.01 ETH should be enough)
        const minBalance = parseEther("0.01");
        if (balance < minBalance) {
            console.warn("⚠️  WARNING: Low balance! Recommended: >0.01 ETH");
            console.warn("   Deployment may fail if gas costs are high.");
        }
    } catch (error) {
        console.error("❌ Error fetching balance:", error.message);
        process.exit(1);
    }

    // Configuration
    const FATHOM_TOKEN_ADDRESS = "0x945320509683cfc75190684a8d258e8711353b07"; // FATHOM on Base
    const CLAIM_AMOUNT = parseEther("100000"); // 100K FATHOM
    const ETH_USD_VALUE = 0.02; // $0.02 USD

    console.log("📋 Configuration:");
    console.log("  FATHOM Token:", FATHOM_TOKEN_ADDRESS);
    console.log("  Claim Amount: 100,000 FATHOM");
    console.log("  ETH Value: $0.02 USD per claim");
    console.log("");

    // Verify token exists
    console.log("🔍 Verifying FATHOM token...");
    try {
        const Token = await ethers.getContractFactory("MockToken");
        const token = Token.attach(FATHOM_TOKEN_ADDRESS);
        const tokenName = await token.name();
        const tokenSymbol = await token.symbol();
        console.log("   ✅ Token:", tokenName, `(${tokenSymbol})`);
    } catch (error) {
        console.error("   ❌ ERROR: Could not verify token contract!");
        console.error("   Make sure FATHOM token is deployed at:", FATHOM_TOKEN_ADDRESS);
        process.exit(1);
    }
    console.log("");

    // Fetch ETH price and calculate ETH claim amount
    console.log("💱 Fetching ETH price...");
    const ethPrice = await fetchEthPrice();
    let ethClaimAmount;

    if (ethPrice) {
        // Calculate ETH amount and fix to 18 decimals to avoid parseEther precision issues
        const ethAmountInEth = ETH_USD_VALUE / ethPrice;
        // Round to 18 decimal places and convert to string
        const ethAmountString = ethAmountInEth.toFixed(18);
        // Use parseUnits with 18 decimals instead of parseEther to handle very small amounts
        ethClaimAmount = parseUnits(ethAmountString, 18);
        console.log(`   ✅ ETH Price: $${ethPrice.toFixed(2)} USD`);
        console.log(`   ✅ ETH Claim Amount: ${formatEther(ethClaimAmount)} ETH (~$${ETH_USD_VALUE.toFixed(2)})`);
    } else {
        // Fallback: use a reasonable estimate (assuming ETH ~$3000)
        ethClaimAmount = parseUnits("0.00000667", 18); // ~$0.02 at $3000/ETH
        console.warn("   ⚠️  Using fallback ETH amount:", formatEther(ethClaimAmount), "ETH");
        console.warn("   ⚠️  You should update this after deployment using setEthClaimAmount()");
    }
    console.log("");

    // Check for existing proxy or conflicting contracts
    const openZeppelinPath = path.join(__dirname, "../.openzeppelin/base.json");
    if (fs.existsSync(openZeppelinPath)) {
        try {
            const ozManifest = JSON.parse(fs.readFileSync(openZeppelinPath, "utf8"));
            if (ozManifest.proxies && ozManifest.proxies.length > 0) {
                const existingProxy = ozManifest.proxies.find(p =>
                    p.implementation && p.implementation.contract === "FathomFaucet"
                );
                if (existingProxy) {
                    console.log(`⚠️  WARNING: Found existing FathomFaucet proxy in cache: ${existingProxy.address}`);
                    console.log(`   This script will deploy a NEW proxy.`);
                    console.log(`   If you want to upgrade existing, use upgrade script instead.`);
                    console.log("");
                    console.log("   To clear cache and deploy fresh:");
                    console.log(`   - Delete or backup: .openzeppelin/base.json`);
                    console.log("");
                    console.log("   Press Ctrl+C to cancel, or wait 5 seconds to continue...");
                    await new Promise(resolve => setTimeout(resolve, 5000));
                }
            }
        } catch (e) {
            // Continue if JSON parse fails
        }
    }

    // Deploy Faucet
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("1️⃣  DEPLOYING FAUCET (UPGRADEABLE UUPS)");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    const Faucet = await ethers.getContractFactory("FathomFaucet");

    console.log("   📦 Deploying proxy and implementation...");
    console.log("   ⏳ This may take a minute...");

    const faucet = await upgrades.deployProxy(
        Faucet,
        [FATHOM_TOKEN_ADDRESS, CLAIM_AMOUNT, deployer.address],
        {
            initializer: "initialize",
            kind: "uups",
            timeout: 120000 // 2 minutes timeout
        }
    );

    await faucet.waitForDeployment();
    const faucetAddress = await faucet.getAddress();

    console.log("   ✅ Faucet (Proxy):", faucetAddress);
    console.log("   ⏳ Waiting for transaction to be confirmed on-chain...");

    // Wait for the deployment transaction to be mined and confirmed
    // On mainnet, this can take a few seconds
    let code = await ethers.provider.getCode(faucetAddress);
    let attempts = 0;
    const maxAttempts = 30; // Wait up to 30 seconds

    while (code === "0x" && attempts < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        code = await ethers.provider.getCode(faucetAddress);
        attempts++;
        if (attempts % 5 === 0) {
            console.log(`   ⏳ Still waiting... (${attempts}s)`);
        }
    }

    if (code === "0x") {
        throw new Error(`Contract was not deployed after ${maxAttempts} seconds. Check transaction on Basescan.`);
    }

    console.log("   ✅ Contract code confirmed on-chain");

    // Get implementation address - use same pattern as local test
    // On mainnet, we may need to wait a bit or check the manifest
    let implementationAddress;

    try {
        // Try ERC1967 method first (same as local test)
        implementationAddress = await upgrades.erc1967.getImplementationAddress(faucetAddress);
        console.log("   ✅ Implementation:", implementationAddress);
    } catch (error) {
        // If ERC1967 fails, check OpenZeppelin manifest (more reliable on mainnet)
        console.warn("   ⚠️  ERC1967 lookup failed, checking OpenZeppelin manifest...");
        const openZeppelinPath = path.join(__dirname, "../.openzeppelin/base.json");

        if (fs.existsSync(openZeppelinPath)) {
            try {
                const ozManifest = JSON.parse(fs.readFileSync(openZeppelinPath, "utf8"));
                // Find the most recent proxy for FathomFaucet
                const proxy = ozManifest.proxies?.find(p =>
                    p.address?.toLowerCase() === faucetAddress.toLowerCase()
                ) || ozManifest.proxies?.find(p =>
                    p.implementation?.contract === "FathomFaucet"
                );

                if (proxy?.implementation?.address) {
                    implementationAddress = proxy.implementation.address;
                    console.log("   ✅ Implementation (from manifest):", implementationAddress);
                } else {
                    console.error("   ❌ Implementation not found in manifest");
                    console.error("   📋 Available proxies:");
                    if (ozManifest.proxies && ozManifest.proxies.length > 0) {
                        ozManifest.proxies.forEach((p, i) => {
                            console.error(`      ${i + 1}. ${p.address} (${p.implementation?.contract || "unknown"})`);
                        });
                    }
                    throw new Error(`Could not find implementation address. Proxy deployed at ${faucetAddress} but implementation lookup failed.`);
                }
            } catch (e) {
                throw new Error(`Failed to get implementation address: ${error.message}. Check .openzeppelin/base.json manually.`);
            }
        } else {
            throw new Error(`Failed to get implementation address: ${error.message}. No OpenZeppelin manifest found.`);
        }
    }

    console.log("   ✅ Owner:", deployer.address);
    console.log("");

    // Set ETH claim amount
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("2️⃣  CONFIGURING FAUCET");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    console.log("   ⚙️  Setting ETH claim amount...");
    const setEthTx = await faucet.connect(deployer).setEthClaimAmount(ethClaimAmount);
    await setEthTx.wait();
    console.log(`   ✅ ETH Claim Amount: ${formatEther(ethClaimAmount)} ETH`);
    console.log("");

    // Verify contracts on Basescan (using Etherscan API v2)
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("3️⃣  VERIFYING CONTRACTS (Etherscan API v2)");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    console.log("   ⏳ Waiting 30 seconds for contract to be indexed...");
    await new Promise(resolve => setTimeout(resolve, 30000));

    console.log("   🔍 Verifying implementation contract...");
    try {
        await run("verify:verify", {
            address: implementationAddress,
            constructorArguments: [], // Upgradeable contracts have empty constructor
        });
        console.log("   ✅ Implementation verified on Basescan!");
    } catch (error) {
        if (error.message.includes("Already Verified")) {
            console.log("   ✅ Implementation already verified");
        } else {
            console.warn("   ⚠️  Could not verify implementation:", error.message);
            console.warn("   Make sure BASESCAN_API_KEY is set in your .env file");
            console.warn("   You can verify manually at: https://basescan.org/address/" + implementationAddress);
        }
    }
    console.log("");

    // Save deployment info
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("4️⃣  SAVING DEPLOYMENT INFO");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");

    const deploymentInfo = {
        network: "base",
        chainId: 8453,
        timestamp: new Date().toISOString(),
        contracts: {
            fathomFaucet: faucetAddress,
            implementation: implementationAddress,
            fathomToken: FATHOM_TOKEN_ADDRESS
        },
        config: {
            claimAmount: CLAIM_AMOUNT.toString(),
            ethClaimAmount: ethClaimAmount.toString(),
            ethUsdValue: ETH_USD_VALUE,
            ethPrice: ethPrice || null,
            owner: deployer.address
        },
        explorer: {
            proxy: `https://basescan.org/address/${faucetAddress}`,
            implementation: `https://basescan.org/address/${implementationAddress}`,
            token: `https://basescan.org/address/${FATHOM_TOKEN_ADDRESS}`
        }
    };

    const deploymentDir = path.join(__dirname, "../deployments");
    if (!fs.existsSync(deploymentDir)) {
        fs.mkdirSync(deploymentDir, { recursive: true });
    }

    const deploymentPath = path.join(deploymentDir, "base-faucet.json");
    fs.writeFileSync(deploymentPath, JSON.stringify(deploymentInfo, null, 2));
    console.log(`   ✅ Deployment info saved to: ${path.basename(deploymentPath)}`);

    // Update master contracts tracking file
    const allContractsPath = path.join(deploymentDir, "all-contracts.json");
    let allContracts = {};
    if (fs.existsSync(allContractsPath)) {
        allContracts = JSON.parse(fs.readFileSync(allContractsPath, "utf8"));
    } else {
        allContracts = {
            network: "base",
            chainId: 8453,
            lastUpdated: new Date().toISOString(),
            base: {}
        };
    }

    if (!allContracts.base) allContracts.base = {};
    allContracts.base.faucet = {
        proxy: faucetAddress,
        implementation: implementationAddress,
        deployed: deploymentInfo.timestamp,
        explorer: deploymentInfo.explorer,
        config: deploymentInfo.config,
        notes: {
            frontendEnv: "NEXT_PUBLIC_FAUCET_CONTRACT_ADDRESS",
            useProxy: "Always use PROXY address for interactions"
        }
    };
    allContracts.lastUpdated = new Date().toISOString();

    fs.writeFileSync(allContractsPath, JSON.stringify(allContracts, null, 2));
    console.log(`   ✅ Master contracts file updated: all-contracts.json`);
    console.log("");

    // Summary
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ DEPLOYMENT COMPLETE!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log("📋 CONTRACT ADDRESSES:");
    console.log(`   Faucet (Proxy):     ${faucetAddress}`);
    console.log(`   Implementation:    ${implementationAddress}`);
    console.log("");
    console.log("🔗 EXPLORER LINKS:");
    console.log(`   Proxy:              https://basescan.org/address/${faucetAddress}`);
    console.log(`   Implementation:     https://basescan.org/address/${implementationAddress}`);
    console.log("");
    console.log("💡 NEXT STEPS:");
    console.log("");
    console.log("   1. Fund the faucet (EASY - just send from your wallet!):");
    console.log(`      ✅ Send FATHOM tokens directly to: ${faucetAddress}`);
    console.log(`      ✅ Send ETH directly to: ${faucetAddress}`);
    console.log(`      - Recommended: 10M+ FATHOM, 1+ ETH`);
    console.log(`      - The contract accepts direct transfers - no special function needed!`);
    console.log("");
    console.log("   OR use the funding script (optional convenience):");
    console.log(`      npm run faucet:fund -- --address=${faucetAddress} --tokens=10000000 --eth=1`);
    console.log("");
    console.log("   2. Update frontend .env.local:");
    console.log(`      NEXT_PUBLIC_FAUCET_CONTRACT_ADDRESS=${faucetAddress}`);
    console.log("");
    console.log("   3. Test the faucet:");
    console.log("      - Visit your miniapp");
    console.log("      - Navigate to Faucet tab");
    console.log("      - Connect wallet and claim");
    console.log("");
    console.log("   4. Monitor the faucet:");
    console.log(`      - Check balance: https://basescan.org/address/${faucetAddress}`);
    console.log("      - Set up alerts for low balance");
    console.log("");
    console.log("   5. Update ETH amount if price changes significantly:");
    console.log("      - Call setEthClaimAmount() with new amount");
    console.log("      - Calculate: 0.02 / current_eth_price_in_usd");
    console.log("");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ DEPLOYMENT FAILED:", error);
        if (error.stack) {
            console.error("\nStack trace:", error.stack);
        }
        process.exit(1);
    });

