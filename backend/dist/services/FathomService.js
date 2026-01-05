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
    constructor() {
        super();
        this.loadTargets(); // Load persisted targets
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
    addTarget(fidOrUsername) {
        this.targets.add(fidOrUsername);
        this.saveTargets();
        // Also immediately sync this new target to monitor if running
        this.syncTargets();
    }
    removeTarget(fidOrUsername) {
        this.targets.delete(fidOrUsername);
        this.saveTargets();
        // Note: We don't remove wallets from monitor here - they'll be cleaned up on next sync
        // or we could add explicit removal logic if needed
    }
    loadTargets() {
        if (!fs_1.default.existsSync(TARGETS_FILE))
            return;
        try {
            const data = fs_1.default.readFileSync(TARGETS_FILE, 'utf-8');
            const arr = JSON.parse(data);
            arr.forEach((t) => this.targets.add(t));
        }
        catch (e) {
            console.error("Failed to load targets", e);
        }
    }
    saveTargets() {
        try {
            if (!fs_1.default.existsSync(DATA_DIR))
                fs_1.default.mkdirSync(DATA_DIR, { recursive: true });
            fs_1.default.writeFileSync(TARGETS_FILE, JSON.stringify(Array.from(this.targets), null, 2));
        }
        catch (e) {
            console.error("Failed to save targets", e);
        }
    }
    async syncTargets() {
        if (this.targets.size === 0) {
            console.log("⚠️ No targets configured.");
            return;
        }
        console.log(`🌊 Resolving ${this.targets.size} targets to wallets...`);
        for (const target of this.targets) {
            const wallets = await IdentityService_1.IdentityService.resolveFidToWallets(target);
            if (wallets.length > 0) {
                console.log(`   > Target ${target}: Found ${wallets.length} wallets.`);
                for (const w of wallets) {
                    this.monitor.addTarget(w);
                }
            }
            else {
                console.warn(`   > Target ${target}: No verified wallets found.`);
            }
        }
    }
}
exports.FathomService = FathomService;
