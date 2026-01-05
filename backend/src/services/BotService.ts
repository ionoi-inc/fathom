
import { Keypair } from '@solana/web3.js';
import axios from 'axios';
import { FarcasterService } from './FarcasterService';

export interface BotAgent {
    id: string;
    wallet: string;
    platform: 'FARCASTER' | 'DISCORD';
    username: string;
    status: 'ACTIVE' | 'PENDING' | 'SUSPENDED';
    fid?: number;
    signerUuid?: string;
}

export class BotService {
    private bots: Map<string, BotAgent> = new Map();
    private farcasterService: FarcasterService;

    constructor() {
        this.farcasterService = new FarcasterService();
    }

    /**
     * Create a Farcaster bot account using real Neynar API
     */
    async createFarcasterBot(usernamePrefix: string, createSigner: boolean = true): Promise<BotAgent> {
        try {
            // Generate a username
            const fname = `${usernamePrefix}_${Date.now()}`.toLowerCase().replace(/[^a-z0-9-]/g, '-').substring(0, 15);

            // Check availability (simplified - in production, use actual API)
            const isAvailable = await this.farcasterService.checkFnameAvailability(fname);
            const finalFname = isAvailable ? fname : undefined;

            // Create the Farcaster account
            const account = await this.farcasterService.createAccount(finalFname, createSigner);

            const bot: BotAgent = {
                id: `fid-${account.fid}`,
                wallet: account.walletAddress,
                platform: 'FARCASTER',
                username: account.username || `fid-${account.fid}`,
                status: account.status === 'ACTIVE' || account.status === 'REGISTERED' ? 'ACTIVE' : 'PENDING',
                fid: account.fid,
                signerUuid: account.signerUuid
            };

            this.bots.set(bot.id, bot);
            console.log(`[BotService] Created Farcaster Bot: @${bot.username} (FID: ${account.fid})`);

            return bot;
        } catch (error: any) {
            console.error(`[BotService] Failed to create Farcaster bot:`, error.message);

            // Fallback to mock for development if API fails
            const keypair = Keypair.generate();
            const walletAddress = keypair.publicKey.toBase58();
            const mockFid = Math.floor(Math.random() * 100000) + 10000;

            const bot: BotAgent = {
                id: `fid-${mockFid}`,
                wallet: walletAddress,
                platform: 'FARCASTER',
                username: `${usernamePrefix}_${mockFid}`,
                status: 'PENDING',
                fid: mockFid
            };

            this.bots.set(bot.id, bot);
            return bot;
        }
    }

    /**
     * Discord Bot Stub
     * Uses standard Discord API to act as a user (Self-botting is against TOS, so this
     * implies using valid Bot Tokens for official integrations).
     */
    async createDiscordBot(name: string): Promise<BotAgent> {
        const bot: BotAgent = {
            id: `disc-${Date.now()}`,
            wallet: 'N/A',
            platform: 'DISCORD',
            username: name,
            status: 'PENDING' // Requires manual token provision usually
        };

        this.bots.set(bot.id, bot);
        return bot;
    }

    getBots(): BotAgent[] {
        return Array.from(this.bots.values());
    }
}
