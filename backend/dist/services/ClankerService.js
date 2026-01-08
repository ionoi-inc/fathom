"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.ClankerService = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const NEYNAR_API_KEY = process.env.NEYNAR_API_KEY;
// Public API - no authentication required!
const CLANKER_API_BASE = 'https://www.clanker.world';
const CACHE_DIR = path.join(process.cwd(), 'data', 'cache');
const CACHE_FILE = path.join(CACHE_DIR, 'clankerFounders.json');
const CACHE_TTL = 60 * 60 * 1000; // 1 hour
// Ensure cache directory exists
if (!fs.existsSync(CACHE_DIR)) {
    fs.mkdirSync(CACHE_DIR, { recursive: true });
}
// Founder token pattern: case-insensitive match for "- https://Retake.TV/" or variations
const FOUNDER_TOKEN_PATTERN = /-\s*https?:\/\/[Rr]etake\.(tv|TV)\/?/i;
class ClankerService {
    cache;
    constructor() {
        this.cache = this.loadCache();
        console.log("[ClankerService] ✅ Initialized (using public API - no auth required)");
    }
    loadCache() {
        if (!fs.existsSync(CACHE_FILE)) {
            return { data: [], timestamp: 0 };
        }
        try {
            const data = fs.readFileSync(CACHE_FILE, 'utf-8');
            return JSON.parse(data);
        }
        catch (e) {
            console.warn("[ClankerService] Failed to load cache:", e.message);
            return { data: [], timestamp: 0 };
        }
    }
    saveCache(data) {
        try {
            const cacheData = {
                data,
                timestamp: Date.now()
            };
            fs.writeFileSync(CACHE_FILE, JSON.stringify(cacheData, null, 2));
        }
        catch (e) {
            console.error("[ClankerService] Failed to save cache:", e.message);
        }
    }
    isCacheValid() {
        if (!this.cache.timestamp)
            return false;
        const age = Date.now() - this.cache.timestamp;
        return age < CACHE_TTL && this.cache.data.length > 0;
    }
    /**
     * Fetch tokens from Clanker public API
     * No authentication required!
     */
    async fetchTokensFromAPI(limit = 20, cursor = null) {
        try {
            // Public API endpoint - no auth needed!
            // Docs: https://clanker.gitbook.io/clanker-documentation/public/get-paginated-list-of-tokens
            let url = `${CLANKER_API_BASE}/api/tokens?limit=${Math.min(limit, 50)}&includeMarket=true&includeUser=true&sortBy=market-cap&sort=desc`;
            if (cursor) {
                url += `&cursor=${encodeURIComponent(cursor)}`;
            }
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'accept': 'application/json'
                    // NO x-api-key header needed - it's public!
                }
            });
            if (!response.ok) {
                console.warn(`[ClankerService] API error: ${response.status} ${response.statusText}`);
                return null;
            }
            const data = await response.json();
            return data;
        }
        catch (e) {
            console.error(`[ClankerService] Error fetching tokens from API:`, e.message);
            return null;
        }
    }
    /**
     * Check if token is a founder token by examining description
     */
    isFounderToken(tokenData) {
        if (!tokenData)
            return false;
        // Check description field for founder token pattern
        const description = tokenData.description || '';
        // Pattern: "- https://Retake.TV/" or variations
        return FOUNDER_TOKEN_PATTERN.test(description);
    }
    /**
     * Calculate composite score for a token
     */
    calculateScore(tokenData) {
        if (!tokenData)
            return 0;
        // Extract metrics - handle both direct fields and nested market data
        const marketCap = parseFloat(String(tokenData.marketCap ||
            tokenData.mcap ||
            tokenData.market_cap ||
            tokenData.related?.market?.marketCap ||
            0));
        const volume24h = parseFloat(String(tokenData.volume24h ||
            tokenData.volume_24h ||
            tokenData.volume ||
            tokenData.related?.market?.tx_h24 ||
            tokenData.related?.market?.volume24h ||
            0));
        const creatorFees = parseFloat(String(tokenData.creatorFees ||
            tokenData.creator_fees ||
            tokenData.earnings ||
            0));
        // Normalize values (convert to millions for better scaling)
        const mcapMillions = marketCap / 1000000;
        const volumeMillions = volume24h / 1000000;
        const feesThousands = creatorFees / 1000;
        // Equal weighting: sum of normalized values
        const score = mcapMillions + volumeMillions + feesThousands;
        return Math.round(score * 100) / 100; // Round to 2 decimals
    }
    /**
     * Resolve developer profile from retake wallet's Farcaster ID via Neynar
     */
    async resolveDeveloperProfile(walletAddress) {
        if (!NEYNAR_API_KEY || !walletAddress) {
            return null;
        }
        try {
            // Method 1: Search by wallet address
            const searchUrl = `https://api.neynar.com/v2/farcaster/user/search?q=${walletAddress}&viewer_fid=3`;
            const searchResponse = await fetch(searchUrl, {
                headers: {
                    'accept': 'application/json',
                    'api_key': NEYNAR_API_KEY
                }
            });
            if (searchResponse.ok) {
                const searchData = await searchResponse.json();
                const users = searchData.result?.users || searchData.users || [];
                if (users.length > 0) {
                    const user = users[0];
                    // Check if user has this wallet in verified addresses
                    const hasWallet = user.verified_addresses?.some((addr) => addr.toLowerCase() === walletAddress.toLowerCase());
                    if (hasWallet || users.length === 1) {
                        const twitterVerification = user.verifications?.find((v) => v.includes('twitter.com/') || v.includes('x.com/'));
                        const twitterHandle = twitterVerification
                            ? twitterVerification.replace(/https?:\/\/(www\.)?(twitter\.com|x\.com)\//, '').split('/')[0]
                            : null;
                        return {
                            fid: user.fid,
                            username: user.username,
                            displayName: user.display_name || user.username,
                            pfpUrl: user.pfp_url,
                            twitterHandle,
                            farcasterUrl: `https://warpcast.com/${user.username}`,
                            twitterUrl: twitterHandle ? `https://x.com/${twitterHandle}` : null
                        };
                    }
                }
            }
            return null;
        }
        catch (e) {
            console.error(`[ClankerService] Error resolving profile for ${walletAddress}:`, e.message);
            return null;
        }
    }
    /**
     * Resolve developer profile by FID (alternative method)
     */
    async resolveDeveloperProfileByFid(fid) {
        if (!NEYNAR_API_KEY || !fid) {
            return null;
        }
        try {
            const url = `https://api.neynar.com/v2/farcaster/user/bulk?fids=${fid}`;
            const response = await fetch(url, {
                headers: {
                    'accept': 'application/json',
                    'api_key': NEYNAR_API_KEY
                }
            });
            if (response.ok) {
                const data = await response.json();
                const user = (data.users || data.result?.users || [])[0];
                if (user) {
                    const twitterVerification = user.verifications?.find((v) => v.includes('twitter.com/') || v.includes('x.com/'));
                    const twitterHandle = twitterVerification
                        ? twitterVerification.replace(/https?:\/\/(www\.)?(twitter\.com|x\.com)\//, '').split('/')[0]
                        : null;
                    return {
                        fid: user.fid,
                        username: user.username,
                        displayName: user.display_name || user.username,
                        pfpUrl: user.pfp_url,
                        twitterHandle,
                        farcasterUrl: `https://warpcast.com/${user.username}`,
                        twitterUrl: twitterHandle ? `https://x.com/${twitterHandle}` : null
                    };
                }
            }
            return null;
        }
        catch (e) {
            console.error(`[ClankerService] Error resolving profile for FID ${fid}:`, e.message);
            return null;
        }
    }
    /**
     * Process token data from API response into our format
     */
    async processTokenData(tokenData) {
        if (!tokenData)
            return null;
        const score = this.calculateScore(tokenData);
        // Extract retake wallet - may be in msg_sender or related.user
        const retakeWallet = tokenData.msg_sender ||
            (tokenData.related?.user?.verifiedAddresses?.[0]);
        // Resolve developer profile
        let developerProfile = null;
        if (tokenData.related?.user?.fid) {
            // Use FID if available (preferred method)
            developerProfile = await this.resolveDeveloperProfileByFid(tokenData.related.user.fid);
        }
        else if (retakeWallet) {
            // Fallback to wallet address
            developerProfile = await this.resolveDeveloperProfile(retakeWallet);
        }
        return {
            address: tokenData.contract_address || tokenData.address || '',
            name: tokenData.name || 'Unknown',
            symbol: tokenData.symbol || 'UNK',
            description: tokenData.description || '',
            marketCap: tokenData.related?.market?.marketCap || 0,
            volume24h: tokenData.related?.market?.tx_h24 || tokenData.related?.market?.volume24h || 0,
            creatorFees: 0, // May need to calculate from extensions or other fields
            score,
            retakeWallet,
            developer: developerProfile || undefined,
            lastUpdated: Date.now()
        };
    }
    /**
     * Scan tokens from Clanker API to find founder tokens
     */
    async scanForFounderTokens(maxTokensToScan = 200) {
        const founderTokens = [];
        let cursor = null;
        let totalScanned = 0;
        const limit = 50; // Max per page
        console.log(`[ClankerService] Scanning up to ${maxTokensToScan} tokens for founder pattern...`);
        while (totalScanned < maxTokensToScan) {
            const response = await this.fetchTokensFromAPI(limit, cursor);
            if (!response || !response.data || response.data.length === 0) {
                console.log(`[ClankerService] No more tokens to scan`);
                break;
            }
            const tokens = response.data;
            console.log(`[ClankerService] Scanning page: ${tokens.length} tokens (total scanned: ${totalScanned})`);
            // Process tokens in parallel (with rate limiting)
            const batchSize = 5;
            for (let i = 0; i < tokens.length; i += batchSize) {
                const batch = tokens.slice(i, i + batchSize);
                const results = await Promise.all(batch.map(async (token) => {
                    // Check if it's a founder token
                    if (this.isFounderToken(token)) {
                        console.log(`[ClankerService] ✅ Found founder token: ${token.name || token.symbol} (${token.contract_address || token.address})`);
                        // Process the token to get full data
                        return await this.processTokenData(token);
                    }
                    return null;
                }));
                // Filter out nulls and add to results
                const found = results.filter((t) => t !== null);
                founderTokens.push(...found);
                totalScanned += batch.length;
                // Small delay to avoid rate limiting
                if (i + batchSize < tokens.length) {
                    await new Promise(resolve => setTimeout(resolve, 100));
                }
            }
            // Check if there are more pages
            cursor = response.cursor || null;
            if (!cursor || tokens.length < limit) {
                break;
            }
            // Rate limiting between pages
            await new Promise(resolve => setTimeout(resolve, 200));
        }
        console.log(`[ClankerService] Scan complete: Found ${founderTokens.length} founder tokens from ${totalScanned} scanned`);
        return founderTokens;
    }
    /**
     * Get top founder tokens with developer profiles
     */
    async getTopFounderTokens(limit = 50) {
        // Check cache first
        if (this.isCacheValid()) {
            console.log("[ClankerService] Returning cached data");
            return this.cache.data.slice(0, limit);
        }
        console.log("[ClankerService] Cache expired or empty, fetching fresh data...");
        // Use public API to scan for founder tokens
        const founderTokens = await this.scanForFounderTokens(200); // Scan up to 200 tokens
        // Sort by score (descending)
        founderTokens.sort((a, b) => b.score - a.score);
        // Update cache
        this.cache = { data: founderTokens, timestamp: Date.now() };
        this.saveCache(founderTokens);
        console.log(`[ClankerService] Found ${founderTokens.length} founder tokens`);
        return founderTokens.slice(0, limit);
    }
}
exports.ClankerService = ClankerService;
