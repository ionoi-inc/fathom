import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const POSITIONS_FILE = path.join(DATA_DIR, 'positions.json');

export interface Position {
    userId: number | string;
    tokenAddress: string;
    amount: string;
    buyTimestamp: number;
    sellScheduledFor: number | null;
    txHash: string;
}

export class EVMPositionTracker {
    private positions: Position[] = [];

    constructor() {
        if (!fs.existsSync(DATA_DIR)) {
            fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        this.positions = this.loadPositions();
    }

    private loadPositions(): Position[] {
        if (!fs.existsSync(POSITIONS_FILE)) return [];
        try {
            const data = fs.readFileSync(POSITIONS_FILE, 'utf-8');
            return JSON.parse(data);
        } catch (e) {
            console.warn('[EVMPositionTracker] Failed to load positions:', e);
            return [];
        }
    }

    private savePositions() {
        try {
            fs.writeFileSync(POSITIONS_FILE, JSON.stringify(this.positions, null, 2));
        } catch (e) {
            console.error('[EVMPositionTracker] Failed to save positions:', e);
        }
    }

    public addPosition(userId: number | string, tokenAddress: string, amount: string, txHash: string) {
        const position: Position = {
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

    public removePosition(userId: number | string, tokenAddress: string): boolean {
        const normalizedToken = tokenAddress.toLowerCase();
        const initialLength = this.positions.length;

        this.positions = this.positions.filter(
            p => !(p.userId === userId && p.tokenAddress === normalizedToken)
        );

        if (this.positions.length < initialLength) {
            this.savePositions();
            console.log(`[EVMPositionTracker] ✅ Removed position: User ${userId}, Token ${normalizedToken.slice(0, 10)}...`);
            return true;
        }
        return false;
    }

    public getPositionsReadyToSell(): Position[] {
        const now = Date.now();
        return this.positions.filter(
            p => p.sellScheduledFor !== null && p.sellScheduledFor <= now
        );
    }

    public scheduleSell(userId: number | string, tokenAddress: string, delayDays: number): boolean {
        const normalizedToken = tokenAddress.toLowerCase();
        const position = this.positions.find(p => p.userId === userId && p.tokenAddress === normalizedToken);

        if (!position) return false;

        if (delayDays === 0) {
            position.sellScheduledFor = Date.now();
        } else {
            position.sellScheduledFor = Date.now() + (delayDays * 24 * 60 * 60 * 1000);
        }

        this.savePositions();
        console.log(`[EVMPositionTracker] ⏰ Sell Scheduled for ${tokenAddress.slice(0, 6)} in ${delayDays} days.`);
        return true;
    }
}
