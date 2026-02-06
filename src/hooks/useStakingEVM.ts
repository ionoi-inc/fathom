import { useAccount, useReadContract, useWriteContract, usePublicClient, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits, formatUnits, type Abi } from 'viem';
import { FATHOM_TOKEN_ADDRESS, FATHOM_STAKING_ADDRESS } from '@/lib/constants';
import stakingAbiJson from '@/lib/abi/FathomStaking.json';
import { erc20Abi } from 'viem';
import { useState, useCallback, useEffect } from 'react';
import { base } from 'wagmi/chains';

// Helper function to verify quest completion
const verifyQuestCompletion = async (txHash: string, walletAddress: string, questType: 'STAKE_TOKENS' | 'CLAIM_REWARDS', fid?: number) => {
    try {
        const response = await fetch('/api/quests/staking/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                txHash,
                walletAddress,
                questType,
                fid,
            }),
        });

        if (!response.ok) {
            const data = await response.json();
            // Don't throw error if already verified - that's fine
            if (response.status === 409 && data.alreadyClaimed) {
                console.log(`[useStakingEVM] Quest ${questType} already verified`);
                return;
            }
            console.warn(`[useStakingEVM] Failed to verify quest ${questType}:`, data.error);
            return;
        }

        const data = await response.json();
        console.log(`[useStakingEVM] ✅ Quest ${questType} verified successfully!`);
        return data;
    } catch (error) {
        console.warn(`[useStakingEVM] Error verifying quest ${questType}:`, error);
        // Don't throw - quest verification failure shouldn't break the app
    }
};

// Type assertion for ABI
const stakingAbi = stakingAbiJson as Abi;

// To be updated after deployment
export const STAKING_CONTRACT_ADDRESS = FATHOM_STAKING_ADDRESS;

// Validate address is set and valid
const isValidAddress = (addr: string): addr is `0x${string}` => {
    return !!addr && addr.startsWith('0x') && addr.length === 42;
};

export interface StakingPosition {
    index: number;
    amount: string;
    lockPeriod: number;
    unlockTime: number;
    multiplier: number;
    weightedAmount: string;
    pendingRewards: string;
}

export function useStakingEVM(fid?: number) {
    const { address, isConnected } = useAccount();
    const publicClient = usePublicClient({ chainId: base.id });
    const [positions, setPositions] = useState<StakingPosition[]>([]);
    const [loading, setLoading] = useState(false);

    // Contract Reads
    const isStakingEnabled = isValidAddress(STAKING_CONTRACT_ADDRESS);

    const { data: totalStaked } = useReadContract({
        address: STAKING_CONTRACT_ADDRESS as `0x${string}`,
        abi: stakingAbi,
        functionName: 'totalStaked',
        args: [address],
        chainId: base.id,
        query: { enabled: !!address && isStakingEnabled }
    });

    const { data: stakeCount } = useReadContract({
        address: STAKING_CONTRACT_ADDRESS as `0x${string}`,
        abi: stakingAbi,
        functionName: 'getStakeCount',
        args: [address],
        chainId: base.id,
        query: { enabled: !!address && isStakingEnabled }
    });

    const { data: totalPending, refetch: refetchTotalPending } = useReadContract({
        address: STAKING_CONTRACT_ADDRESS as `0x${string}`,
        abi: stakingAbi,
        functionName: 'totalPendingFees',
        args: [address],
        chainId: base.id,
        query: {
            enabled: !!address && isStakingEnabled,
            refetchInterval: 30000 // Refetch every 30 seconds to catch new distributions
        }
    });

    // Get wallet FATHOM balance
    const { data: walletBalance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: address ? [address] : undefined,
        chainId: base.id,
        query: { enabled: !!address && isStakingEnabled }
    });

    const { data: allowance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'allowance',
        args: address && isStakingEnabled ? [address, STAKING_CONTRACT_ADDRESS as `0x${string}`] : undefined,
        chainId: base.id,
        query: { enabled: !!address && isStakingEnabled }
    });

    // Get total weighted stake (for global TVL calculation)
    const { data: totalWeightedStake } = useReadContract({
        address: STAKING_CONTRACT_ADDRESS as `0x${string}`,
        abi: stakingAbi,
        functionName: 'totalWeightedStake',
        chainId: base.id,
        query: { enabled: isStakingEnabled }
    });

    // Get lock period constants from contract
    const { data: LOCK_1_DAY } = useReadContract({
        address: STAKING_CONTRACT_ADDRESS as `0x${string}`,
        abi: stakingAbi,
        functionName: 'LOCK_1_DAY',
        chainId: base.id,
        query: { enabled: isStakingEnabled }
    });

    const { data: LOCK_3_DAYS } = useReadContract({
        address: STAKING_CONTRACT_ADDRESS as `0x${string}`,
        abi: stakingAbi,
        functionName: 'LOCK_3_DAYS',
        chainId: base.id,
        query: { enabled: isStakingEnabled }
    });

    const { data: LOCK_7_DAYS } = useReadContract({
        address: STAKING_CONTRACT_ADDRESS as `0x${string}`,
        abi: stakingAbi,
        functionName: 'LOCK_7_DAYS',
        chainId: base.id,
        query: { enabled: isStakingEnabled }
    });

    const { data: LOCK_14_DAYS } = useReadContract({
        address: STAKING_CONTRACT_ADDRESS as `0x${string}`,
        abi: stakingAbi,
        functionName: 'LOCK_14_DAYS',
        chainId: base.id,
        query: { enabled: isStakingEnabled }
    });

    const { data: LOCK_30_DAYS } = useReadContract({
        address: STAKING_CONTRACT_ADDRESS as `0x${string}`,
        abi: stakingAbi,
        functionName: 'LOCK_30_DAYS',
        chainId: base.id,
        query: { enabled: isStakingEnabled }
    });

    // Contract Writes
    const { writeContractAsync } = useWriteContract();

    // Rate limit cooldown tracking
    const [rateLimitCooldown, setRateLimitCooldown] = useState<number>(0);
    const [isRateLimited, setIsRateLimited] = useState(false);

    // Helper to detect rate limit errors
    const isRateLimitError = (err: any): boolean => {
        const errorStr = err?.message || err?.toString() || '';
        return (
            errorStr.includes('429') ||
            errorStr.includes('rate limit') ||
            errorStr.includes('Too Many Requests') ||
            errorStr.includes('over rate limit') ||
            err?.status === 429 ||
            err?.code === -32016
        );
    };

    const fetchPositions = useCallback(async () => {
        if (!address || !stakeCount || !isStakingEnabled || !publicClient) {
            setPositions([]);
            return;
        }

        // Don't fetch if we're in cooldown
        const inCooldown = rateLimitCooldown > 0 && Date.now() < rateLimitCooldown;
        if (inCooldown) {
            console.log('[useStakingEVM] Skipping fetch - rate limit cooldown active');
            return;
        }

        setLoading(true);
        setIsRateLimited(false);

        try {
            const count = Number(stakeCount);
            if (count === 0) {
                setPositions([]);
                setLoading(false);
                return;
            }

            // Use multicall to batch all requests into a single RPC call
            const contracts = Array.from({ length: count }, (_, i) => ({
                address: STAKING_CONTRACT_ADDRESS as `0x${string}`,
                abi: stakingAbi,
                functionName: 'getStake' as const,
                args: [address, BigInt(i)] as const,
            }));

            // Single multicall instead of individual calls
            const results = await publicClient.multicall({
                contracts,
                multicallAddress: '0xca11bde05977b3631167028862be2a173976ca11', // Base multicall3
            });

            const newPositions: StakingPosition[] = [];

            for (let i = 0; i < results.length; i++) {
                const result = results[i];
                if (result.status === 'success' && result.result) {
                    const [amount, lockPeriod, unlockTime, multiplier, weightedAmount, pendingRewards] = result.result as [bigint, bigint, bigint, bigint, bigint, bigint];

                    newPositions.push({
                        index: i,
                        amount: formatUnits(amount, 18),
                        lockPeriod: Number(lockPeriod),
                        unlockTime: Number(unlockTime) * 1000,
                        multiplier: Number(multiplier),
                        weightedAmount: formatUnits(weightedAmount, 18),
                        pendingRewards: formatUnits(pendingRewards, 18)
                    });
                } else if (result.status === 'failure') {
                    console.warn(`[useStakingEVM] Failed to fetch stake ${i}:`, result.error);
                }
            }

            setPositions(newPositions);
        } catch (err: any) {
            // Check if it's a rate limit error
            if (isRateLimitError(err)) {
                console.warn('[useStakingEVM] Rate limited - entering cooldown period');
                setIsRateLimited(true);
                // Set cooldown for 60 seconds (don't retry for 1 minute)
                setRateLimitCooldown(Date.now() + 60000);
                // Don't clear positions, keep what we have
            } else {
                console.error('[useStakingEVM] Error fetching positions:', err);
            }
        } finally {
            setLoading(false);
        }
    }, [address, stakeCount, publicClient, isStakingEnabled, rateLimitCooldown]);

    // Track last fetched stakeCount and timestamp to avoid unnecessary refetches
    const [lastFetchedStakeCount, setLastFetchedStakeCount] = useState<number | null>(null);
    const [lastFetchTime, setLastFetchTime] = useState<number>(0);

    // Auto-fetch positions with smart rate limiting
    useEffect(() => {
        const stakeCountNum = stakeCount ? Number(stakeCount) : 0;

        if (!address || !stakeCount || stakeCountNum === 0) {
            setPositions([]);
            return;
        }

        // Don't fetch if in cooldown
        const inCooldown = rateLimitCooldown > 0 && Date.now() < rateLimitCooldown;
        if (inCooldown) {
            return;
        }

        // Only fetch if:
        // 1. stakeCount changed (new stake added/removed)
        // 2. OR it's been more than 30 seconds since last fetch (periodic refresh)
        const now = Date.now();
        const shouldFetch =
            stakeCountNum !== lastFetchedStakeCount ||
            (now - lastFetchTime > 30000 && lastFetchTime > 0);

        if (shouldFetch) {
            // Add a small delay to batch with other effects
            const timer = setTimeout(() => {
                fetchPositions().then(() => {
                    setLastFetchedStakeCount(stakeCountNum);
                    setLastFetchTime(Date.now());
                }).catch(() => {
                    // Error already handled in fetchPositions
                });
            }, 500);
            return () => clearTimeout(timer);
        }
    }, [address, stakeCount, lastFetchedStakeCount, lastFetchTime, fetchPositions, rateLimitCooldown]);

    // Clear cooldown after it expires
    useEffect(() => {
        if (rateLimitCooldown > 0) {
            const inCooldown = Date.now() < rateLimitCooldown;
            if (!inCooldown) {
                setIsRateLimited(false);
                setRateLimitCooldown(0);
                // Trigger a fetch once cooldown expires
                if (address && stakeCount) {
                    setTimeout(() => fetchPositions(), 1000);
                }
            }
        }
    }, [rateLimitCooldown, address, stakeCount, fetchPositions]);

    const approve = async (amount: string) => {
        if (!address) throw new Error('Wallet not connected');
        if (!isStakingEnabled) throw new Error('Staking contract address not configured');

        // Approve maximum uint256 value to avoid repeated approvals
        // This is the standard "infinite approval" pattern used by most DeFi apps
        const maxApproval = BigInt('0xffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff');

        try {
            return await writeContractAsync({
                address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
                abi: erc20Abi,
                functionName: 'approve',
                args: [STAKING_CONTRACT_ADDRESS as `0x${string}`, maxApproval],
            });
        } catch (error: any) {
            // Provide more specific error messages
            if (error?.message?.includes('user rejected') || error?.message?.includes('User denied')) {
                throw new Error('Approval was rejected');
            }
            throw new Error(`Approval failed: ${error?.message || 'Unknown error'}`);
        }
    };

    const stake = async (amount: string, lockPeriodSec: number) => {
        if (!address) throw new Error('Wallet not connected');
        if (!isStakingEnabled) throw new Error('Staking contract address not configured');
        if (!publicClient) throw new Error('Public client not available');

        const amountWei = parseUnits(amount, 18);

        // Check current allowance before staking
        const currentAllowance = await publicClient.readContract({
            address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
            abi: erc20Abi,
            functionName: 'allowance',
            args: [address, STAKING_CONTRACT_ADDRESS as `0x${string}`],
        });

        if (currentAllowance < amountWei) {
            throw new Error(`Insufficient allowance. Please approve first. Current: ${formatUnits(currentAllowance, 18)}, Required: ${amount}`);
        }

        // Check balance
        const balance = await publicClient.readContract({
            address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
            abi: erc20Abi,
            functionName: 'balanceOf',
            args: [address],
        });

        if (balance < amountWei) {
            throw new Error(`Insufficient balance. You have ${formatUnits(balance, 18)} FATHOM, but need ${amount}`);
        }

        // Stake
        try {
            const txHash = await writeContractAsync({
                address: STAKING_CONTRACT_ADDRESS as `0x${string}`,
                abi: stakingAbi,
                functionName: 'stake',
                args: [amountWei, BigInt(lockPeriodSec)],
            });

            // Wait for transaction receipt, then verify quest
            if (txHash && publicClient) {
                publicClient.waitForTransactionReceipt({ hash: txHash })
                    .then((receipt) => {
                        if (receipt.status === 'success') {
                            verifyQuestCompletion(txHash, address, 'STAKE_TOKENS', fid);
                        }
                    })
                    .catch((err) => {
                        console.warn('[useStakingEVM] Failed to wait for stake transaction receipt:', err);
                    });
            }

            return txHash;
        } catch (error: any) {
            // Provide more specific error messages based on common revert reasons
            const errorMessage = error?.message || error?.toString() || 'Unknown error';

            if (errorMessage.includes('user rejected') || errorMessage.includes('User denied')) {
                throw new Error('Transaction was rejected');
            }
            if (errorMessage.includes('Amount below minimum')) {
                throw new Error('Amount is below minimum stake (1 FATHOM)');
            }
            if (errorMessage.includes('Invalid lock period')) {
                throw new Error('Invalid lock period selected');
            }
            if (errorMessage.includes('Transfer failed') || errorMessage.includes('transferFrom')) {
                throw new Error('Token transfer failed. Check your balance and allowance.');
            }

            // Try to extract revert reason if available
            const revertReason = error?.cause?.reason || error?.shortMessage || errorMessage;
            throw new Error(`Staking failed: ${revertReason}`);
        }
    };

    const unstake = async (index: number) => {
        if (!isStakingEnabled) throw new Error('Staking contract address not configured');
        return await writeContractAsync({
            address: STAKING_CONTRACT_ADDRESS as `0x${string}`,
            abi: stakingAbi,
            functionName: 'unstake',
            args: [BigInt(index)],
        });
    };

    const claimAll = async () => {
        if (!isStakingEnabled) throw new Error('Staking contract address not configured');
        if (!address) throw new Error('Wallet not connected');

        const txHash = await writeContractAsync({
            address: STAKING_CONTRACT_ADDRESS as `0x${string}`,
            abi: stakingAbi,
            functionName: 'claimAllFees',
        });

        // Wait for transaction receipt, then verify quest
        if (txHash && publicClient) {
            publicClient.waitForTransactionReceipt({ hash: txHash })
                .then((receipt) => {
                    if (receipt.status === 'success') {
                        verifyQuestCompletion(txHash, address, 'CLAIM_REWARDS', fid);
                    }
                })
                .catch((err) => {
                    console.warn('[useStakingEVM] Failed to wait for claim transaction receipt:', err);
                });
        }

        return txHash;
    };

    // Wrapper for refresh that updates the last fetched count
    const refreshPositions = useCallback(async () => {
        // Check cooldown before refreshing
        const inCooldown = rateLimitCooldown > 0 && Date.now() < rateLimitCooldown;
        if (inCooldown) {
            const remainingSeconds = Math.ceil((rateLimitCooldown - Date.now()) / 1000);
            console.warn(`[useStakingEVM] Refresh blocked - rate limit cooldown active (${remainingSeconds}s remaining)`);
            return;
        }

        await fetchPositions();
        // Also refetch totalPending to catch new distributions
        if (refetchTotalPending) {
            refetchTotalPending().catch(err => console.warn('[useStakingEVM] Failed to refetch totalPending:', err));
        }
        if (stakeCount !== undefined) {
            setLastFetchedStakeCount(Number(stakeCount));
            setLastFetchTime(Date.now());
        }
    }, [fetchPositions, stakeCount, rateLimitCooldown, refetchTotalPending]);

    return {
        isConnected,
        address,
        totalStaked: totalStaked ? formatUnits(totalStaked as bigint, 18) : '0',
        totalPending: totalPending ? formatUnits(totalPending as bigint, 18) : '0',
        stakeCount: stakeCount ? Number(stakeCount) : 0,
        walletBalance: walletBalance ? formatUnits(walletBalance as bigint, 18) : '0',
        allowance: allowance ? formatUnits(allowance as bigint, 18) : '0',
        totalWeightedStake: totalWeightedStake ? formatUnits(totalWeightedStake as bigint, 18) : '0',
        positions,
        approve,
        stake,
        unstake,
        claimAll,
        isLoading: loading,
        refresh: refreshPositions,
        isRateLimited,
        rateLimitCooldownRemaining: rateLimitCooldown > 0 ? Math.max(0, Math.ceil((rateLimitCooldown - Date.now()) / 1000)) : 0,
        // Lock period constants from contract
        LOCK_1_DAY: LOCK_1_DAY as bigint | undefined,
        LOCK_3_DAYS: LOCK_3_DAYS as bigint | undefined,
        LOCK_7_DAYS: LOCK_7_DAYS as bigint | undefined,
        LOCK_14_DAYS: LOCK_14_DAYS as bigint | undefined,
        LOCK_30_DAYS: LOCK_30_DAYS as bigint | undefined,
    };
}
