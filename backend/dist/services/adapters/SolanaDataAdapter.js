"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SolanaDataAdapter = void 0;
const web3_js_1 = require("@solana/web3.js");
const axios_1 = __importDefault(require("axios"));
class SolanaDataAdapter {
    connection;
    constructor(rpcUrl) {
        this.connection = new web3_js_1.Connection(rpcUrl);
    }
    async getTokenPrice(mintAddress) {
        try {
            // Using Jupiter Price API as a robust free source
            const response = await axios_1.default.get(`https://price.jup.ag/v4/price?ids=${mintAddress}`);
            const data = response.data.data[mintAddress];
            if (data) {
                return {
                    price: data.price,
                    symbol: data.mintSymbol || 'UNKNOWN',
                    supply: 0 // Fetching supply requires standard RPC call if needed
                };
            }
            return null;
        }
        catch (error) {
            console.error(`[SolanaDataAdapter] Failed to fetch price for ${mintAddress}:`, error);
            return null;
        }
    }
    async getTokenSupply(mintAddress) {
        try {
            const info = await this.connection.getTokenSupply(new web3_js_1.PublicKey(mintAddress));
            return info.value.uiAmount || 0;
        }
        catch (error) {
            return 0;
        }
    }
}
exports.SolanaDataAdapter = SolanaDataAdapter;
