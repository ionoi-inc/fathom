import { BaseMonitoringService } from './evm/BaseMonitoringService';
import { IdentityService } from './IdentityService';
import { CopyTradeService } from './evm/CopyTradeService';
import { EVMSellScheduler } from './evm/EVMSellScheduler';
import { EVMExecutionService } from './evm/EVMExecutionService';
import { SupabaseService } from './SupabaseService';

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
    private supabaseService: SupabaseService;

    constructor() {
        super();
        try {
            this.supabaseService = new SupabaseService();
        } catch (e) {
            console.warn('⚠️ Supabase not configured, falling back to file storage:', (e as Error).message);
            this.supabaseService = null as any;
        }
        this.loadTargets(); // Load persisted targets (now from Supabase if available)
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

    /**
     * Get the BaseMonitoringService instance
     */
    public getMonitor(): BaseMonitoringService {
        return this.monitor;
    }

    public async addTarget(fidOrUsername: string | number) {
        this.targets.add(fidOrUsername);
        const username = typeof fidOrUsername === 'string' ? fidOrUsername : fidOrUsername.toString();

        // Save to Supabase if available
        if (this.supabaseService) {
            try {
                await this.supabaseService.saveUsernameTarget({
                    username,
                    fid: typeof fidOrUsername === 'number' ? fidOrUsername : undefined,
                    active: true
                });
            } catch (e) {
                console.error("Failed to save target to Supabase, falling back to file:", e);
                this.saveTargetsToFile(); // Fallback to file storage
            }
        } else {
            this.saveTargetsToFile(); // Fallback to file storage
        }

        // Also immediately sync this new target to monitor if running
        await this.syncTargets();
    }

    public async removeTarget(fidOrUsername: string | number) {
        this.targets.delete(fidOrUsername);
        const username = typeof fidOrUsername === 'string' ? fidOrUsername : fidOrUsername.toString();

        // Remove from Supabase if available
        if (this.supabaseService) {
            try {
                await this.supabaseService.deleteUsernameTarget(username);
            } catch (e) {
                console.error("Failed to remove target from Supabase, falling back to file:", e);
                this.saveTargetsToFile(); // Fallback to file storage
            }
        } else {
            this.saveTargetsToFile(); // Fallback to file storage
        }

        // Note: We don't remove wallets from monitor here - they'll be cleaned up on next sync
        // or we could add explicit removal logic if needed
    }

    private async loadTargets() {
        // Try to load from Supabase first
        if (this.supabaseService) {
            try {
                const supabaseTargets = await this.supabaseService.getActiveUsernameTargets();
                if (supabaseTargets.length > 0) {
                    console.log(`🌊 Loaded ${supabaseTargets.length} targets from Supabase`);
                    supabaseTargets.forEach((target: any) => {
                        if (target.username) {
                            // Prefer FID if available, otherwise use username
                            const identifier = target.fid || target.username;
                            this.targets.add(identifier);
                        }
                    });
                    return; // Successfully loaded from Supabase
                }
            } catch (e) {
                console.warn("Failed to load targets from Supabase, falling back to file:", (e as Error).message);
            }
        }

        // Fallback to file storage
        if (!fs.existsSync(TARGETS_FILE)) return;
        try {
            const data = fs.readFileSync(TARGETS_FILE, 'utf-8');
            const arr = JSON.parse(data);
            arr.forEach((t: string | number) => this.targets.add(t));
            console.log(`🌊 Loaded ${arr.length} targets from file storage`);
        } catch (e) {
            console.error("Failed to load targets from file", e);
        }
    }

    private saveTargetsToFile() {
        try {
            if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
            fs.writeFileSync(TARGETS_FILE, JSON.stringify(Array.from(this.targets), null, 2));
        } catch (e) {
            console.error("Failed to save targets to file", e);
        }
    }

    private async syncTargets() {
        if (this.targets.size === 0) {
            console.log("⚠️ No targets configured.");
            return;
        }

        console.log(`🌊 Resolving ${this.targets.size} targets to EVM wallets...`);

        for (const target of this.targets) {
            const wallets = await IdentityService.resolveFidToWallets(target);
            if (wallets.length > 0) {
                // Filter for EVM addresses only (0x...)
                const evmAddresses = wallets.filter(w => w.startsWith('0x'));
                console.log(`   > Target ${target}: Found ${evmAddresses.length} EVM wallets (${wallets.length} total wallets).`);
                for (const addr of evmAddresses) {
                    this.monitor.addTarget(addr);
                }
            } else {
                console.warn(`   > Target ${target}: No verified wallets found.`);
            }
        }
    }
}
