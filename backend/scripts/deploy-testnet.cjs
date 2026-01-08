const { ethers, upgrades } = require("hardhat");
const { parseEther } = require("ethers");

async function main() {
    const [deployer] = await ethers.getSigners();
    console.log("Deploying to TESTNET with account:", deployer.address);

    // 1. Deploy Mock Token
    console.log("Deploying MockToken...");
    const MockToken = await ethers.getContractFactory("MockToken");
    const token = await MockToken.deploy();
    await token.waitForDeployment();
    const tokenAddress = await token.getAddress();
    console.log("MockToken deployed to:", tokenAddress);

    // 2. Deploy NFT Logic
    const MINT_PRICE = parseEther("1000000"); // 1 Million Mock Tokens
    const MAX_SUPPLY = 100n; // Smaller supply for testnet
    // Use deployer as treasury for testnet simplicity, or specific test wallet
    const TREASURY = deployer.address;

    console.log("Deploying NFT Proxy...");
    const FathomNFT = await ethers.getContractFactory("FathomNFT");
    const nft = await upgrades.deployProxy(FathomNFT, [tokenAddress, MINT_PRICE, MAX_SUPPLY, TREASURY], {
        initializer: 'initialize',
        kind: 'uups'
    });

    await nft.waitForDeployment();
    const nftAddress = await nft.getAddress();
    console.log("FathomNFT (Testnet) deployed to:", nftAddress);

    // 3. Mint Tokens to Deployer for testing
    console.log("Minting mock tokens to deployer...");
    // Mint 100M tokens to self (handled in constructor actually)
    console.log("Balance:", (await token.balanceOf(deployer.address)).toString());
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
