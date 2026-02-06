import { parseEther, parseUnits, Address } from 'viem';
import { EVMWalletManager } from './EVMWalletManager';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

// Uniswap V2 Router on Base network (BaseSwap)
// Router: 0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24
// WETH: 0x4200000000000000000000000000000000000006
const UNISWAP_V2_ROUTER = '0x4752ba5DBc23f44D87826276BF6Fd6b1C372aD24' as `0x${string}`;
const WETH_ADDRESS = '0x4200000000000000000000000000000000000006' as `0x${string}`;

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
] as const;

export class EVMExecutionService {
    private walletManager: EVMWalletManager;

    constructor() {
        this.walletManager = EVMWalletManager.getInstance();
    }

    /**
     * Buy Token (ETH -> Token) - Direct swap via Uniswap V2 Router from agent wallet
     */
    async executeBuy(tokenAddress: string, ethAmount: bigint) {
        if (!this.walletManager.account || !this.walletManager.walletClient || !this.walletManager.publicClient) {
            console.error("[EVMExec] No Wallet configured.");
            return { success: false, error: "No Wallet" };
        }

        try {
            const ethAmountFormatted = Number(ethAmount) / 1e18;
            console.log(`[EVMExec] Buying ${tokenAddress} with ${ethAmountFormatted} ETH (${ethAmount} wei)...`);

            // Path: WETH -> Token
            const path: Address[] = [WETH_ADDRESS, tokenAddress as Address];
            const deadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 20); // 20 minutes from now
            const to = this.walletManager.account.address;

            // Get expected output for slippage (use 5% slippage tolerance)
            let amountOutMin = BigInt(0);
            try {
                const amounts = await this.walletManager.publicClient.readContract({
                    address: UNISWAP_V2_ROUTER,
                    abi: ROUTER_ABI,
                    functionName: 'getAmountsOut',
                    args: [ethAmount, path]
                });
                // 5% slippage tolerance
                amountOutMin = (amounts[1] * BigInt(95)) / BigInt(100);
                console.log(`[EVMExec] Expected output: ${amounts[1]}, Min output (5% slippage): ${amountOutMin}`);
            } catch (e) {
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

        } catch (e: any) {
            console.error("[EVMExec] ❌ Buy Failed:", e);
            return { success: false, error: e.message };
        }
    }

    /**
     * Sell Token (Token -> ETH) - Direct swap via Uniswap V2 Router from agent wallet
     */
    async executeSell(tokenAddress: string, tokenAmount: string) {
        if (!this.walletManager.account || !this.walletManager.walletClient || !this.walletManager.publicClient) {
            console.error("[EVMExec] No Wallet configured.");
            return { success: false, error: "No Wallet" };
        }

        try {
            // Assume 18 decimals for now (can be made dynamic later)
            const amountIn = parseUnits(tokenAmount, 18);

            console.log(`[EVMExec] Selling ${tokenAmount} of ${tokenAddress}...`);

            // Path: Token -> WETH
            const path: Address[] = [tokenAddress as Address, WETH_ADDRESS];
            const deadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 20); // 20 minutes from now
            const to = this.walletManager.account.address;

            // Get expected output for slippage (use 5% slippage tolerance)
            let amountOutMin = BigInt(0);
            try {
                const amounts = await this.walletManager.publicClient.readContract({
                    address: UNISWAP_V2_ROUTER,
                    abi: ROUTER_ABI,
                    functionName: 'getAmountsOut',
                    args: [amountIn, path]
                });
                // 5% slippage tolerance
                amountOutMin = (amounts[1] * BigInt(95)) / BigInt(100);
                console.log(`[EVMExec] Expected output: ${amounts[1]}, Min output (5% slippage): ${amountOutMin}`);
            } catch (e) {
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

        } catch (e: any) {
            console.error("[EVMExec] ❌ Sell Failed:", e);
            return { success: false, error: e.message };
        }
    }
}
