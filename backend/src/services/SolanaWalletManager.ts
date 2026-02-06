
import { Connection, Keypair, PublicKey, Transaction, SystemProgram, LAMPORTS_PER_SOL, VersionedTransaction } from '@solana/web3.js';
import bs58 from 'bs58';
import dotenv from 'dotenv';
import path from 'path';
import fetch from 'cross-fetch';

// Load .env with explicit path (same pattern as other services)
dotenv.config({ path: path.join(__dirname, '../../.env') });

/**
 * Manages the Agent's Solana Wallet
 * - Handles signing and sending transactions
 * - Manages private key security (loaded from env)
 * - Interacts with Jupiter Aggregator for swaps
 */
export class SolanaWalletManager {
    private connection: Connection;
    private keypair: Keypair | null = null;
    private rpcUrl: string;

    constructor(rpcUrl: string, privateKey?: string) {
        this.rpcUrl = rpcUrl;
        this.connection = new Connection(rpcUrl, 'confirmed');
        this.initializeWallet(privateKey);
    }

    private initializeWallet(privateKeyString?: string) {
        try {
            if (!privateKeyString) {
                console.log("[SolanaWalletManager] No Private Key provided. Agent functionality limited to read-only.");
                return;
            }

            let secretKey: Uint8Array;
            if (privateKeyString.includes('[')) {
                // Array format [123, 45, ...]
                secretKey = Uint8Array.from(JSON.parse(privateKeyString));
            } else if (privateKeyString.startsWith('0x')) {
                // Hex format (0x...)
                const hex = privateKeyString.slice(2);
                secretKey = Uint8Array.from(Buffer.from(hex, 'hex'));
            } else {
                // Base58 format
                secretKey = bs58.decode(privateKeyString);
            }

            if (secretKey.length === 32) {
                this.keypair = Keypair.fromSeed(secretKey);
            } else {
                this.keypair = Keypair.fromSecretKey(secretKey);
            }
            // Wallet initialized
        } catch (error) {
            console.error("[SolanaWalletManager] Failed to initialize wallet:", error);
        }
    }

    public getPublicKey(): PublicKey | null {
        return this.keypair ? this.keypair.publicKey : null;
    }

    public async getBalance(): Promise<number> {
        if (!this.keypair) return 0;
        try {
            const balance = await this.connection.getBalance(this.keypair.publicKey);
            return balance / LAMPORTS_PER_SOL;
        } catch (error) {
            console.error("[SolanaWalletManager] Failed to get balance:", error);
            return 0;
        }
    }

    /**
     * swapToken: Execute a swap via Jupiter API
     * @param inputMint Source token mint (Use 'So11111111111111111111111111111111111111112' for SOL)
     * @param outputMint Destination token mint
     * @param amount Amount in smallest unit (lamports/atomic units)
     * @param slippageBps Slippage in basis points (e.g. 50 = 0.5%)
     */
    public async swapToken(inputMint: string, outputMint: string, amount: number, slippageBps: number = 100): Promise<string | null> {
        if (!this.keypair) throw new Error("Wallet not initialized");

        try {
            // 1. Get Quote
            const quoteUrl = `https://quote-api.jup.ag/v6/quote?inputMint=${inputMint}&outputMint=${outputMint}&amount=${amount}&slippageBps=${slippageBps}`;
            const quoteResponse = await fetch(quoteUrl);
            const quoteData = await quoteResponse.json();

            if (!quoteData || quoteData.error) {
                console.error("[SolanaWalletManager] Quote failed:", quoteData?.error);
                return null;
            }

            // 2. Get Serialized Transaction
            const swapResponse = await fetch('https://quote-api.jup.ag/v6/swap', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    quoteResponse: quoteData,
                    userPublicKey: this.keypair.publicKey.toString(),
                    wrapAndUnwrapSol: true
                })
            });

            const swapData = await swapResponse.json();
            if (!swapData || !swapData.swapTransaction) {
                console.error("[SolanaWalletManager] Swap construction failed");
                return null;
            }

            // 3. Desktop/Agent Sign & Send
            const swapTransactionBuf = Buffer.from(swapData.swapTransaction, 'base64');
            const transaction = VersionedTransaction.deserialize(swapTransactionBuf);

            transaction.sign([this.keypair]);

            const rawTransaction = transaction.serialize();
            const txid = await this.connection.sendRawTransaction(rawTransaction, {
                skipPreflight: true,
                maxRetries: 2
            });

            await this.connection.confirmTransaction(txid, 'confirmed');
            console.log(`[SolanaWalletManager] Swap executed: https://solscan.io/tx/${txid}`);

            return txid;

        } catch (error) {
            console.error("[SolanaWalletManager] Swap failed:", error);
            return null;
        }
    }

    /**
     * Builds a swap transaction via Jupiter API without signing/sending immediately.
     */
    public async buildSwapTransaction(quoteResponse: any, userPublicKey: string): Promise<string | null> {
        try {
            const swapResponse = await fetch('https://quote-api.jup.ag/v6/swap', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    quoteResponse: quoteResponse,
                    userPublicKey: userPublicKey,
                    wrapAndUnwrapSol: true
                })
            });

            const swapData = await swapResponse.json();
            if (!swapData || !swapData.swapTransaction) {
                console.error("[SolanaWalletManager] Swap construction failed");
                return null;
            }

            return swapData.swapTransaction;
        } catch (error) {
            console.error("[SolanaWalletManager] Build Swap failed:", error);
            return null;
        }
    }
}
