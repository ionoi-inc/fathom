"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EVMPositionTracker = void 0;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const DATA_DIR = path_1.default.join(process.cwd(), 'data');
const POSITIONS_FILE = path_1.default.join(DATA_DIR, 'positions.json');
class EVMPositionTracker {
    positions = [];
    constructor() {
        if (!fs_1.default.existsSync(DATA_DIR)) {
            fs_1.default.mkdirSync(DATA_DIR, { recursive: true });
        }
        this.positions = this.loadPositions();
    }
    loadPositions() {
        if (!fs_1.default.existsSync(POSITIONS_FILE))
            return [];
        try {
            const data = fs_1.default.readFileSync(POSITIONS_FILE, 'utf-8');
            return JSON.parse(data);
        }
        catch (e) {
            console.warn('[EVMPositionTracker] Failed to load positions:', e);
            return [];
        }
    }
    savePositions() {
        try {
            fs_1.default.writeFileSync(POSITIONS_FILE, JSON.stringify(this.positions, null, 2));
        }
        catch (e) {
            console.error('[EVMPositionTracker] Failed to save positions:', e);
        }
    }
    addPosition(userId, tokenAddress, amount, txHash) {
        const position = {
            userId: userId,
            tokenAddress: tokenAddress.toLowerCase(),
            amount: amount,
            buyTimestamp: Date.now(),
            sellScheduledFor: null,
            txHash: txHash.toLowerCase()
        };
        this.positions.push(position);
        this.savePositions();
        console.log(`[EVMPositionTracker] ✅ Added position: User ${userId}, Token ${tokenAddress.slice(0, 10)}...`);
        return position;
    }
    removePosition(userId, tokenAddress) {
        const normalizedToken = tokenAddress.toLowerCase();
        const initialLength = this.positions.length;
        this.positions = this.positions.filter(p => !(p.userId === userId && p.tokenAddress === normalizedToken));
        if (this.positions.length < initialLength) {
            this.savePositions();
            console.log(`[EVMPositionTracker] ✅ Removed position: User ${userId}, Token ${normalizedToken.slice(0, 10)}...`);
            return true;
        }
        return false;
    }
    getPositionsReadyToSell() {
        const now = Date.now();
        return this.positions.filter(p => p.sellScheduledFor !== null && p.sellScheduledFor <= now);
    }
    scheduleSell(userId, tokenAddress, delayDays) {
        const normalizedToken = tokenAddress.toLowerCase();
        const position = this.positions.find(p => p.userId === userId && p.tokenAddress === normalizedToken);
        if (!position)
            return false;
        if (delayDays === 0) {
            position.sellScheduledFor = Date.now();
        }
        else {
            position.sellScheduledFor = Date.now() + (delayDays * 24 * 60 * 60 * 1000);
        }
        this.savePositions();
        console.log(`[EVMPositionTracker] ⏰ Sell Scheduled for ${tokenAddress.slice(0, 6)} in ${delayDays} days.`);
        return true;
    }
}
exports.EVMPositionTracker = EVMPositionTracker;
