"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CopyTradeService = void 0;
const EVMExecutionService_1 = require("./EVMExecutionService");
const viem_1 = require("viem");
const EVMPositionTracker_1 = require("./EVMPositionTracker");
const TransactionParser_1 = require("./TransactionParser");
class CopyTradeService {
    executor;
    tracker;
    parser;
    isEnabled = true;
    // Default Settings from Drown
    buyPercentage = 0.05; // 5% of Vault
    defaultSellDelayDays = 1; // 1 Day Hold
    // Simple Settings (can be expanded later)
    settings = {
        buyAmountEth: (0, viem_1.parseEther)("0.001"), // Default tiny buy
        autoBuy: true
    };
    constructor() {
        this.executor = new EVMExecutionService_1.EVMExecutionService();
        this.tracker = new EVMPositionTracker_1.EVMPositionTracker();
        this.parser = new TransactionParser_1.TransactionParser();
    }
    /**
     * Process a "Signal" (Dot Connection) from the Monitor
     */
    async onSignal(signal) {
        if (!this.isEnabled)
            return;
        console.log(`[CopyBrain] Analyzing Signal: ${signal.txHash}`);
        // Logic Ported from Drown:
        // 1. Intercept Tx
        // 2. Parse Logs (Sniper)
        // 3. Execute Trade
        console.log(`[CopyBrain] 🧠 Intercepted Tx: ${signal.txHash} from Target ${signal.from}`);
        // 2. Parse Transaction (The Sniper)
        const parsed = await this.parser.parseTransaction(signal.txHash);
        if (!parsed) {
            console.log(`[CopyBrain] ⏭️ Could not parse trade or not a token swap.`);
            return;
        }
        console.log(`[CopyBrain] 🎯 SNIPER IDENTIFIED: ${parsed.direction.toUpperCase()} ${parsed.tokenAddress}`);
        // 3. Execute
        if (parsed.direction === 'buy') {
            // Start Copy Buy
            // Calculate Amount (Fixed 0.001 ETH for MVP or % of Vault)
            const amountIn = (0, viem_1.parseEther)("0.001"); // Safe default for testing
            console.log(`[CopyBrain] 🔫 Executing BUY for ${parsed.tokenAddress}...`);
            const result = await this.executor.executeBuy(parsed.tokenAddress, amountIn);
            if (result.success) {
                this.tracker.addPosition(signal.from, parsed.tokenAddress, "0.001 ETH", result.txHash);
                this.tracker.scheduleSell(signal.from, parsed.tokenAddress, this.defaultSellDelayDays);
                console.log(`[CopyBrain] ✅ Buy Successful. Scheduled Sell in ${this.defaultSellDelayDays} days.`);
            }
            else {
                console.error(`[CopyBrain] ❌ Buy Failed: ${result.error}`);
            }
        }
        else if (parsed.direction === 'sell') {
            // Check if we hold it
            const position = this.tracker.getPositionsReadyToSell().find(p => p.tokenAddress.toLowerCase() === parsed.tokenAddress.toLowerCase());
            if (position) {
                console.log(`[CopyBrain] ℹ️ User Sold ${parsed.tokenAddress}. We hold this. Force selling?`);
                // For now, strict scheduler.
            }
            else {
                console.log(`[CopyBrain] ℹ️ User Sold. We don't hold this.`);
            }
        }
    }
}
exports.CopyTradeService = CopyTradeService;
