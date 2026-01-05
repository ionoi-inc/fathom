"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.IdentityService = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
// Load .env
dotenv_1.default.config({ path: path_1.default.join(__dirname, '../../.env') });
const NEYNAR_API_KEY = process.env.NEYNAR_API_KEY;
class IdentityService {
    /**
     * Reverse Lookup: Resolves a Wallet Address to a Farcaster User.
     * Ported from Drown (investigate_tx.js).
     * @param walletAddress The Ethereum or Solana address to check.
     * @returns FarcasterIdentity or null if not found.
     */
    static async resolveWalletToUser(walletAddress) {
        if (!NEYNAR_API_KEY) {
            console.error("❌ IdentityService: Missing NEYNAR_API_KEY");
            return null;
        }
        try {
            // Using user/search as user/bulk requires FIDs usually.
            // Drown logic: "Searching the address often finds the user."
            const url = `https://api.neynar.com/v2/farcaster/user/search?q=${walletAddress}&viewer_fid=3`;
            const response = await fetch(url, {
                headers: {
                    'api_key': NEYNAR_API_KEY,
                    'accept': 'application/json'
                }
            });
            if (!response.ok) {
                console.error(`IdentityService Error: ${response.statusText}`);
                return null;
            }
            const json = await response.json();
            if (json.result && json.result.users && json.result.users.length > 0) {
                // Return the first match
                const user = json.result.users[0];
                console.log(`✅ Identity Resolved: ${walletAddress} -> @${user.username} (${user.fid})`);
                // Collect ALL verified addresses
                const eth = user.verified_addresses?.eth_addresses || [];
                const sol = user.verified_addresses?.sol_addresses || [];
                const allVerifications = [...new Set([...(user.verifications || []), ...eth, ...sol])];
                return {
                    fid: user.fid,
                    username: user.username,
                    verifications: allVerifications,
                    pfp_url: user.pfp_url
                };
            }
            console.log(`⚠️ No identity found for ${walletAddress}`);
            return null;
        }
        catch (error) {
            console.error("IdentityService Exception:", error);
            return null;
        }
    }
    /**
     * Forward Lookup: Resolves a Farcaster FID (or username) to Verified Wallets.
     * @param fidOrUsername The FID (number) or Username (string)
     * @returns Array of verified ETH addresses
     */
    static async resolveFidToWallets(fidOrUsername) {
        if (!NEYNAR_API_KEY)
            return [];
        try {
            let url;
            if (typeof fidOrUsername === 'number' || !isNaN(Number(fidOrUsername))) {
                // FID Bulk Lookup
                url = `https://api.neynar.com/v2/farcaster/user/bulk?fids=${fidOrUsername}`;
            }
            else {
                // Username Search
                url = `https://api.neynar.com/v2/farcaster/user/search?q=${fidOrUsername}&viewer_fid=3`;
            }
            const response = await fetch(url, {
                headers: { 'api_key': NEYNAR_API_KEY, 'accept': 'application/json' }
            });
            if (!response.ok)
                return [];
            const json = await response.json();
            const users = json.users || json.result?.users || [];
            if (users.length > 0) {
                const user = users[0];
                // Return verified ETH and SOL addresses
                const eth = user.verified_addresses?.eth_addresses || [];
                const sol = user.verified_addresses?.sol_addresses || [];
                console.log(`[IdentityService] resolveFidToWallets for ${fidOrUsername}:`);
                console.log(`  - ETH addresses: ${eth.length}`, eth);
                console.log(`  - SOL addresses: ${sol.length}`, sol);
                console.log(`  - verified_addresses object:`, JSON.stringify(user.verified_addresses, null, 2));
                return [...eth, ...sol];
            }
            return [];
        }
        catch (e) {
            console.error("IdentityService Forward Lookup Error:", e);
            return [];
        }
    }
}
exports.IdentityService = IdentityService;
