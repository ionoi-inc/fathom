"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BotService = void 0;
const web3_js_1 = require("@solana/web3.js");
const FarcasterService_1 = require("./FarcasterService");
class BotService {
    bots = new Map();
    farcasterService;
    constructor() {
        this.farcasterService = new FarcasterService_1.FarcasterService();
    }
    /**
     * Create a Farcaster bot account using real Neynar API
     */
    async createFarcasterBot(usernamePrefix, createSigner = true) {
        try {
            // Generate a username
            const fname = `${usernamePrefix}_${Date.now()}`.toLowerCase().replace(/[^a-z0-9-]/g, '-').substring(0, 15);
            // Check availability (simplified - in production, use actual API)
            const isAvailable = await this.farcasterService.checkFnameAvailability(fname);
            const finalFname = isAvailable ? fname : undefined;
            // Create the Farcaster account
            const account = await this.farcasterService.createAccount(finalFname, createSigner);
            const bot = {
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
        }
        catch (error) {
            console.error(`[BotService] Failed to create Farcaster bot:`, error.message);
            // Fallback to mock for development if API fails
            const keypair = web3_js_1.Keypair.generate();
            const walletAddress = keypair.publicKey.toBase58();
            const mockFid = Math.floor(Math.random() * 100000) + 10000;
            const bot = {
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
    async createDiscordBot(name) {
        const bot = {
            id: `disc-${Date.now()}`,
            wallet: 'N/A',
            platform: 'DISCORD',
            username: name,
            status: 'PENDING' // Requires manual token provision usually
        };
        this.bots.set(bot.id, bot);
        return bot;
    }
    getBots() {
        return Array.from(this.bots.values());
    }
}
exports.BotService = BotService;
