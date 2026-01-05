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

export class FarcasterService {
    private readonly neynarApiUrl = 'https://api.neynar.com/v2/farcaster';
    private readonly apiKey: string;
    private readonly walletId: string;
    private readonly appMnemonic: string;
    private readonly appFid: number;
    private readonly signerUuid: string; // For posting

    constructor() {
        this.apiKey = process.env.NEYNAR_API_KEY || '';
        this.walletId = process.env.NEYNAR_WALLET_ID || '';
        this.appMnemonic = process.env.FARCASTER_APP_MNEMONIC || '';
        this.appFid = parseInt(process.env.FARCASTER_APP_FID || '0', 10);
        this.signerUuid = process.env.NEYNAR_SIGNER_UUID || ''; // New env var needed for managed signer

        if (!this.apiKey) {
            console.log('[FarcasterService] Farcaster API Key missing. Social features disabled.');
        }
    }

    /**
     * Publish a cast using Neynar Managed Signer
     */
    async publishCast(text: string, signerUuid: string = this.signerUuid): Promise<string> {
        if (!signerUuid) {
            throw new Error('Signer UUID required to publish casts');
        }

        try {
            const response = await axios.post(
                `${this.neynarApiUrl}/cast`,
                {
                    signer_uuid: signerUuid,
                    text: text
                },
                {
                    headers: {
                        'api_key': this.apiKey,
                        'Content-Type': 'application/json'
                    }
                }
            );

            if (response.data?.cast?.hash) {
                return response.data.cast.hash;
            }

            throw new Error('No hash returned from cast publication');
        } catch (error: any) {
            console.error('[FarcasterService] Failed to publish cast:', error.response?.data || error.message);
            throw new Error(`Failed to publish cast: ${error.message}`);
        }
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
}

