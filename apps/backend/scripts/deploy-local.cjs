const { ethers, upgrades } = require("hardhat");
const { parseEther } = require("ethers");

/**
 * Local Testnet Deployment Script
 * Deploys all contracts and sets up test environment
 */

async function main() {
    const [deployer, user1, user2, user3, treasury] = await ethers.getSigners();

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("🚀 LOCAL TESTNET DEPLOYMENT");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log("Deployer:", deployer.address);
    console.log("Treasury:", treasury.address);
    console.log("");

    // 1. Deploy FATHOM Token (Mock)
    console.log("1️⃣  Deploying FATHOM Token...");
    const Token = await ethers.getContractFactory("MockToken");
    const fathomToken = await Token.deploy(
        "Fathom",
        "FTHM",
        parseEther("1000000000") // 1 billion FTHM
    );
    await fathomToken.waitForDeployment();
    const tokenAddress = await fathomToken.getAddress();
    console.log("   ✅ FATHOM Token:", tokenAddress);
    console.log("");

    // 2. Deploy FATHOM NFT
    console.log("2️⃣  Deploying FATHOM NFT...");
    const NFT = await ethers.getContractFactory("contracts/FathomNFT.sol:FathomNFT");
    const fathomNFT = await upgrades.deployProxy(
        NFT,
        [
            tokenAddress,
            parseEther("1000"),  // 1000 FTHM mint price
            1000,                // Max supply
            treasury.address,
            "ipfs://QmTest/"    // Base URI
        ],
        { initializer: 'initialize', kind: 'uups' }
    );
    await fathomNFT.waitForDeployment();
    const nftAddress = await fathomNFT.getAddress();
    console.log("   ✅ FATHOM NFT:", nftAddress);
    console.log("");

    // 3. Deploy ParimutuelMarket
    console.log("3️⃣  Deploying ParimutuelMarket...");
    const Market = await ethers.getContractFactory("ParimutuelMarket");
    const market = await upgrades.deployProxy(
        Market,
        [
            tokenAddress,
            nftAddress,
            treasury.address,
            300  // 3% fee
        ],
        { initializer: 'initialize', kind: 'uups' }
    );
    await market.waitForDeployment();
    const marketAddress = await market.getAddress();
    console.log("   ✅ ParimutuelMarket:", marketAddress);
    console.log("");

    // 4. Deploy Staking Contract
    console.log("4️⃣  Deploying FathomStaking...");
    const Staking = await ethers.getContractFactory("FathomStaking");
    const staking = await upgrades.deployProxy(
        Staking,
        [
            tokenAddress,
            nftAddress,
            treasury.address
        ],
        { initializer: 'initialize', kind: 'uups' }
    );
    await staking.waitForDeployment();
    const stakingAddress = await staking.getAddress();
    console.log("   ✅ FathomStaking:", stakingAddress);
    console.log("");

    // 5. Deploy Faucet Contract
    console.log("5️⃣  Deploying FathomFaucet...");
    const Faucet = await ethers.getContractFactory("FathomFaucet");
    const claimAmount = parseEther("100000"); // 100K FATHOM
    const faucet = await Faucet.deploy(tokenAddress, claimAmount);
    await faucet.waitForDeployment();
    const faucetAddress = await faucet.getAddress();
    console.log("   ✅ FathomFaucet:", faucetAddress);

    // Fund the faucet
    const faucetFunding = parseEther("10000000"); // 10M FATHOM
    await fathomToken.transfer(faucetAddress, faucetFunding);
    const faucetBalance = await fathomToken.balanceOf(faucetAddress);
    console.log(`   ✅ Funded: ${ethers.formatEther(faucetBalance)} FATHOM`);
    console.log("");

    // 6. Distribute tokens to test users
    console.log("5️⃣  Distributing FATHOM to test users...");
    const testUsers = [user1, user2, user3];
    for (const user of testUsers) {
        await fathomToken.transfer(user.address, parseEther("100000")); // 100k FTHM each
        console.log(`   ✅ ${user.address}: 100,000 FTHM`);
    }
    console.log("");

    // 7. Enable free minting for testing
    console.log("7️⃣  Enabling free NFT mints for testing...");
    // Mint NFTs to test users
    for (const user of testUsers) {
        await fathomNFT.connect(user).freeMint(1);
        console.log(`   ✅ ${user.address}: Minted NFT`);
    }
    console.log("");

    // 8. Create test markets
    console.log("8️⃣  Creating test markets...");
    const testMarkets = [
        {
            question: "Will ETH hit $5000 by end of month?",
            description: "Based on CoinGecko price",
            duration: 7 * 24 * 60 * 60 // 7 days
        },
        {
            question: "Will BTC hit $100k?",
            description: "First to reach $100,000",
            duration: 30 * 24 * 60 * 60 // 30 days
        },
        {
            question: "Will there be >100 users?",
            description: "Total platform users",
            duration: 14 * 24 * 60 * 60 // 14 days
        }
    ];

    for (const m of testMarkets) {
        await market.createMarket(m.question, m.description, m.duration);
        console.log(`   ✅ "${m.question}"`);
    }
    console.log("");

    // 9. Place some test bets
    console.log("9️⃣  Placing test bets...");

    // Approve tokens
    for (const user of testUsers) {
        await fathomToken.connect(user).approve(marketAddress, parseEther("100000"));
    }

    // Market 0: 60:40 split
    await market.connect(user1).placeBet(0, true, parseEther("30000")); // YES
    await market.connect(user2).placeBet(0, true, parseEther("30000")); // YES
    await market.connect(user3).placeBet(0, false, parseEther("40000")); // NO
    console.log("   ✅ Market #0: 60k YES, 40k NO");

    // Market 1: 50:50 split
    await market.connect(user1).placeBet(1, true, parseEther("25000")); // YES
    await market.connect(user2).placeBet(1, false, parseEther("25000")); // NO
    console.log("   ✅ Market #1: 25k YES, 25k NO");

    console.log("");

    // 10. Summary
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ DEPLOYMENT COMPLETE!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log("📋 CONTRACT ADDRESSES:");
    console.log(`   FATHOM Token:        ${tokenAddress}`);
    console.log(`   FATHOM NFT:          ${nftAddress}`);
    console.log(`   ParimutuelMarket:    ${marketAddress}`);
    console.log(`   FathomStaking:       ${stakingAddress}`);
    console.log(`   FathomFaucet:        ${faucetAddress}`);
    console.log("");
    console.log("👥 TEST USERS (with 100k FTHM & NFTs):");
    console.log(`   User 1: ${user1.address}`);
    console.log(`   User 2: ${user2.address}`);
    console.log(`   User 3: ${user3.address}`);
    console.log("");
    console.log("🎯 ACTIVE MARKETS: 3");
    console.log("   Market #0: ETH $5k prediction (60k YES, 40k NO)");
    console.log("   Market #1: BTC $100k prediction (25k YES, 25k NO)");
    console.log("   Market #2: 100+ users prediction (no bets yet)");
    console.log("");
    console.log("💡 NEXT STEPS:");
    console.log("   1. Update frontend .env.local:");
    console.log(`      NEXT_PUBLIC_FATHOM_TOKEN_ADDRESS=${tokenAddress}`);
    console.log(`      NEXT_PUBLIC_FATHOM_NFT_ADDRESS=${nftAddress}`);
    console.log(`      NEXT_PUBLIC_PREDICTION_MARKET_ADDRESS=${marketAddress}`);
    console.log(`      NEXT_PUBLIC_STAKING_ADDRESS=${stakingAddress}`);
    console.log(`      NEXT_PUBLIC_FAUCET_CONTRACT_ADDRESS=${faucetAddress}`);
    console.log("");
    console.log("   2. Configure MetaMask:");
    console.log("      Network: Localhost 8545");
    console.log("      Chain ID: 31337");
    console.log("      Import test account private keys");
    console.log("");
    console.log("   3. Start frontend:");
    console.log("      npm run dev");
    console.log("");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");

    // Save deployment info to file
    const fs = require("fs");
    const deploymentInfo = {
        network: "localhost",
        chainId: 31337,
        timestamp: new Date().toISOString(),
        contracts: {
            fathomToken: tokenAddress,
            fathomNFT: nftAddress,
            parimutuelMarket: marketAddress,
            fathomStaking: stakingAddress,
            fathomFaucet: faucetAddress
        },
        testUsers: {
            deployer: deployer.address,
            user1: user1.address,
            user2: user2.address,
            user3: user3.address,
            treasury: treasury.address
        }
    };

    const deploymentDir = "./deployments";
    if (!fs.existsSync(deploymentDir)) {
        fs.mkdirSync(deploymentDir, { recursive: true });
    }
    fs.writeFileSync(
        `${deploymentDir}/localhost-latest.json`,
        JSON.stringify(deploymentInfo, null, 2)
    );
    console.log("💾 Deployment info saved to: deployments/localhost-latest.json");
    console.log("");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
