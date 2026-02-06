const { ethers } = require("hardhat");
require("dotenv").config();

const RETAKE_WALLET = process.env.RETAKE_WALLET_ADDRESS || "0x407e95e25c5F8a8d9b5011505c259F640B3c5d89";
const FATHOM_WALLET = process.env.FATHOM_EVM_ADDRESS || "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126";
const WETH_ADDRESS = "0x4200000000000000000000000000000000000006";
const AMOUNT = ethers.parseEther("0.00667"); // $20 worth

const ERC20_ABI = [
    "function balanceOf(address account) external view returns (uint256)",
    "function transfer(address to, uint256 amount) external returns (bool)"
];

async function main() {
    const alchemyKey = process.env.ALCHEMY_API_KEY;
    const rpcUrl = `https://base-mainnet.g.alchemy.com/v2/${alchemyKey}`;
    const provider = new ethers.JsonRpcProvider(rpcUrl);

    const retakeWallet = new ethers.Wallet(process.env.RETAKE_PRIVATE_KEY, provider);
    const weth = new ethers.Contract(WETH_ADDRESS, ERC20_ABI, retakeWallet);

    const balance = await weth.balanceOf(retakeWallet.address);
    console.log(`RETAKE wallet WETH: ${ethers.formatEther(balance)}`);

    if (balance < AMOUNT) {
        throw new Error(`Insufficient WETH in RETAKE wallet. Need ${ethers.formatEther(AMOUNT)}, have ${ethers.formatEther(balance)}`);
    }

    console.log(`Transferring ${ethers.formatEther(AMOUNT)} WETH to Fathom wallet...`);
    const tx = await weth.transfer(FATHOM_WALLET, AMOUNT);
    await tx.wait();
    console.log(`✅ Transferred! Tx: ${tx.hash}`);
}

main().catch(console.error);
