import { EVMPositionTracker } from './EVMPositionTracker';
import { EVMExecutionService } from './EVMExecutionService';

export class EVMSellScheduler {
    private tracker: EVMPositionTracker;
    private executor: EVMExecutionService;
    private intervalId: NodeJS.Timeout | null = null;
    private isRunning: boolean = false;
    private checkIntervalMs = 60000; // Check every 60s

    constructor(tracker: EVMPositionTracker, executor: EVMExecutionService) {
        this.tracker = tracker;
        this.executor = executor;
    }

    public start() {
        if (this.isRunning) return;
        this.isRunning = true;

        console.log(`[EVMSellScheduler] ⏳ Started Background Sell Check (Every ${this.checkIntervalMs / 1000}s)`);

        this.checkAndExecuteSells();
        this.intervalId = setInterval(() => this.checkAndExecuteSells(), this.checkIntervalMs);
    }

    public stop() {
        if (this.intervalId) clearInterval(this.intervalId);
        this.isRunning = false;
    }

    private async checkAndExecuteSells() {
        if (!this.isRunning) return;

        try {
            const readyPositions = this.tracker.getPositionsReadyToSell();
            if (readyPositions.length === 0) return;

            console.log(`[EVMSellScheduler] 🚨 Found ${readyPositions.length} positions ready to sell.`);

            for (const pos of readyPositions) {
                console.log(`[EVMSellScheduler] Executing Sell for ${pos.tokenAddress}...`);

                const result = await this.executor.executeSell(pos.tokenAddress, pos.amount);

                if (result.success) {
                    this.tracker.removePosition(pos.userId, pos.tokenAddress);
                    console.log(`[EVMSellScheduler] ✅ Sell Confirmed: ${pos.tokenAddress} | Tx: ${result.txHash}`);
                } else {
                    console.error(`[EVMSellScheduler] ❌ Sell Failed: ${result.error}`);
                    // Will retry next loop
                }
            }

        } catch (e) {
            console.error("[EVMSellScheduler] Execution Error:", e);
        }
    }
}
