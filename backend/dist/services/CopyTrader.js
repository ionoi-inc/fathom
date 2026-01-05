"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CopyTrader = void 0;
/**
 * Handles Copy Trading Logic for the Agent
 * - Listens for signals (mock or real)
 * - Executes trades via WalletManager
 */
class CopyTrader {
    walletManager;
    settings;
    isRunning = false;
    constructor(walletManager) {
        this.walletManager = walletManager;
        this.settings = {
            enabled: false,
            maxAmountSol: 0.1,
            profitTarget: 20,
            stopLoss: 10
        };
    }
    async start() {
        this.isRunning = true;
        console.log("[CopyTrader] Service started (Silent Mode - awaiting signals)");
    }
    async stop() {
        this.isRunning = false;
        console.log("[CopyTrader] Service stopped");
    }
    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings };
        console.log("[CopyTrader] Settings updated:", this.settings);
    }
    async executeCopyBuy(tokenMint, amountSol = 0.05) {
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
    async executeCopySell(tokenMint, percentage = 100) {
        if (!this.isRunning)
            return;
        console.log(`[CopyTrader] Executing COPY SELL for ${tokenMint} (${percentage}%)`);
        // Note: For sell we need to fetch token balance first 
        // This is a simplified version - in prod we check token accounts from WalletManager
    }
    /**
     * Builds a swap transaction via Jupiter API without signing/sending immediately.
     * Used by the /api/swap endpoint for frontend-initiated swaps if needed, or internal logic.
     */
    async buildSwapTransaction(quoteResponse, userPublicKey) {
        return this.walletManager.buildSwapTransaction(quoteResponse, userPublicKey);
    }
}
exports.CopyTrader = CopyTrader;
