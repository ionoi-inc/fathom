const { ethers } = require("hardhat");
const { parseEther, formatEther } = require("ethers");
const fs = require("fs");
const path = require("path");

/**
 * Fund Faucet Script (OPTIONAL - Convenience Script)
 *
 * NOTE: You can also fund the faucet directly from your wallet!
 * - Send FATHOM tokens directly to the faucet address
 * - Send ETH directly to the faucet address
 * - The contract accepts direct transfers via receive() function
 *
 * This script is just a convenience wrapper - not required!
 *
 * Usage:
 *   npm run faucet:fund -- --address <faucet-address> --tokens <amount> --eth <amount>
 *   OR set FAUCET_ADDRESS, TOKEN_AMOUNT, ETH_AMOUNT in .env
 */

async function main() {
    const signers = await ethers.getSigners();
    if (!signers || signers.length === 0) {
        console.error("❌ ERROR: No signers found!");
        console.error("   Make sure FATHOM_EVM_PRIVATE_KEY is set in .env");
        process.exit(1);
    }

    const [deployer] = signers;
    const FATHOM_TOKEN_ADDRESS = "0x945320509683cfc75190684a8d258e8711353b07";

    // Get faucet address from args or env
    const faucetAddress = process.argv.find(arg => arg.startsWith("--address"))?.split("=")[1]
        || process.env.FAUCET_ADDRESS
        || null;

    if (!faucetAddress) {
        console.error("❌ ERROR: Faucet address not provided!");
        console.error("");
        console.error("Usage:");
        console.error("  npm run faucet:fund -- --address=0x... --tokens=10000000 --eth=1");
        console.error("  OR set FAUCET_ADDRESS, TOKEN_AMOUNT, ETH_AMOUNT in .env");
        process.exit(1);
    }

    // Get amounts from args or env
    const tokenAmountArg = process.argv.find(arg => arg.startsWith("--tokens"))?.split("=")[1];
    const ethAmountArg = process.argv.find(arg => arg.startsWith("--eth"))?.split("=")[1];

    const tokenAmount = tokenAmountArg
        ? parseEther(tokenAmountArg)
        : process.env.TOKEN_AMOUNT
            ? parseEther(process.env.TOKEN_AMOUNT)
            : parseEther("10000000"); // Default: 10M FATHOM

    const ethAmount = ethAmountArg
        ? parseEther(ethAmountArg)
        : process.env.ETH_AMOUNT
            ? parseEther(process.env.ETH_AMOUNT)
            : parseEther("1"); // Default: 1 ETH

    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("💰 FUNDING FAUCET");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log("Faucet Address:", faucetAddress);
    console.log("Deployer:", deployer.address);
    console.log("");

    // Check balances
    const deployerEthBalance = await ethers.provider.getBalance(deployer.address);
    const Token = await ethers.getContractFactory("MockToken");
    const token = Token.attach(FATHOM_TOKEN_ADDRESS);
    const deployerTokenBalance = await token.balanceOf(deployer.address);

    console.log("📊 Current Balances:");
    console.log(`   Deployer ETH: ${formatEther(deployerEthBalance)} ETH`);
    console.log(`   Deployer FATHOM: ${formatEther(deployerTokenBalance)} FATHOM`);
    console.log("");

    // Check if sufficient balance
    if (deployerTokenBalance < tokenAmount) {
        console.error(`❌ ERROR: Insufficient FATHOM balance!`);
        console.error(`   Have: ${formatEther(deployerTokenBalance)} FATHOM`);
        console.error(`   Need: ${formatEther(tokenAmount)} FATHOM`);
        process.exit(1);
    }

    if (deployerEthBalance < ethAmount + parseEther("0.01")) {
        console.error(`❌ ERROR: Insufficient ETH balance!`);
        console.error(`   Have: ${formatEther(deployerEthBalance)} ETH`);
        console.error(`   Need: ${formatEther(ethAmount + parseEther("0.01"))} ETH (including gas)`);
        process.exit(1);
    }

    // Transfer tokens
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("1️⃣  TRANSFERRING FATHOM TOKENS");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log(`   Amount: ${formatEther(tokenAmount)} FATHOM`);
    console.log("   ⏳ Transferring...");

    const tokenTx = await token.transfer(faucetAddress, tokenAmount);
    await tokenTx.wait();

    const faucetTokenBalance = await token.balanceOf(faucetAddress);
    console.log(`   ✅ Transfer complete!`);
    console.log(`   ✅ Faucet Token Balance: ${formatEther(faucetTokenBalance)} FATHOM`);
    console.log("");

    // Transfer ETH
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("2️⃣  TRANSFERRING ETH");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log(`   Amount: ${formatEther(ethAmount)} ETH`);
    console.log("   ⏳ Transferring...");

    const ethTx = await deployer.sendTransaction({
        to: faucetAddress,
        value: ethAmount
    });
    await ethTx.wait();

    const faucetEthBalance = await ethers.provider.getBalance(faucetAddress);
    console.log(`   ✅ Transfer complete!`);
    console.log(`   ✅ Faucet ETH Balance: ${formatEther(faucetEthBalance)} ETH`);
    console.log("");

    // Summary
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("✅ FAUCET FUNDED!");
    console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
    console.log("");
    console.log("📋 Final Faucet Balances:");
    console.log(`   FATHOM: ${formatEther(faucetTokenBalance)} FATHOM`);
    console.log(`   ETH: ${formatEther(faucetEthBalance)} ETH`);
    console.log("");
    console.log("🔗 View on Basescan:");
    console.log(`   https://basescan.org/address/${faucetAddress}`);
    console.log("");
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("❌ ERROR:", error);
        process.exit(1);
    });

