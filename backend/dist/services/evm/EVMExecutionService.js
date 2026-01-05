"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EVMExecutionService = void 0;
const viem_1 = require("viem");
const EVMWalletManager_1 = require("./EVMWalletManager");
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
dotenv_1.default.config({ path: path_1.default.join(__dirname, '../../../.env') });
const VAULT_ABI = [
    {
        name: 'executeSwap',
        type: 'function',
        stateMutability: 'payable',
        inputs: [
            { name: 'tokenIn', type: 'address' },
            { name: 'tokenOut', type: 'address' },
            { name: 'amountIn', type: 'uint256' },
            { name: 'minAmountOut', type: 'uint256' }
        ],
        outputs: []
    }
];
class EVMExecutionService {
    walletManager;
    vaultAddress;
    constructor() {
        this.walletManager = EVMWalletManager_1.EVMWalletManager.getInstance();
        const addr = process.env.VAULT_ADDRESS;
        if (!addr) {
            console.warn("[EVMExec] VAULT_ADDRESS not configured. Execution will fail.");
        }
        this.vaultAddress = addr || '0x0000000000000000000000000000000000000000';
    }
    /**
     * Buy Token (ETH -> Token)
     */
    async executeBuy(tokenAddress, ethAmount) {
        if (!this.walletManager.account || !this.walletManager.walletClient) {
            console.error("[EVMExec] No Wallet configured.");
            return { success: false, error: "No Wallet" };
        }
        try {
            console.log(`[EVMExec] Buying ${tokenAddress} with ${ethAmount} Wei...`);
            // Simulate/Write Contract
            const hash = await this.walletManager.walletClient.writeContract({
                address: this.vaultAddress,
                abi: VAULT_ABI,
                functionName: 'executeSwap',
                args: [
                    viem_1.zeroAddress, // ETH
                    tokenAddress,
                    ethAmount,
                    0n // MinOut
                ],
                value: ethAmount,
                account: this.walletManager.account
            });
            console.log(`[EVMExec] Buy Tx Sent: ${hash}`);
            return { success: true, txHash: hash };
        }
        catch (e) {
            console.error("[EVMExec] Buy Failed:", e);
            return { success: false, error: e.message };
        }
    }
    /**
     * Sell Token (Token -> ETH)
     */
    async executeSell(tokenAddress, tokenAmount) {
        if (!this.walletManager.account || !this.walletManager.walletClient) {
            console.error("[EVMExec] No Wallet configured.");
            return { success: false, error: "No Wallet" };
        }
        try {
            // Assume 18 decimals for now, or fetch metadata later
            // Drown logic assumes 18 decimals
            const amountIn = (0, viem_1.parseUnits)(tokenAmount, 18);
            console.log(`[EVMExec] Selling ${tokenAmount} of ${tokenAddress}...`);
            const hash = await this.walletManager.walletClient.writeContract({
                address: this.vaultAddress,
                abi: VAULT_ABI,
                functionName: 'executeSwap',
                args: [
                    tokenAddress,
                    viem_1.zeroAddress, // ETH
                    amountIn,
                    0n // MinOut
                ],
                account: this.walletManager.account
            });
            console.log(`[EVMExec] Sell Tx Sent: ${hash}`);
            return { success: true, txHash: hash };
        }
        catch (e) {
            console.error("[EVMExec] Sell Failed:", e);
            return { success: false, error: e.message };
        }
    }
}
exports.EVMExecutionService = EVMExecutionService;
