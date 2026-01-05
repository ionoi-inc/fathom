
import { Connection } from '@solana/web3.js';
import { SolanaWalletManager } from './SolanaWalletManager';

export interface CopyTradeSettings {
    enabled: boolean;
    maxAmountSol: number;
    profitTarget: number;
    stopLoss: number;
}

/**
 * Handles Copy Trading Logic for the Agent
 * - Listens for signals (mock or real)
 * - Executes trades via WalletManager
 */
export class CopyTrader {
    private walletManager: SolanaWalletManager;
    private settings: CopyTradeSettings;
    private isRunning: boolean = false;

    constructor(walletManager: SolanaWalletManager) {
        this.walletManager = walletManager;
        this.settings = {
            enabled: false,
            maxAmountSol: 0.1,
            profitTarget: 20,
            stopLoss: 10
        };
    }

    public async start() {
        this.isRunning = true;
        console.log("[CopyTrader] Service started (Silent Mode - awaiting signals)");
    }

    public async stop() {
        this.isRunning = false;
        console.log("[CopyTrader] Service stopped");
    }

    public updateSettings(newSettings: Partial<CopyTradeSettings>) {
        this.settings = { ...this.settings, ...newSettings };
        console.log("[CopyTrader] Settings updated:", this.settings);
    }

    public async executeCopyBuy(tokenMint: string, amountSol: number = 0.05) {
        if (!this.isRunning || !this.settings.enabled) {
            console.log("[CopyTrader] Skipped buy (Disabled)");
            return;
        }

        console.log(`[CopyTrader] Executing COPY BUY for ${tokenMint} with ${amountSol} SOL`);

        // Convert SOL to Lamports
        const amountLamports = Math.floor(amountSol * 1_000_000_000);
        const SOL_MINT = 'So11111111111111111111111111111111111111112';

        const tx = await this.walletManager.swapToken(SOL_MINT, tokenMint, amountLamports);
        if (tx) {
            console.log(`[CopyTrader] Buy Successful: ${tx}`);
            // TODO: Record position for tracking
        }
    }

    public async executeCopySell(tokenMint: string, percentage: number = 100) {
        if (!this.isRunning) return;

        console.log(`[CopyTrader] Executing COPY SELL for ${tokenMint} (${percentage}%)`);
        // Note: For sell we need to fetch token balance first 
        // This is a simplified version - in prod we check token accounts from WalletManager
    }

    /**
     * Builds a swap transaction via Jupiter API without signing/sending immediately.
     * Used by the /api/swap endpoint for frontend-initiated swaps if needed, or internal logic.
     */
    public async buildSwapTransaction(quoteResponse: any, userPublicKey: string): Promise<string | null> {
        return this.walletManager.buildSwapTransaction(quoteResponse, userPublicKey);
    }
}
