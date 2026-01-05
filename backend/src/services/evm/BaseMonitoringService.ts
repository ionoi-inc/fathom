import { EVMWalletManager } from './EVMWalletManager';
import { IdentityService } from '../IdentityService';
import { parseEther, formatEther } from 'viem';

// Define the shape of a "Dot" (Intercepted Signal)
export interface InterceptedSignal {
    txHash: string;
    from: string; // The Whale/Agent
    to: string; // The Contract/Receiver
    value: string;
    blockNumber: number;
    timestamp: number;
    metadata?: any;
}

export class BaseMonitoringService {
    private walletManager: EVMWalletManager;
    private isRunning: boolean = false;
    private lastBlock: bigint = 0n;
    private POLLING_INTERVAL = 3000; // 3 seconds (Base block time is ~2s)

    // In-memory list of addresses we are "connecting dots" for
    private targetAddresses: Set<string> = new Set();

    // Callback for when a dot is connected
    public onSignal: ((signal: InterceptedSignal) => Promise<void> | void) | null = null;

    constructor() {
        this.walletManager = EVMWalletManager.getInstance();
    }

    /**
     * Start the "Eye" (Polling Loop)
     */
    public async start() {
        if (this.isRunning) return;
        this.isRunning = true;
        console.log("[BaseMonitor] Starting 'Eye of Sauron' polling loop...");

        // Initial sync of targets
        await this.refreshTargets();

        this.poll();
    }

    public stop() {
        this.isRunning = false;
        console.log("[BaseMonitor] Stopping polling loop.");
    }

    /**
     * Refresh the list of addresses to watch from IdentityService/Database
     */
    public async refreshTargets() {
        // TODO: Fetch from DB. For now, we'll expose a method to add manually.
        console.log(`[BaseMonitor] Monitoring ${this.targetAddresses.size} addresses.`);
    }

    public addTarget(address: string) {
        this.targetAddresses.add(address.toLowerCase());
        console.log(`[BaseMonitor] Added target: ${address}`);
    }

    private async poll() {
        if (!this.isRunning) return;

        try {
            const client = this.walletManager.publicClient;
            if (!client) {
                console.warn("[BaseMonitor] No public client available.");
                return;
            }

            const currentBlock = await client.getBlockNumber();

            if (this.lastBlock === 0n) {
                this.lastBlock = currentBlock; // Start from now
                console.log(`[BaseMonitor] Synced to head: ${currentBlock}`);
            } else if (currentBlock > this.lastBlock) {
                // Process range (usually just 1 block)
                for (let b = this.lastBlock + 1n; b <= currentBlock; b++) {
                    await this.processBlock(b);
                }
                this.lastBlock = currentBlock;
            }

        } catch (e) {
            console.error("[BaseMonitor] Polling Error:", e);
        }

        // Schedule next poll
        if (this.isRunning) {
            setTimeout(() => this.poll(), this.POLLING_INTERVAL);
        }
    }

    private async processBlock(blockNumber: bigint) {
        const client = this.walletManager.publicClient;
        try {
            // Get block with transactions
            const block = await client.getBlock({
                blockNumber: blockNumber,
                includeTransactions: true
            });

            // Filter for our targets
            for (const tx of block.transactions) {
                // Check 'from' (Sender is our Target)
                if (this.targetAddresses.has(tx.from.toLowerCase())) {
                    this.connectDot(tx, block.timestamp);
                }
                // Check 'to' (Receiver is our Target - maybe less relevant for CopyTrade but good for intel)
                else if (tx.to && this.targetAddresses.has(tx.to.toLowerCase())) {
                    this.connectDot(tx, block.timestamp);
                }
            }
        } catch (e) {
            console.error(`[BaseMonitor] Error processing block ${blockNumber}:`, e);
        }
    }

    private async connectDot(tx: any, timestamp: bigint) {
        const signal: InterceptedSignal = {
            txHash: tx.hash,
            from: tx.from,
            to: tx.to,
            value: formatEther(tx.value),
            blockNumber: Number(tx.blockNumber),
            timestamp: Number(timestamp)
        };

        console.log(`\n🔴 [DOT CONNECTED] Activity Detected!`);
        console.log(`    Who: ${signal.from}`);
        console.log(`    Did: Sent ${signal.value} ETH to ${signal.to}`);
        console.log(`    Tx:  ${signal.txHash}`);

        // Forward to Cortex/Execution Engine
        if (this.onSignal) {
            this.onSignal(signal);
        }
    }
}
