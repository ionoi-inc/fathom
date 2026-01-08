"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HeliusService = void 0;
const web3_js_1 = require("@solana/web3.js");
/**
 * Helius Service for Solana blockchain data
 * Provides efficient RPC access with enhanced APIs
 */
class HeliusService {
    connection;
    heliusApiKey;
    baseUrl;
    constructor() {
        this.heliusApiKey = process.env.HELIUS_API_KEY || '';
        if (!this.heliusApiKey) {
            console.warn('⚠️  HELIUS_API_KEY not set, using public RPC (slower, rate-limited)');
            this.baseUrl = 'https://api.mainnet-beta.solana.com';
        }
        else {
            this.baseUrl = `https://mainnet.helius-rpc.com/?api-key=${this.heliusApiKey}`;
        }
        this.connection = new web3_js_1.Connection(this.baseUrl, {
            commitment: 'confirmed',
            wsEndpoint: this.baseUrl.replace('https', 'wss')
        });
    }
    /**
     * Get token price data from Helius DAS API
     */
    async getTokenPrice(tokenMint) {
        try {
            // Helius doesn't provide price directly, use Jupiter as fallback
            const url = `https://api.jup.ag/price/v2?ids=${tokenMint}`;
            const response = await fetch(url);
            const data = await response.json();
            return data.data?.[tokenMint]?.price || null;
        }
        catch (error) {
            console.error('Error fetching token price:', error);
            return null;
        }
    }
    /**
     * Get wallet transactions for specific token
     * Uses enhanced Helius transaction API
     */
    async getWalletTokenTransactions(walletAddress, tokenMint, limit = 100) {
        try {
            if (!this.heliusApiKey) {
                // Fallback to standard RPC
                return this.getTransactionsFallback(walletAddress, limit);
            }
            // Use Helius enhanced transactions API
            const url = `https://api.helius.xyz/v0/addresses/${walletAddress}/transactions?api-key=${this.heliusApiKey}&type=SWAP&type=TRANSFER`;
            const response = await fetch(url);
            const transactions = await response.json();
            // Filter for specific token
            const tokenTransactions = transactions.filter((tx) => {
                return tx.tokenTransfers?.some((transfer) => transfer.mint === tokenMint);
            });
            return tokenTransactions.slice(0, limit);
        }
        catch (error) {
            console.error('Error fetching wallet transactions:', error);
            return [];
        }
    }
    /**
     * Fallback to standard Solana RPC for transaction fetching
     */
    async getTransactionsFallback(walletAddress, limit) {
        try {
            const pubkey = new web3_js_1.PublicKey(walletAddress);
            const signatures = await this.connection.getSignaturesForAddress(pubkey, { limit });
            const transactions = await Promise.all(signatures.map(sig => this.connection.getParsedTransaction(sig.signature, {
                maxSupportedTransactionVersion: 0
            })));
            return transactions.filter((tx) => tx !== null);
        }
        catch (error) {
            console.error('Error in fallback transaction fetch:', error);
            return [];
        }
    }
    /**
     * Get token account balance
     */
    async getTokenBalance(walletAddress, tokenMint) {
        try {
            const walletPubkey = new web3_js_1.PublicKey(walletAddress);
            const mintPubkey = new web3_js_1.PublicKey(tokenMint);
            const tokenAccounts = await this.connection.getParsedTokenAccountsByOwner(walletPubkey, { mint: mintPubkey });
            if (tokenAccounts.value.length === 0) {
                return 0;
            }
            const balance = tokenAccounts.value[0].account.data.parsed.info.tokenAmount.uiAmount;
            return balance || 0;
        }
        catch (error) {
            console.error('Error fetching token balance:', error);
            return 0;
        }
    }
    /**
     * Parse transaction for trading activity
     */
    parseTradeFromTransaction(tx) {
        try {
            // Extract relevant data from parsed transaction
            // This is simplified - production would have more complex parsing
            const tokenTransfers = tx.tokenTransfers || [];
            if (tokenTransfers.length === 0)
                return null;
            const transfer = tokenTransfers[0];
            const type = transfer.fromUserAccount ? 'sell' : 'buy';
            const amount = transfer.tokenAmount || 0;
            const timestamp = tx.timestamp || Date.now() / 1000;
            return {
                type,
                amount,
                price: 0, // Would calculate from swap data
                timestamp,
                signature: tx.signature || ''
            };
        }
        catch (error) {
            console.error('Error parsing transaction:', error);
            return null;
        }
    }
    /**
     * Get recent blockhash (useful for transaction building)
     */
    async getLatestBlockhash() {
        return this.connection.getLatestBlockhash('confirmed');
    }
    /**
     * Get slot height (for timestamp correlation)
     */
    async getSlot() {
        return this.connection.getSlot('confirmed');
    }
    /**
     * Health check
     */
    async isHealthy() {
        try {
            await this.connection.getSlot();
            return true;
        }
        catch (error) {
            return false;
        }
    }
}
exports.HeliusService = HeliusService;
