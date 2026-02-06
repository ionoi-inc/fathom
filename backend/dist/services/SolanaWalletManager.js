"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SolanaWalletManager = void 0;
const web3_js_1 = require("@solana/web3.js");
const bs58_1 = __importDefault(require("bs58"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
const cross_fetch_1 = __importDefault(require("cross-fetch"));
// Load .env with explicit path (same pattern as other services)
dotenv_1.default.config({ path: path_1.default.join(__dirname, '../../.env') });
/**
 * Manages the Agent's Solana Wallet
 * - Handles signing and sending transactions
 * - Manages private key security (loaded from env)
 * - Interacts with Jupiter Aggregator for swaps
 */
class SolanaWalletManager {
    connection;
    keypair = null;
    rpcUrl;
    constructor(rpcUrl, privateKey) {
        this.rpcUrl = rpcUrl;
        this.connection = new web3_js_1.Connection(rpcUrl, 'confirmed');
        this.initializeWallet(privateKey);
    }
    initializeWallet(privateKeyString) {
        try {
            if (!privateKeyString) {
                console.log("[SolanaWalletManager] No Private Key provided. Agent functionality limited to read-only.");
                return;
            }
            let secretKey;
            if (privateKeyString.includes('[')) {
                // Array format [123, 45, ...]
                secretKey = Uint8Array.from(JSON.parse(privateKeyString));
            }
            else if (privateKeyString.startsWith('0x')) {
                // Hex format (0x...)
                const hex = privateKeyString.slice(2);
                secretKey = Uint8Array.from(Buffer.from(hex, 'hex'));
            }
            else {
                // Base58 format
                secretKey = bs58_1.default.decode(privateKeyString);
            }
            if (secretKey.length === 32) {
                this.keypair = web3_js_1.Keypair.fromSeed(secretKey);
            }
            else {
                this.keypair = web3_js_1.Keypair.fromSecretKey(secretKey);
            }
            // Wallet initialized
        }
        catch (error) {
            console.error("[SolanaWalletManager] Failed to initialize wallet:", error);
        }
    }
    getPublicKey() {
        return this.keypair ? this.keypair.publicKey : null;
    }
    async getBalance() {
        if (!this.keypair)
            return 0;
        try {
            const balance = await this.connection.getBalance(this.keypair.publicKey);
            return balance / web3_js_1.LAMPORTS_PER_SOL;
        }
        catch (error) {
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
    async swapToken(inputMint, outputMint, amount, slippageBps = 100) {
        if (!this.keypair)
            throw new Error("Wallet not initialized");
        try {
            // 1. Get Quote
            const quoteUrl = `https://quote-api.jup.ag/v6/quote?inputMint=${inputMint}&outputMint=${outputMint}&amount=${amount}&slippageBps=${slippageBps}`;
            const quoteResponse = await (0, cross_fetch_1.default)(quoteUrl);
            const quoteData = await quoteResponse.json();
            if (!quoteData || quoteData.error) {
                console.error("[SolanaWalletManager] Quote failed:", quoteData?.error);
                return null;
            }
            // 2. Get Serialized Transaction
            const swapResponse = await (0, cross_fetch_1.default)('https://quote-api.jup.ag/v6/swap', {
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
            const transaction = web3_js_1.VersionedTransaction.deserialize(swapTransactionBuf);
            transaction.sign([this.keypair]);
            const rawTransaction = transaction.serialize();
            const txid = await this.connection.sendRawTransaction(rawTransaction, {
                skipPreflight: true,
                maxRetries: 2
            });
            await this.connection.confirmTransaction(txid, 'confirmed');
            console.log(`[SolanaWalletManager] Swap executed: https://solscan.io/tx/${txid}`);
            return txid;
        }
        catch (error) {
            console.error("[SolanaWalletManager] Swap failed:", error);
            return null;
        }
    }
    /**
     * Builds a swap transaction via Jupiter API without signing/sending immediately.
     */
    async buildSwapTransaction(quoteResponse, userPublicKey) {
        try {
            const swapResponse = await (0, cross_fetch_1.default)('https://quote-api.jup.ag/v6/swap', {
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
        }
        catch (error) {
            console.error("[SolanaWalletManager] Build Swap failed:", error);
            return null;
        }
    }
}
exports.SolanaWalletManager = SolanaWalletManager;
