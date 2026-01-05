import { getContract, parseEther, parseUnits, zeroAddress } from 'viem';
import { EVMWalletManager } from './EVMWalletManager';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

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
] as const;

export class EVMExecutionService {
    private walletManager: EVMWalletManager;
    private vaultAddress: `0x${string}`;

    constructor() {
        this.walletManager = EVMWalletManager.getInstance();
        const addr = process.env.VAULT_ADDRESS;
        if (!addr) {
            console.warn("[EVMExec] VAULT_ADDRESS not configured. Execution will fail.");
        }
        this.vaultAddress = (addr as `0x${string}`) || '0x0000000000000000000000000000000000000000';
    }

    /**
     * Buy Token (ETH -> Token)
     */
    async executeBuy(tokenAddress: string, ethAmount: bigint) {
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
                    zeroAddress, // ETH
                    tokenAddress as `0x${string}`,
                    ethAmount,
                    0n // MinOut
                ],
                value: ethAmount,
                account: this.walletManager.account
            });

            console.log(`[EVMExec] Buy Tx Sent: ${hash}`);
            return { success: true, txHash: hash };

        } catch (e: any) {
            console.error("[EVMExec] Buy Failed:", e);
            return { success: false, error: e.message };
        }
    }

    /**
     * Sell Token (Token -> ETH)
     */
    async executeSell(tokenAddress: string, tokenAmount: string) {
        if (!this.walletManager.account || !this.walletManager.walletClient) {
            console.error("[EVMExec] No Wallet configured.");
            return { success: false, error: "No Wallet" };
        }

        try {
            // Assume 18 decimals for now, or fetch metadata later
            // Drown logic assumes 18 decimals
            const amountIn = parseUnits(tokenAmount, 18);

            console.log(`[EVMExec] Selling ${tokenAmount} of ${tokenAddress}...`);

            const hash = await this.walletManager.walletClient.writeContract({
                address: this.vaultAddress,
                abi: VAULT_ABI,
                functionName: 'executeSwap',
                args: [
                    tokenAddress as `0x${string}`,
                    zeroAddress, // ETH
                    amountIn,
                    0n // MinOut
                ],
                account: this.walletManager.account
            });

            console.log(`[EVMExec] Sell Tx Sent: ${hash}`);
            return { success: true, txHash: hash };

        } catch (e: any) {
            console.error("[EVMExec] Sell Failed:", e);
            return { success: false, error: e.message };
        }
    }
}
