import { createPublicClient, createWalletClient, http, PrivateKeyAccount } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { base } from 'viem/chains';
import dotenv from 'dotenv';
import path from 'path';

// Load .env
dotenv.config({ path: path.join(__dirname, '../../../.env') });

export class EVMWalletManager {
    private static instance: EVMWalletManager;
    public publicClient: any;
    public walletClient: any;
    public account: PrivateKeyAccount | null = null;

    private constructor() {
        // Initialize Clients
        const rpcUrl = process.env.BASE_RPC_URL || 'https://mainnet.base.org';

        this.publicClient = createPublicClient({
            chain: base,
            transport: http(rpcUrl)
        });

        // Initialize Wallet if PK exists (Prioritize ABYSS/Hunter for Execution)
        const pk = process.env.ABYSS_EVM_PRIVATE_KEY;
        if (pk) {
            // Ensure 0x prefix
            const formattedPk = pk.startsWith('0x') ? pk : `0x${pk}`;
            this.account = privateKeyToAccount(formattedPk as `0x${string}`);

            this.walletClient = createWalletClient({
                account: this.account,
                chain: base,
                transport: http(rpcUrl)
            });
            console.log(`[EVM] Wallet Initialized: ${this.account.address}`);
        } else {
            console.warn("[EVM] No EVM_PRIVATE_KEY found. Read-only mode.");
        }
    }

    public static getInstance(): EVMWalletManager {
        if (!EVMWalletManager.instance) {
            EVMWalletManager.instance = new EVMWalletManager();
        }
        return EVMWalletManager.instance;
    }

    public getAddress(): string | null {
        return this.account?.address || null;
    }
}
