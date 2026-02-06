import { EVMExecutionService } from './EVMExecutionService';
import { InterceptedSignal } from './BaseMonitoringService';
import { parseEther, formatEther } from 'viem';

import { EVMPositionTracker } from './EVMPositionTracker';
import { TransactionParser } from './TransactionParser';

export class CopyTradeService {
    private executor: EVMExecutionService;
    public tracker: EVMPositionTracker;
    private parser: TransactionParser;
    private isEnabled: boolean = true;

    // Default Settings from Drown
    private buyPercentage = 0.05; // 5% of Vault
    private defaultSellDelayDays = 1; // 1 Day Hold

    // Simple Settings (can be expanded later)
    private settings = {
        buyAmountEth: parseEther("0.001"), // Default tiny buy
        autoBuy: true
    };

    constructor() {
        this.executor = new EVMExecutionService();
        this.tracker = new EVMPositionTracker();
        this.parser = new TransactionParser();
    }

    /**
     * Process a "Signal" (Dot Connection) from the Monitor
     */
    public async onSignal(signal: InterceptedSignal) {
        if (!this.isEnabled) return;

        console.log(`[CopyBrain] Analyzing Signal: ${signal.txHash}`);

        // Logic Ported from Drown:
        // 1. Intercept Tx
        // 2. Parse Logs (Sniper)
        // 3. Execute Trade

        console.log(`[CopyBrain] 🧠 Intercepted Tx: ${signal.txHash} from Target ${signal.from}`);

        // 2. Parse Transaction (The Sniper)
        const parsed = await this.parser.parseTransaction(signal.txHash as `0x${string}`);

        if (!parsed) {
            console.log(`[CopyBrain] ⏭️ Could not parse trade or not a token swap.`);
            return;
        }

        console.log(`[CopyBrain] 🎯 SNIPER IDENTIFIED: ${parsed.direction.toUpperCase()} ${parsed.tokenAddress}`);

        // 3. Execute
        if (parsed.direction === 'buy') {
            // Start Copy Buy
            // Calculate Amount (Fixed 0.001 ETH for MVP or % of Vault)
            const amountIn = parseEther("0.001"); // Safe default for testing

            console.log(`[CopyBrain] 🔫 Executing BUY for ${parsed.tokenAddress}...`);
            const result = await this.executor.executeBuy(parsed.tokenAddress, amountIn);

            if (result.success) {
                this.tracker.addPosition(signal.from, parsed.tokenAddress, "0.001 ETH", result.txHash);
                this.tracker.scheduleSell(signal.from, parsed.tokenAddress, this.defaultSellDelayDays);
                console.log(`[CopyBrain] ✅ Buy Successful. Scheduled Sell in ${this.defaultSellDelayDays} days.`);
            } else {
                console.error(`[CopyBrain] ❌ Buy Failed: ${result.error}`);
            }

        } else if (parsed.direction === 'sell') {
            // Check if we hold it
            const position = this.tracker.getPositionsReadyToSell().find(p => p.tokenAddress.toLowerCase() === parsed.tokenAddress.toLowerCase());

            if (position) {
                console.log(`[CopyBrain] ℹ️ User Sold ${parsed.tokenAddress}. We hold this. Force selling?`);
                // For now, strict scheduler.
            } else {
                console.log(`[CopyBrain] ℹ️ User Sold. We don't hold this.`);
            }
        }
    }
}
