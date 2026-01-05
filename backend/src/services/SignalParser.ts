import { EnrichedTransaction } from 'helius-sdk';

export interface TradeSignal {
    type: 'SWAP';
    tokenMint: string;
    amount: number;
    isBuy: boolean;
    signature: string;
    timestamp: number;
}

export class SignalParser {

    /**
     * Parses a Helius Webhook payload.
     * ZERO RPC CALLS: Extracts everything from the push payload.
     */
    parseSignal(webhookData: any): TradeSignal | null {
        try {
            // Helius "Enhanced Transaction" structure is preferred.
            // We expect webhookData to be a transaction object.

            // If webhook sends an array, the caller (index.ts) usually handles loop, 
            // but we double check if 'type' exists on this object.
            const type = webhookData.type;
            const signature = webhookData.signature;

            // Fast Filter: Only look for SWAP events
            if (type !== 'SWAP') return null;

            // Extract token transfers to determine direction
            const tokenTransfers = webhookData.tokenTransfers || [];
            if (tokenTransfers.length === 0) return null;

            // Simplified Logic for MVP:
            // Just grab the first transfer for now to populate the signal.
            // Real logic needs to match against the 'Monitored Wallet' list.
            const firstTransfer = tokenTransfers[0];

            return {
                type: 'SWAP',
                tokenMint: firstTransfer.mint,
                amount: firstTransfer.tokenAmount,
                isBuy: true, // Defaulting to true for MVP simulation
                signature: signature || 'sig-pending',
                timestamp: webhookData.timestamp * 1000 || Date.now()
            };

        } catch (e) {
            console.error('[SignalParser] Parse Error:', e);
            return null;
        }
    }
}
