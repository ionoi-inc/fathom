import axios from 'axios';
import { Keypair } from '@solana/web3.js';
import {
    ID_REGISTRY_ADDRESS,
    ViemLocalEip712Signer,
    idRegistryABI
} from '@farcaster/hub-nodejs';
import {
    bytesToHex,
    createPublicClient,
    http,
    hexToBytes,
} from 'viem';
import { mnemonicToAccount, generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { optimism } from 'viem/chains';
import { NeynarAPIClient, Configuration } from '@neynar/nodejs-sdk';

export interface FarcasterAccount {
    fid: number;
    username?: string;
    signerUuid?: string;
    publicKey?: string;
    walletAddress: string;
    status: 'PENDING' | 'REGISTERED' | 'ACTIVE' | 'ERROR';
    error?: string;
}

export interface FarcasterSigner {
    signerUuid: string;
    publicKey: string;
    status: 'APPROVED' | 'PENDING' | 'REJECTED';
    fid?: number;
}

export interface Cast {
    hash: string;
    text: string;
    timestamp: string;
    author: {
        fid: number;
        username?: string;
        pfp_url?: string;
    };
    reactions?: {
        likes?: number;
        recasts?: number;
        replies?: number;
    };
    embeds?: any[];
}

export class FarcasterService {
    private readonly neynarApiUrl = 'https://api.neynar.com/v2/farcaster';
    private readonly apiKey: string;
    private readonly walletId: string;
    private readonly appMnemonic: string;
    private readonly appFid: number;
    private readonly signerUuid: string; // For posting
    private neynarClient: NeynarAPIClient | null = null;

    constructor() {
        this.apiKey = process.env.NEYNAR_API_KEY || '';
        this.walletId = process.env.NEYNAR_WALLET_ID || '';
        this.appMnemonic = process.env.FARCASTER_APP_MNEMONIC || '';
        this.appFid = parseInt(process.env.FARCASTER_APP_FID || '0', 10);
        this.signerUuid = process.env.NEYNAR_SIGNER_UUID || ''; // New env var needed for managed signer

        if (!this.apiKey) {
            console.log('[FarcasterService] Farcaster API Key missing. Social features disabled.');
        } else {
            // Initialize Neynar SDK client
            const config = new Configuration({ apiKey: this.apiKey });
            this.neynarClient = new NeynarAPIClient(config);
        }
    }

    /**
     * Publish a cast using Neynar Managed Signer (via SDK)
     * @param text - Cast text content
     * @param signerUuid - Signer UUID (defaults to instance signer)
     * @param parentHash - Optional parent cast hash for quote casts/replies
     * @param embeds - Optional embeds array (URLs, images, miniapp links)
     */
    async publishCast(
        text: string,
        signerUuid: string = this.signerUuid,
        parentHash?: string,
        embeds?: string[]
    ): Promise<string> {
        if (!signerUuid) {
            throw new Error('Signer UUID required to publish casts');
        }

        if (!this.neynarClient) {
            throw new Error('Neynar client not initialized. Check NEYNAR_API_KEY.');
        }

        try {
            const castOptions: any = {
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
        } catch (error: any) {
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
    async publishQuoteCast(
        text: string,
        parentHash: string,
        signerUuid: string = this.signerUuid,
        includeMiniapp: boolean = true
    ): Promise<string> {
        const embeds: string[] = [];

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
    async claimFid(): Promise<number> {
        try {
            const response = await axios.get(`${this.neynarApiUrl}/user/fid`, {
                headers: {
                    'api_key': this.apiKey,
                    'x-wallet-id': this.walletId
                }
            });

            if (response.data?.fid) {
                return response.data.fid;
            }

            throw new Error('No FID returned from Neynar API');
        } catch (error: any) {
            console.error('[FarcasterService] Failed to claim FID:', error.message);
            throw new Error(`Failed to claim FID: ${error.message}`);
        }
    }

    /**
     * Step 2: Generate EIP-712 signature for account transfer
     */
    async generateSignature(
        fid: number,
        custodyAddress: string,
        deadline: bigint
    ): Promise<string> {
        try {
            const publicClient = createPublicClient({
                chain: optimism,
                transport: http(),
            });

            // Get nonce from ID Registry contract
            const nonce = await publicClient.readContract({
                address: ID_REGISTRY_ADDRESS,
                abi: idRegistryABI,
                functionName: 'nonces',
                args: [custodyAddress as `0x${string}`],
            });

            // Create signer from mnemonic
            const account = mnemonicToAccount(this.appMnemonic);
            const signer = new ViemLocalEip712Signer(account);

            // Sign the transfer
            const signature = await signer.signTransfer({
                fid: BigInt(fid),
                to: custodyAddress as `0x${string}`,
                nonce: nonce,
                deadline: deadline,
            });

            if (signature.isErr()) {
                throw new Error(`Failed to sign transfer: ${signature.error.message}`);
            }

            return bytesToHex(signature.value);
        } catch (error: any) {
            console.error('[FarcasterService] Failed to generate signature:', error.message);
            throw new Error(`Failed to generate signature: ${error.message}`);
        }
    }

    /**
     * Step 3: Register the Farcaster account
     */
    async registerAccount(
        fid: number,
        custodyAddress: string,
        signature: string,
        deadline: bigint,
        fname?: string
    ): Promise<FarcasterAccount> {
        try {
            const payload: any = {
                fid: fid,
                deadline: deadline.toString(),
                requested_user_custody_address: custodyAddress,
                signature: signature,
            };

            if (fname) {
                payload.fname = fname;
            }

            const response = await axios.post(
                `${this.neynarApiUrl}/user`,
                payload,
                {
                    headers: {
                        'api_key': this.apiKey,
                        'x-wallet-id': this.walletId,
                        'Content-Type': 'application/json'
                    }
                }
            );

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
        } catch (error: any) {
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
    async createSigner(): Promise<FarcasterSigner> {
        try {
            const response = await axios.post(
                `${this.neynarApiUrl}/signer`,
                {},
                {
                    headers: {
                        'api_key': this.apiKey,
                        'Content-Type': 'application/json'
                    }
                }
            );

            if (response.data?.signer_uuid && response.data?.public_key) {
                return {
                    signerUuid: response.data.signer_uuid,
                    publicKey: response.data.public_key,
                    status: 'PENDING'
                };
            }

            throw new Error('No signer data returned');
        } catch (error: any) {
            console.error('[FarcasterService] Failed to create signer:', error.message);
            throw new Error(`Failed to create signer: ${error.message}`);
        }
    }

    /**
     * Generate signed key request metadata signature for signer approval
     */
    async generateSignedKeyRequestMetadata(
        signerUuid: string,
        publicKey: string,
        deadline: number
    ): Promise<string> {
        try {
            const account = mnemonicToAccount(this.appMnemonic);
            const signer = new ViemLocalEip712Signer(account);

            const signedKeyRequestMetadata = await signer.getSignedKeyRequestMetadata({
                requestFid: BigInt(this.appFid),
                key: hexToBytes(publicKey as `0x${string}`),
                deadline: BigInt(deadline),
            });

            if (!signedKeyRequestMetadata.isOk()) {
                throw new Error('Failed to generate signed key request metadata');
            }

            return bytesToHex(signedKeyRequestMetadata.value);
        } catch (error: any) {
            console.error('[FarcasterService] Failed to generate signed key request metadata:', error.message);
            throw new Error(`Failed to generate signed key request metadata: ${error.message}`);
        }
    }

    /**
     * Complete flow: Create a new Farcaster account programmatically
     */
    async createAccount(fname?: string, createSigner: boolean = true): Promise<FarcasterAccount> {
        try {
            // Step 1: Claim FID
            const fid = await this.claimFid();
            console.log(`[FarcasterService] Claimed FID: ${fid}`);

            // Generate a new Ethereum-compatible wallet for Farcaster
            // Farcaster uses Ethereum addresses on Optimism
            const privateKey = generatePrivateKey();
            const custodyAccount = privateKeyToAccount(privateKey);
            const custodyAddress = custodyAccount.address as `0x${string}`;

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
                    const signerMetadata = await this.generateSignedKeyRequestMetadata(
                        signer.signerUuid,
                        signer.publicKey,
                        signerDeadline
                    );

                    registeredAccount.signerUuid = signer.signerUuid;
                    registeredAccount.publicKey = signer.publicKey;
                    registeredAccount.status = 'ACTIVE';
                    console.log(`[FarcasterService] Created signer for FID ${fid}`);
                } catch (signerError: any) {
                    console.warn(`[FarcasterService] Failed to create signer: ${signerError.message}`);
                    // Account is still registered, just without a signer
                }
            }

            return registeredAccount;
        } catch (error: any) {
            console.error('[FarcasterService] Failed to create account:', error.message);
            throw error;
        }
    }

    /**
     * Check if a username (fname) is available
     */
    async checkFnameAvailability(fname: string): Promise<boolean> {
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
        } catch (error: any) {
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
    async fetchUserCasts(fid: number, limit: number = 100): Promise<Cast[]> {
        if (!this.apiKey) {
            throw new Error('Neynar API key required to fetch casts');
        }

        // Clamp limit to API maximum
        const clampedLimit = Math.min(Math.max(limit, 1), 100);

        try {
            const response = await axios.get(
                `${this.neynarApiUrl}/feed/user/casts`,
                {
                    params: {
                        fid: fid,
                        limit: clampedLimit
                    },
                    headers: {
                        'api_key': this.apiKey,
                        'accept': 'application/json'
                    }
                }
            );

            // Neynar API returns casts in result.casts array
            const casts = response.data?.result?.casts || response.data?.casts || [];

            return casts.map((cast: any) => ({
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
        } catch (error: any) {
            console.error('[FarcasterService] Failed to fetch user casts:', error.response?.data || error.message);
            throw new Error(`Failed to fetch casts: ${error.message}`);
        }
    }
}

