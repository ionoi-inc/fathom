"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FarcasterService = void 0;
const axios_1 = __importDefault(require("axios"));
const hub_nodejs_1 = require("@farcaster/hub-nodejs");
const viem_1 = require("viem");
const accounts_1 = require("viem/accounts");
const chains_1 = require("viem/chains");
const nodejs_sdk_1 = require("@neynar/nodejs-sdk");
class FarcasterService {
    neynarApiUrl = 'https://api.neynar.com/v2/farcaster';
    apiKey;
    walletId;
    appMnemonic;
    appFid;
    signerUuid; // For posting
    neynarClient = null;
    constructor() {
        this.apiKey = process.env.NEYNAR_API_KEY || '';
        this.walletId = process.env.NEYNAR_WALLET_ID || '';
        this.appMnemonic = process.env.FARCASTER_APP_MNEMONIC || '';
        this.appFid = parseInt(process.env.FARCASTER_APP_FID || '0', 10);
        this.signerUuid = process.env.NEYNAR_SIGNER_UUID || ''; // New env var needed for managed signer
        if (!this.apiKey) {
            console.log('[FarcasterService] Farcaster API Key missing. Social features disabled.');
        }
        else {
            // Initialize Neynar SDK client
            const config = new nodejs_sdk_1.Configuration({ apiKey: this.apiKey });
            this.neynarClient = new nodejs_sdk_1.NeynarAPIClient(config);
        }
    }
    /**
     * Publish a cast using Neynar Managed Signer (via SDK)
     * @param text - Cast text content
     * @param signerUuid - Signer UUID (defaults to instance signer)
     * @param parentHash - Optional parent cast hash for quote casts/replies
     * @param embeds - Optional embeds array (URLs, images, miniapp links)
     */
    async publishCast(text, signerUuid = this.signerUuid, parentHash, embeds) {
        if (!signerUuid) {
            throw new Error('Signer UUID required to publish casts');
        }
        if (!this.neynarClient) {
            throw new Error('Neynar client not initialized. Check NEYNAR_API_KEY.');
        }
        try {
            const castOptions = {
                signerUuid: signerUuid,
                text: text
            };
            // Add parent hash for quote casts/replies
            if (parentHash) {
                castOptions.parent = parentHash;
            }
            // Add embeds (miniapp URLs, images, etc.)
            if (embeds && embeds.length > 0) {
                castOptions.embeds = embeds;
            }
            const response = await this.neynarClient.publishCast(castOptions);
            if (response?.cast?.hash) {
                console.log(`[FarcasterService] Cast published successfully: ${response.cast.hash}`);
                return response.cast.hash;
            }
            throw new Error('No hash returned from cast publication');
        }
        catch (error) {
            const errorData = error.response?.data || error.message;
            console.error('[FarcasterService] Failed to publish cast:', errorData);
            // Provide more helpful error message
            if (error.message?.includes('401') || errorData?.message?.includes('API key')) {
                console.error('[FarcasterService] API key error - check NEYNAR_API_KEY in backend/.env');
            }
            if (error.message?.includes('signer') || errorData?.message?.includes('signer')) {
                console.error('[FarcasterService] Signer error - check NEYNAR_SIGNER_UUID in backend/.env');
            }
            throw new Error(`Failed to publish cast: ${error.message || JSON.stringify(errorData)}`);
        }
    }
    /**
     * Publish a quote cast (quotes another cast with optional miniapp embed)
     * @param text - Your commentary on the quoted cast
     * @param parentHash - Hash of the cast being quoted
     * @param signerUuid - Signer UUID (defaults to instance signer)
     * @param includeMiniapp - Whether to include miniapp embed (default: true)
     */
    async publishQuoteCast(text, parentHash, signerUuid = this.signerUuid, includeMiniapp = true) {
        const embeds = [];
        // Always include miniapp URL in quote casts for visibility
        if (includeMiniapp) {
            const miniappUrl = process.env.MINIAPP_URL || 'https://fathomtheabyss.xyz/miniapp';
            embeds.push(miniappUrl);
        }
        // Ensure text mentions @fathomabysseth for proper attribution
        const textWithMention = text.includes('@fathomabysseth')
            ? text
            : `${text}\n\n@fathomabysseth`;
        return this.publishCast(textWithMention, signerUuid, parentHash, embeds);
    }
    /**
     * Step 1: Claim a FID for a new user account
     */
    async claimFid() {
        try {
            const response = await axios_1.default.get(`${this.neynarApiUrl}/user/fid`, {
                headers: {
                    'api_key': this.apiKey,
                    'x-wallet-id': this.walletId
                }
            });
            if (response.data?.fid) {
                return response.data.fid;
            }
            throw new Error('No FID returned from Neynar API');
        }
        catch (error) {
            console.error('[FarcasterService] Failed to claim FID:', error.message);
            throw new Error(`Failed to claim FID: ${error.message}`);
        }
    }
    /**
     * Step 2: Generate EIP-712 signature for account transfer
     */
    async generateSignature(fid, custodyAddress, deadline) {
        try {
            const publicClient = (0, viem_1.createPublicClient)({
                chain: chains_1.optimism,
                transport: (0, viem_1.http)(),
            });
            // Get nonce from ID Registry contract
            const nonce = await publicClient.readContract({
                address: hub_nodejs_1.ID_REGISTRY_ADDRESS,
                abi: hub_nodejs_1.idRegistryABI,
                functionName: 'nonces',
                args: [custodyAddress],
            });
            // Create signer from mnemonic
            const account = (0, accounts_1.mnemonicToAccount)(this.appMnemonic);
            const signer = new hub_nodejs_1.ViemLocalEip712Signer(account);
            // Sign the transfer
            const signature = await signer.signTransfer({
                fid: BigInt(fid),
                to: custodyAddress,
                nonce: nonce,
                deadline: deadline,
            });
            if (signature.isErr()) {
                throw new Error(`Failed to sign transfer: ${signature.error.message}`);
            }
            return (0, viem_1.bytesToHex)(signature.value);
        }
        catch (error) {
            console.error('[FarcasterService] Failed to generate signature:', error.message);
            throw new Error(`Failed to generate signature: ${error.message}`);
        }
    }
    /**
     * Step 3: Register the Farcaster account
     */
    async registerAccount(fid, custodyAddress, signature, deadline, fname) {
        try {
            const payload = {
                fid: fid,
                deadline: deadline.toString(),
                requested_user_custody_address: custodyAddress,
                signature: signature,
            };
            if (fname) {
                payload.fname = fname;
            }
            const response = await axios_1.default.post(`${this.neynarApiUrl}/user`, payload, {
                headers: {
                    'api_key': this.apiKey,
                    'x-wallet-id': this.walletId,
                    'Content-Type': 'application/json'
                }
            });
            if (response.data?.success) {
                const signer = response.data.signers?.[0] || response.data.signer;
                return {
                    fid: fid,
                    username: fname,
                    signerUuid: signer?.signer_uuid,
                    publicKey: signer?.public_key,
                    walletAddress: custodyAddress,
                    status: 'REGISTERED'
                };
            }
            throw new Error('Registration failed - no success response');
        }
        catch (error) {
            console.error('[FarcasterService] Failed to register account:', error.message);
            return {
                fid: fid,
                walletAddress: custodyAddress,
                status: 'ERROR',
                error: error.message
            };
        }
    }
    /**
     * Step 4: Create a managed signer for programmatic posting
     */
    async createSigner() {
        try {
            const response = await axios_1.default.post(`${this.neynarApiUrl}/signer`, {}, {
                headers: {
                    'api_key': this.apiKey,
                    'Content-Type': 'application/json'
                }
            });
            if (response.data?.signer_uuid && response.data?.public_key) {
                return {
                    signerUuid: response.data.signer_uuid,
                    publicKey: response.data.public_key,
                    status: 'PENDING'
                };
            }
            throw new Error('No signer data returned');
        }
        catch (error) {
            console.error('[FarcasterService] Failed to create signer:', error.message);
            throw new Error(`Failed to create signer: ${error.message}`);
        }
    }
    /**
     * Generate signed key request metadata signature for signer approval
     */
    async generateSignedKeyRequestMetadata(signerUuid, publicKey, deadline) {
        try {
            const account = (0, accounts_1.mnemonicToAccount)(this.appMnemonic);
            const signer = new hub_nodejs_1.ViemLocalEip712Signer(account);
            const signedKeyRequestMetadata = await signer.getSignedKeyRequestMetadata({
                requestFid: BigInt(this.appFid),
                key: (0, viem_1.hexToBytes)(publicKey),
                deadline: BigInt(deadline),
            });
            if (!signedKeyRequestMetadata.isOk()) {
                throw new Error('Failed to generate signed key request metadata');
            }
            return (0, viem_1.bytesToHex)(signedKeyRequestMetadata.value);
        }
        catch (error) {
            console.error('[FarcasterService] Failed to generate signed key request metadata:', error.message);
            throw new Error(`Failed to generate signed key request metadata: ${error.message}`);
        }
    }
    /**
     * Complete flow: Create a new Farcaster account programmatically
     */
    async createAccount(fname, createSigner = true) {
        try {
            // Step 1: Claim FID
            const fid = await this.claimFid();
            console.log(`[FarcasterService] Claimed FID: ${fid}`);
            // Generate a new Ethereum-compatible wallet for Farcaster
            // Farcaster uses Ethereum addresses on Optimism
            const privateKey = (0, accounts_1.generatePrivateKey)();
            const custodyAccount = (0, accounts_1.privateKeyToAccount)(privateKey);
            const custodyAddress = custodyAccount.address;
            // Generate deadline (1 hour from now)
            const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
            // Step 2: Generate signature
            const signature = await this.generateSignature(fid, custodyAddress, deadline);
            console.log(`[FarcasterService] Generated signature for FID ${fid}`);
            // Step 3: Register account
            const registeredAccount = await this.registerAccount(fid, custodyAddress, signature, deadline, fname);
            console.log(`[FarcasterService] Registered account for FID ${fid}`);
            // Step 4: Create managed signer (optional)
            if (createSigner && registeredAccount.status === 'REGISTERED') {
                try {
                    const signer = await this.createSigner();
                    const signerDeadline = Math.floor(Date.now() / 1000) + 86400; // 24 hours
                    const signerMetadata = await this.generateSignedKeyRequestMetadata(signer.signerUuid, signer.publicKey, signerDeadline);
                    registeredAccount.signerUuid = signer.signerUuid;
                    registeredAccount.publicKey = signer.publicKey;
                    registeredAccount.status = 'ACTIVE';
                    console.log(`[FarcasterService] Created signer for FID ${fid}`);
                }
                catch (signerError) {
                    console.warn(`[FarcasterService] Failed to create signer: ${signerError.message}`);
                    // Account is still registered, just without a signer
                }
            }
            return registeredAccount;
        }
        catch (error) {
            console.error('[FarcasterService] Failed to create account:', error.message);
            throw error;
        }
    }
    /**
     * Check if a username (fname) is available
     */
    async checkFnameAvailability(fname) {
        try {
            // Fname regex: /^[a-z0-9][a-z0-9-]{0,15}$/
            const fnameRegex = /^[a-z0-9][a-z0-9-]{0,15}$/;
            if (!fnameRegex.test(fname)) {
                return false;
            }
            // In a real implementation, you would check via Neynar API
            // For now, we'll return true (assuming available)
            // TODO: Implement actual fname availability check
            return true;
        }
        catch (error) {
            console.error('[FarcasterService] Failed to check fname availability:', error.message);
            return false;
        }
    }
    /**
     * Fetch user casts from Neynar API
     * @param fid Farcaster ID
     * @param limit Maximum number of casts to fetch (default 100, max 100)
     * @returns Array of cast objects
     */
    async fetchUserCasts(fid, limit = 100) {
        if (!this.apiKey) {
            throw new Error('Neynar API key required to fetch casts');
        }
        // Clamp limit to API maximum
        const clampedLimit = Math.min(Math.max(limit, 1), 100);
        try {
            const response = await axios_1.default.get(`${this.neynarApiUrl}/feed/user/casts`, {
                params: {
                    fid: fid,
                    limit: clampedLimit
                },
                headers: {
                    'api_key': this.apiKey,
                    'accept': 'application/json'
                }
            });
            // Neynar API returns casts in result.casts array
            const casts = response.data?.result?.casts || response.data?.casts || [];
            return casts.map((cast) => ({
                hash: cast.hash,
                text: cast.text || '',
                timestamp: cast.timestamp,
                author: {
                    fid: cast.author?.fid || fid,
                    username: cast.author?.username,
                    pfp_url: cast.author?.pfp_url
                },
                reactions: {
                    likes: cast.reactions?.likes?.length || 0,
                    recasts: cast.reactions?.recasts?.length || 0,
                    replies: cast.replies?.count || 0
                },
                embeds: cast.embeds || []
            }));
        }
        catch (error) {
            console.error('[FarcasterService] Failed to fetch user casts:', error.response?.data || error.message);
            throw new Error(`Failed to fetch casts: ${error.message}`);
        }
    }
}
exports.FarcasterService = FarcasterService;
