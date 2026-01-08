import { useAccount, useReadContract } from 'wagmi';
import { erc721Abi } from 'viem';
import { NFT_CONTRACT_ADDRESS } from '@/lib/constants';
import { base } from 'wagmi/chains';

/**
 * Hook to check if the connected wallet owns a Fathom NFT
 *
 * @returns {object} NFT ownership status and metadata
 * @returns {boolean} ownsNFT - True if wallet owns at least one NFT
 * @returns {bigint | undefined} balance - Number of NFTs owned
 * @returns {boolean} isLoading - True while checking ownership
 * @returns {boolean} isConnected - True if wallet is connected
 * @returns {boolean} isCorrectChain - True if on Base mainnet
 */
export function useNFTOwnership() {
    const { address, isConnected, chain } = useAccount();
    const isCorrectChain = chain?.id === 8453 || chain?.id === base.id;

    // Check NFT ownership
    const { data: nftBalance, isLoading, error } = useReadContract({
        address: NFT_CONTRACT_ADDRESS as `0x${string}`,
        abi: erc721Abi,
        functionName: 'balanceOf',
        args: address ? [address] : undefined,
        query: {
            enabled: !!address && isCorrectChain,
            // Refresh every 30 seconds to catch new mints
            refetchInterval: 30000,
        }
    });

    const ownsNFT = nftBalance !== undefined && (nftBalance as bigint) > BigInt(0);

    return {
        ownsNFT,
        balance: nftBalance as bigint | undefined,
        isLoading,
        isConnected,
        isCorrectChain,
        address,
        error,
        // Helper to check if user can access gated features
        canAccess: isConnected && isCorrectChain && ownsNFT,
        // Helper for showing appropriate messages
        blockReason: !isConnected
            ? 'NOT_CONNECTED'
            : !isCorrectChain
                ? 'WRONG_CHAIN'
                : !ownsNFT
                    ? 'NO_NFT'
                    : null,
    };
}
