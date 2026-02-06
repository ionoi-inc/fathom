import { ethers } from 'ethers';
import * as fs from 'fs';
import * as path from 'path';

/**
 * TelegramWalletService - Links Telegram users to EVM wallets
 * 
 * Flow:
 * 1. User sends /linkwallet
 * 2. Bot generates nonce and asks user to sign
 * 3. User signs message with wallet and sends signature
 * 4. Bot verifies signature and stores mapping
 */

interface WalletLink {
    telegramUserId: number;
    walletAddress: string;
    verifiedAt: Date;
    signature: string;
}

interface PendingVerification {
    telegramUserId: number;
    nonce: string;
    createdAt: number;
    expiresAt: number;
}

const DATA_DIR = path.join(process.cwd(), 'data', 'telegram-wallets');
const LINKS_FILE = path.join(DATA_DIR, 'wallet-links.json');
const PENDING_FILE = path.join(DATA_DIR, 'pending-verifications.json');

// Ensure directory exists
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

export class TelegramWalletService {
    private walletLinks: Map<number, WalletLink> = new Map(); // telegramUserId -> WalletLink
    private addressToUser: Map<string, number> = new Map(); // walletAddress -> telegramUserId
    private pendingVerifications: Map<number, PendingVerification> = new Map();
    private readonly VERIFICATION_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes

    constructor() {
        this.loadWalletLinks();
        console.log(`[TelegramWalletService] Loaded ${this.walletLinks.size} wallet links`);
    }

    /**
     * Generate a verification challenge for a user
     */
    generateChallenge(telegramUserId: number): string {
        const nonce = this.generateNonce();
        const message = `Link your wallet to Fathom Telegram\n\nSign this message to verify ownership:\nFATHOM-TG-${nonce}\n\nUser ID: ${telegramUserId}\nTimestamp: ${Date.now()}`;

        // Store pending verification
        this.pendingVerifications.set(telegramUserId, {
            telegramUserId,
            nonce,
            createdAt: Date.now(),
            expiresAt: Date.now() + this.VERIFICATION_EXPIRY_MS
        });

        this.savePendingVerifications();

        return message;
    }

    /**
     * Verify a signature and link the wallet
     */
    async verifyAndLink(telegramUserId: number, signature: string): Promise<{ success: boolean; walletAddress?: string; error?: string }> {
        const pending = this.pendingVerifications.get(telegramUserId);

        if (!pending) {
            return { success: false, error: 'No pending verification. Use /linkwallet to start.' };
        }

        if (Date.now() > pending.expiresAt) {
            this.pendingVerifications.delete(telegramUserId);
            this.savePendingVerifications();
            return { success: false, error: 'Verification expired. Use /linkwallet to try again.' };
        }

        try {
            // Reconstruct the message that was signed
            const message = `Link your wallet to Fathom Telegram\n\nSign this message to verify ownership:\nFATHOM-TG-${pending.nonce}\n\nUser ID: ${telegramUserId}\nTimestamp: ${pending.createdAt}`;

            // Recover signer address from signature
            const recoveredAddress = ethers.verifyMessage(message, signature);

            if (!recoveredAddress) {
                return { success: false, error: 'Invalid signature.' };
            }

            // Normalize address
            const walletAddress = ethers.getAddress(recoveredAddress);

            // Check if this wallet is already linked to another user
            const existingUser = this.addressToUser.get(walletAddress.toLowerCase());
            if (existingUser && existingUser !== telegramUserId) {
                return { success: false, error: 'This wallet is already linked to another Telegram account.' };
            }

            // Save the link
            const link: WalletLink = {
                telegramUserId,
                walletAddress,
                verifiedAt: new Date(),
                signature
            };

            this.walletLinks.set(telegramUserId, link);
            this.addressToUser.set(walletAddress.toLowerCase(), telegramUserId);
            this.pendingVerifications.delete(telegramUserId);

            this.saveWalletLinks();
            this.savePendingVerifications();

            console.log(`[TelegramWalletService] Linked wallet ${walletAddress} to Telegram user ${telegramUserId}`);

            return { success: true, walletAddress };
        } catch (error: any) {
            console.error('[TelegramWalletService] Verification error:', error);
            return { success: false, error: `Verification failed: ${error.message}` };
        }
    }

    /**
     * Get wallet address for a Telegram user
     */
    getWalletForUser(telegramUserId: number): string | null {
        const link = this.walletLinks.get(telegramUserId);
        return link?.walletAddress || null;
    }

    /**
     * Get Telegram user ID for a wallet address
     */
    getUserForWallet(walletAddress: string): number | null {
        return this.addressToUser.get(walletAddress.toLowerCase()) || null;
    }

    /**
     * Check if a user has a linked wallet
     */
    hasLinkedWallet(telegramUserId: number): boolean {
        return this.walletLinks.has(telegramUserId);
    }

    /**
     * Unlink a wallet from a user
     */
    unlinkWallet(telegramUserId: number): boolean {
        const link = this.walletLinks.get(telegramUserId);
        if (!link) return false;

        this.addressToUser.delete(link.walletAddress.toLowerCase());
        this.walletLinks.delete(telegramUserId);
        this.saveWalletLinks();

        console.log(`[TelegramWalletService] Unlinked wallet from Telegram user ${telegramUserId}`);
        return true;
    }

    /**
     * Generate a random nonce
     */
    private generateNonce(): string {
        return ethers.hexlify(ethers.randomBytes(16)).slice(2);
    }

    /**
     * Load wallet links from disk
     */
    private loadWalletLinks(): void {
        try {
            if (fs.existsSync(LINKS_FILE)) {
                const data = JSON.parse(fs.readFileSync(LINKS_FILE, 'utf-8'));
                for (const link of data.links || []) {
                    this.walletLinks.set(link.telegramUserId, {
                        ...link,
                        verifiedAt: new Date(link.verifiedAt)
                    });
                    this.addressToUser.set(link.walletAddress.toLowerCase(), link.telegramUserId);
                }
            }
        } catch (error: any) {
            console.error('[TelegramWalletService] Error loading wallet links:', error.message);
        }
    }

    /**
     * Save wallet links to disk
     */
    private saveWalletLinks(): void {
        try {
            const data = {
                links: Array.from(this.walletLinks.values()).map(link => ({
                    ...link,
                    verifiedAt: link.verifiedAt.toISOString()
                }))
            };
            fs.writeFileSync(LINKS_FILE, JSON.stringify(data, null, 2));
        } catch (error: any) {
            console.error('[TelegramWalletService] Error saving wallet links:', error.message);
        }
    }

    /**
     * Save pending verifications to disk
     */
    private savePendingVerifications(): void {
        try {
            const data = {
                pending: Array.from(this.pendingVerifications.values())
            };
            fs.writeFileSync(PENDING_FILE, JSON.stringify(data, null, 2));
        } catch (error: any) {
            console.error('[TelegramWalletService] Error saving pending verifications:', error.message);
        }
    }

    /**
     * Get statistics
     */
    getStats(): { totalLinks: number; pendingVerifications: number } {
        return {
            totalLinks: this.walletLinks.size,
            pendingVerifications: this.pendingVerifications.size
        };
    }
}

// Singleton instance
let telegramWalletServiceInstance: TelegramWalletService | null = null;

export function getTelegramWalletService(): TelegramWalletService {
    if (!telegramWalletServiceInstance) {
        telegramWalletServiceInstance = new TelegramWalletService();
    }
    return telegramWalletServiceInstance;
}
