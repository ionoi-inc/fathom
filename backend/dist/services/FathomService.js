"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FathomService = void 0;
const BaseMonitoringService_1 = require("./evm/BaseMonitoringService");
const IdentityService_1 = require("./IdentityService");
const CopyTradeService_1 = require("./evm/CopyTradeService");
const EVMSellScheduler_1 = require("./evm/EVMSellScheduler");
const EVMExecutionService_1 = require("./evm/EVMExecutionService");
const SupabaseService_1 = require("./SupabaseService");
const events_1 = require("events");
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const DATA_DIR = path_1.default.join(process.cwd(), 'data');
const TARGETS_FILE = path_1.default.join(DATA_DIR, 'targets.json');
class FathomService extends events_1.EventEmitter {
    monitor;
    brain;
    scheduler;
    targets = new Set(); // FIDs or Usernames
    supabaseService;
    constructor() {
        super();
        try {
            this.supabaseService = new SupabaseService_1.SupabaseService();
        }
        catch (e) {
            console.warn('⚠️ Supabase not configured, falling back to file storage:', e.message);
            this.supabaseService = null;
        }
        this.loadTargets(); // Load persisted targets (now from Supabase if available)
        this.monitor = new BaseMonitoringService_1.BaseMonitoringService();
        this.brain = new CopyTradeService_1.CopyTradeService();
        // The Brain has the Tracker, so we share it? Or better, Brain exposes it.
        // For simplicity: We create a fresh Execution Engine for the Scheduler or share?
        // Let's share the same ExecutionService if possible, but for MVP separate instances are fine as they are stateless wrappers around WalletManager.
        this.scheduler = new EVMSellScheduler_1.EVMSellScheduler(this.brain.tracker, new EVMExecutionService_1.EVMExecutionService());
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
    async start() {
        console.log("🌊 Starting Fathom EVM Intelligence...");
        // 1. Resolve Targets to Wallets
        await this.syncTargets();
        // 2. Start Monitoring
        await this.monitor.start();
        // 3. Start Sell Scheduler (The "Manager")
        this.scheduler.start();
    }
    getTargets() {
        return Array.from(this.targets);
    }
    /**
     * Get the BaseMonitoringService instance
     */
    getMonitor() {
        return this.monitor;
    }
    async addTarget(fidOrUsername) {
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
            }
            catch (e) {
                console.error("Failed to save target to Supabase, falling back to file:", e);
                this.saveTargetsToFile(); // Fallback to file storage
            }
        }
        else {
            this.saveTargetsToFile(); // Fallback to file storage
        }
        // Also immediately sync this new target to monitor if running
        await this.syncTargets();
    }
    async removeTarget(fidOrUsername) {
        this.targets.delete(fidOrUsername);
        const username = typeof fidOrUsername === 'string' ? fidOrUsername : fidOrUsername.toString();
        // Remove from Supabase if available
        if (this.supabaseService) {
            try {
                await this.supabaseService.deleteUsernameTarget(username);
            }
            catch (e) {
                console.error("Failed to remove target from Supabase, falling back to file:", e);
                this.saveTargetsToFile(); // Fallback to file storage
            }
        }
        else {
            this.saveTargetsToFile(); // Fallback to file storage
        }
        // Note: We don't remove wallets from monitor here - they'll be cleaned up on next sync
        // or we could add explicit removal logic if needed
    }
    async loadTargets() {
        // Try to load from Supabase first
        if (this.supabaseService) {
            try {
                const supabaseTargets = await this.supabaseService.getActiveUsernameTargets();
                if (supabaseTargets.length > 0) {
                    console.log(`🌊 Loaded ${supabaseTargets.length} targets from Supabase`);
                    supabaseTargets.forEach((target) => {
                        if (target.username) {
                            // Prefer FID if available, otherwise use username
                            const identifier = target.fid || target.username;
                            this.targets.add(identifier);
                        }
                    });
                    return; // Successfully loaded from Supabase
                }
            }
            catch (e) {
                console.warn("Failed to load targets from Supabase, falling back to file:", e.message);
            }
        }
        // Fallback to file storage
        if (!fs_1.default.existsSync(TARGETS_FILE))
            return;
        try {
            const data = fs_1.default.readFileSync(TARGETS_FILE, 'utf-8');
            const arr = JSON.parse(data);
            arr.forEach((t) => this.targets.add(t));
            console.log(`🌊 Loaded ${arr.length} targets from file storage`);
        }
        catch (e) {
            console.error("Failed to load targets from file", e);
        }
    }
    saveTargetsToFile() {
        try {
            if (!fs_1.default.existsSync(DATA_DIR))
                fs_1.default.mkdirSync(DATA_DIR, { recursive: true });
            fs_1.default.writeFileSync(TARGETS_FILE, JSON.stringify(Array.from(this.targets), null, 2));
        }
        catch (e) {
            console.error("Failed to save targets to file", e);
        }
    }
    async syncTargets() {
        if (this.targets.size === 0) {
            console.log("⚠️ No targets configured.");
            return;
        }
        console.log(`🌊 Resolving ${this.targets.size} targets to EVM wallets...`);
        for (const target of this.targets) {
            const wallets = await IdentityService_1.IdentityService.resolveFidToWallets(target);
            if (wallets.length > 0) {
                // Filter for EVM addresses only (0x...)
                const evmAddresses = wallets.filter(w => w.startsWith('0x'));
                console.log(`   > Target ${target}: Found ${evmAddresses.length} EVM wallets (${wallets.length} total wallets).`);
                for (const addr of evmAddresses) {
                    this.monitor.addTarget(addr);
                }
            }
            else {
                console.warn(`   > Target ${target}: No verified wallets found.`);
            }
        }
    }
}
exports.FathomService = FathomService;
