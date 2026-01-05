
import { Connection, PublicKey } from '@solana/web3.js';
import axios from 'axios';

export interface TokenPrice {
    price: number;
    symbol: string;
    supply: number;
}

export class SolanaDataAdapter {
    private connection: Connection;

    constructor(rpcUrl: string) {
        this.connection = new Connection(rpcUrl);
    }

    async getTokenPrice(mintAddress: string): Promise<TokenPrice | null> {
        try {
            // Using Jupiter Price API as a robust free source
            const response = await axios.get(`https://price.jup.ag/v4/price?ids=${mintAddress}`);
            const data = response.data.data[mintAddress];

            if (data) {
                return {
                    price: data.price,
                    symbol: data.mintSymbol || 'UNKNOWN',
                    supply: 0 // Fetching supply requires standard RPC call if needed
                };
            }
            return null;
        } catch (error) {
            console.error(`[SolanaDataAdapter] Failed to fetch price for ${mintAddress}:`, error);
            return null;
        }
    }

    async getTokenSupply(mintAddress: string): Promise<number> {
        try {
            const info = await this.connection.getTokenSupply(new PublicKey(mintAddress));
            return info.value.uiAmount || 0;
        } catch (error) {
            return 0;
        }
    }
}
