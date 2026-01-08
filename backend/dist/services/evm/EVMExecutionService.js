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
// Uniswap V2 Router on Base network (BaseSwap)
// Router: 0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24
// WETH: 0x4200000000000000000000000000000000000006
const UNISWAP_V2_ROUTER = '0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24';
const WETH_ADDRESS = '0x4200000000000000000000000000000000000006';
const ROUTER_ABI = [
    {
        name: 'swapExactETHForTokens',
        type: 'function',
        stateMutability: 'payable',
        inputs: [
            { name: 'amountOutMin', type: 'uint256' },
            { name: 'path', type: 'address[]' },
            { name: 'to', type: 'address' },
            { name: 'deadline', type: 'uint256' }
        ],
        outputs: [{ name: 'amounts', type: 'uint256[]' }]
    },
    {
        name: 'swapExactTokensForETH',
        type: 'function',
        stateMutability: 'nonpayable',
        inputs: [
            { name: 'amountIn', type: 'uint256' },
            { name: 'amountOutMin', type: 'uint256' },
            { name: 'path', type: 'address[]' },
            { name: 'to', type: 'address' },
            { name: 'deadline', type: 'uint256' }
        ],
        outputs: [{ name: 'amounts', type: 'uint256[]' }]
    },
    {
        name: 'getAmountsOut',
        type: 'function',
        stateMutability: 'view',
        inputs: [
            { name: 'amountIn', type: 'uint256' },
            { name: 'path', type: 'address[]' }
        ],
        outputs: [{ name: 'amounts', type: 'uint256[]' }]
    }
];
class EVMExecutionService {
    walletManager;
    constructor() {
        this.walletManager = EVMWalletManager_1.EVMWalletManager.getInstance();
    }
    /**
     * Buy Token (ETH -> Token) - Direct swap via Uniswap V2 Router from agent wallet
     */
    async executeBuy(tokenAddress, ethAmount) {
        if (!this.walletManager.account || !this.walletManager.walletClient || !this.walletManager.publicClient) {
            console.error("[EVMExec] No Wallet configured.");
            return { success: false, error: "No Wallet" };
        }
        try {
            const ethAmountFormatted = Number(ethAmount) / 1e18;
            console.log(`[EVMExec] Buying ${tokenAddress} with ${ethAmountFormatted} ETH (${ethAmount} wei)...`);
            // Path: WETH -> Token
            const path = [WETH_ADDRESS, tokenAddress];
            const deadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 20); // 20 minutes from now
            const to = this.walletManager.account.address;
            // Get expected output for slippage (use 5% slippage tolerance)
            let amountOutMin = 0n;
            try {
                const amounts = await this.walletManager.publicClient.readContract({
                    address: UNISWAP_V2_ROUTER,
                    abi: ROUTER_ABI,
                    functionName: 'getAmountsOut',
                    args: [ethAmount, path]
                });
                // 5% slippage tolerance
                amountOutMin = (amounts[1] * 95n) / 100n;
                console.log(`[EVMExec] Expected output: ${amounts[1]}, Min output (5% slippage): ${amountOutMin}`);
            }
            catch (e) {
                console.warn("[EVMExec] Could not get expected output, using 0 minOut:", e);
                // Continue with 0 minOut for now (risky but allows execution)
            }
            // Execute swap directly from agent wallet
            const hash = await this.walletManager.walletClient.writeContract({
                address: UNISWAP_V2_ROUTER,
                abi: ROUTER_ABI,
                functionName: 'swapExactETHForTokens',
                args: [amountOutMin, path, to, deadline],
                value: ethAmount,
                account: this.walletManager.account
            });
            console.log(`[EVMExec] ✅ Buy Tx Sent: ${hash}`);
            return { success: true, txHash: hash };
        }
        catch (e) {
            console.error("[EVMExec] ❌ Buy Failed:", e);
            return { success: false, error: e.message };
        }
    }
    /**
     * Sell Token (Token -> ETH) - Direct swap via Uniswap V2 Router from agent wallet
     */
    async executeSell(tokenAddress, tokenAmount) {
        if (!this.walletManager.account || !this.walletManager.walletClient || !this.walletManager.publicClient) {
            console.error("[EVMExec] No Wallet configured.");
            return { success: false, error: "No Wallet" };
        }
        try {
            // Assume 18 decimals for now (can be made dynamic later)
            const amountIn = (0, viem_1.parseUnits)(tokenAmount, 18);
            console.log(`[EVMExec] Selling ${tokenAmount} of ${tokenAddress}...`);
            // Path: Token -> WETH
            const path = [tokenAddress, WETH_ADDRESS];
            const deadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 20); // 20 minutes from now
            const to = this.walletManager.account.address;
            // Get expected output for slippage (use 5% slippage tolerance)
            let amountOutMin = 0n;
            try {
                const amounts = await this.walletManager.publicClient.readContract({
                    address: UNISWAP_V2_ROUTER,
                    abi: ROUTER_ABI,
                    functionName: 'getAmountsOut',
                    args: [amountIn, path]
                });
                // 5% slippage tolerance
                amountOutMin = (amounts[1] * 95n) / 100n;
                console.log(`[EVMExec] Expected output: ${amounts[1]}, Min output (5% slippage): ${amountOutMin}`);
            }
            catch (e) {
                console.warn("[EVMExec] Could not get expected output, using 0 minOut:", e);
            }
            // Note: Router needs approval to spend tokens
            // For now, we assume approval exists or user has approved router
            // TODO: Add approval check and auto-approve if needed
            // Execute swap directly from agent wallet
            const hash = await this.walletManager.walletClient.writeContract({
                address: UNISWAP_V2_ROUTER,
                abi: ROUTER_ABI,
                functionName: 'swapExactTokensForETH',
                args: [amountIn, amountOutMin, path, to, deadline],
                account: this.walletManager.account
            });
            console.log(`[EVMExec] ✅ Sell Tx Sent: ${hash}`);
            return { success: true, txHash: hash };
        }
        catch (e) {
            console.error("[EVMExec] ❌ Sell Failed:", e);
            return { success: false, error: e.message };
        }
    }
}
exports.EVMExecutionService = EVMExecutionService;
