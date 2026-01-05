import { BaseMonitoringService } from './evm/BaseMonitoringService';
import { IdentityService } from './IdentityService';
import { CopyTradeService } from './evm/CopyTradeService';
import { EVMSellScheduler } from './evm/EVMSellScheduler';
import { EVMExecutionService } from './evm/EVMExecutionService';

import { EventEmitter } from 'events';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const TARGETS_FILE = path.join(DATA_DIR, 'targets.json');

export class FathomService extends EventEmitter {
    private monitor: BaseMonitoringService;
    private brain: CopyTradeService;
    private scheduler: EVMSellScheduler;
    private targets: Set<string | number> = new Set(); // FIDs or Usernames

    constructor() {
        super();
        this.loadTargets(); // Load persisted targets
        this.monitor = new BaseMonitoringService();
        this.brain = new CopyTradeService();
        // The Brain has the Tracker, so we share it? Or better, Brain exposes it.
        // For simplicity: We create a fresh Execution Engine for the Scheduler or share?
        // Let's share the same ExecutionService if possible, but for MVP separate instances are fine as they are stateless wrappers around WalletManager.
        this.scheduler = new EVMSellScheduler(this.brain.tracker, new EVMExecutionService());

        // WIRE: Monitor -> Brain
        this.monitor.onSignal = async (signal) => {
            // 1. Send to Brain
            await this.brain.onSignal(signal);
            // 2. Emit for UI (Dashboard)
            this.emit('signal', signal);
        };
    }

    /**
     * Start the Full Fathom System (EVM Side)
     */
    public async start() {
        console.log("🌊 Starting Fathom EVM Intelligence...");

        // 1. Resolve Targets to Wallets
        await this.syncTargets();

        // 2. Start Monitoring
        await this.monitor.start();

        // 3. Start Sell Scheduler (The "Manager")
        this.scheduler.start();
    }

    public getTargets(): (string | number)[] {
        return Array.from(this.targets);
    }

    public addTarget(fidOrUsername: string | number) {
        this.targets.add(fidOrUsername);
        this.saveTargets();
        // Also immediately sync this new target to monitor if running
        this.syncTargets();
    }

    public removeTarget(fidOrUsername: string | number) {
        this.targets.delete(fidOrUsername);
        this.saveTargets();
        // Note: We don't remove wallets from monitor here - they'll be cleaned up on next sync
        // or we could add explicit removal logic if needed
    }

    private loadTargets() {
        if (!fs.existsSync(TARGETS_FILE)) return;
        try {
            const data = fs.readFileSync(TARGETS_FILE, 'utf-8');
            const arr = JSON.parse(data);
            arr.forEach((t: string | number) => this.targets.add(t));
        } catch (e) {
            console.error("Failed to load targets", e);
        }
    }

    private saveTargets() {
        try {
            if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
            fs.writeFileSync(TARGETS_FILE, JSON.stringify(Array.from(this.targets), null, 2));
        } catch (e) {
            console.error("Failed to save targets", e);
        }
    }

    private async syncTargets() {
        if (this.targets.size === 0) {
            console.log("⚠️ No targets configured.");
            return;
        }

        console.log(`🌊 Resolving ${this.targets.size} targets to wallets...`);

        for (const target of this.targets) {
            const wallets = await IdentityService.resolveFidToWallets(target);
            if (wallets.length > 0) {
                console.log(`   > Target ${target}: Found ${wallets.length} wallets.`);
                for (const w of wallets) {
                    this.monitor.addTarget(w);
                }
            } else {
                console.warn(`   > Target ${target}: No verified wallets found.`);
            }
        }
    }
}
