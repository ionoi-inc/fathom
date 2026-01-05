// import { useAccount, useBalance, useReadContract } from 'wagmi';
import { FATHOM_TOKEN_ADDRESS, BASE_CHAIN_ID } from '@/lib/constants';
import { erc20Abi } from 'viem';
import { base } from 'wagmi/chains';

/**
 * Uses wagmi for EVM token balance queries
 * DISABLED: Mocking return to prevent WagmiProviderNotFoundError
 */
export function useBaseTokenBalance() {
    /* WAGMI DISABLED
    const { address } = useAccount();
    
    // 1. Native ETH balance on Base
    const { data: ethBalance, isLoading: ethLoading } = useBalance({
        address,
        chainId: base.id,
    });

    // 2. FATHOM Token balance
    const { data: tokenBalance, isLoading: tokenLoading } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: address ? [address] : undefined,
        chainId: base.id,
        query: { enabled: !!address }
    });
    */

    return {
        balance: 0,
        ethBalance: 0,
        loading: false,
        formatted: '0'
    };
}
