import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { useEffect, useState, useCallback } from 'react';
import { PublicKey } from '@solana/web3.js';
import { getAssociatedTokenAddress, getAccount } from '@solana/spl-token';

// Babylon token mint address (to be set after deployment)
const BABYLON_TOKEN_MINT = process.env.NEXT_PUBLIC_BABYLON_TOKEN_MINT || '';

export function useTokenBalance(tokenMint?: string) {
    const { connection } = useConnection();
    const { publicKey } = useWallet();
    const [balance, setBalance] = useState<number>(0);
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const mintAddress = tokenMint || BABYLON_TOKEN_MINT;

    const fetchBalance = useCallback(async () => {
        if (!publicKey || !mintAddress) {
            setBalance(0);
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const tokenMintPubkey = new PublicKey(mintAddress);
            const tokenAccount = await getAssociatedTokenAddress(
                tokenMintPubkey,
                publicKey
            );

            try {
                const account = await getAccount(connection, tokenAccount);
                // Assuming 9 decimals (standard)
                const balanceValue = Number(account.amount) / 1e9;
                setBalance(balanceValue);
            } catch (err) {
                // Token account doesn't exist
                setBalance(0);
            }
        } catch (err: any) {
            console.error('[useTokenBalance] Error fetching balance:', err);
            setError(err.message);
            setBalance(0);
        } finally {
            setLoading(false);
        }
    }, [publicKey, connection, mintAddress]);

    useEffect(() => {
        fetchBalance();
    }, [fetchBalance]);

    return {
        balance,
        loading,
        error,
        refresh: fetchBalance,
    };
}

