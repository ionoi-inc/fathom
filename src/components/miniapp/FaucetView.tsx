'use client';

import { useFarcasterMiniApp } from '@/components/FarcasterMiniAppProvider';
import { FAUCET_CONTRACT_ADDRESS, FATHOM_TOKEN_ADDRESS, FAUCET_CLAIM_AMOUNT } from '@/lib/constants';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import { useEffect, useState } from 'react';
import { formatUnits } from 'viem';
import { useAccount, usePublicClient, useReadContract, useWaitForTransactionReceipt, useWriteContract } from 'wagmi';
import { base } from 'wagmi/chains';

// Faucet Contract ABI
const faucetAbi = [
    {
        inputs: [],
        name: 'claim',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
    },
    {
        inputs: [{ name: '_address', type: 'address' }],
        name: 'checkClaimed',
        outputs: [{ name: '', type: 'bool' }],
        stateMutability: 'view',
        type: 'function',
    },
    {
        inputs: [],
        name: 'getFaucetBalance',
        outputs: [{ name: '', type: 'uint256' }],
        stateMutability: 'view',
        type: 'function',
    },
    {
        inputs: [],
        name: 'claimAmount',
        outputs: [{ name: '', type: 'uint256' }],
        stateMutability: 'view',
        type: 'function',
    },
    {
        inputs: [],
        name: 'getFaucetStats',
        outputs: [
            { name: 'balance', type: 'uint256' },
            { name: 'amount', type: 'uint256' },
            { name: 'claims', type: 'uint256' },
            { name: 'distributed', type: 'uint256' },
        ],
        stateMutability: 'view',
        type: 'function',
    },
] as const;

export function FaucetView() {
    const { address, isConnected, chain } = useAccount();
    const { isMiniApp, fid, username } = useFarcasterMiniApp();
    const publicClient = usePublicClient();
    const { writeContract: writeClaim, data: claimTxHash, isPending: isClaiming, error: claimError } = useWriteContract();
    const { isSuccess: isClaimSuccess, isLoading: isClaimWaiting } = useWaitForTransactionReceipt({ hash: claimTxHash });

    // Only use chain from connected wallet - Base mainnet is 8453
    const isMainnet = chain?.id === 8453 || chain?.id === base.id;

    // Read contract data
    const { data: faucetBalance, refetch: refetchBalance } = useReadContract({
        address: FAUCET_CONTRACT_ADDRESS as `0x${string}`,
        abi: faucetAbi,
        functionName: 'getFaucetBalance',
        query: { enabled: !!FAUCET_CONTRACT_ADDRESS && !!address }
    });

    const { data: claimAmount, refetch: refetchClaimAmount } = useReadContract({
        address: FAUCET_CONTRACT_ADDRESS as `0x${string}`,
        abi: faucetAbi,
        functionName: 'claimAmount',
        query: { enabled: !!FAUCET_CONTRACT_ADDRESS }
    });

    const { data: hasClaimed, refetch: refetchHasClaimed } = useReadContract({
        address: FAUCET_CONTRACT_ADDRESS as `0x${string}`,
        abi: faucetAbi,
        functionName: 'checkClaimed',
        args: address ? [address] : undefined,
        query: { enabled: !!FAUCET_CONTRACT_ADDRESS && !!address }
    });

    const [isTracking, setIsTracking] = useState(false);
    const [claimStatus, setClaimStatus] = useState<'idle' | 'claiming' | 'tracking' | 'success' | 'error'>('idle');
    const [errorMessage, setErrorMessage] = useState<string>('');

    // Update status based on transaction state
    useEffect(() => {
        if (isClaiming || isClaimWaiting) {
            setClaimStatus('claiming');
        } else if (isTracking) {
            setClaimStatus('tracking');
        } else if (isClaimSuccess && claimStatus === 'tracking') {
            setClaimStatus('success');
            setIsTracking(false);
            // Refetch contract data after successful claim
            refetchBalance();
            refetchHasClaimed();
        } else if (claimError) {
            setClaimStatus('error');
            setErrorMessage(claimError.message || 'Claim failed');
        }
    }, [isClaiming, isClaimWaiting, isTracking, isClaimSuccess, claimError, claimStatus, refetchBalance, refetchHasClaimed]);

    // Track claim in Supabase after successful transaction
    useEffect(() => {
        if (isClaimSuccess && claimTxHash && !isTracking && claimStatus !== 'success' && claimStatus !== 'error') {
            const trackClaim = async () => {
                if (!isSupabaseConfigured()) {
                    console.warn('Supabase not configured, skipping claim tracking');
                    setClaimStatus('success');
                    return;
                }

                try {
                    setIsTracking(true);
                    setClaimStatus('tracking');

                    const supabase = getSupabaseClient();
                    const { error } = await supabase.from('faucet_claims').insert({
                        wallet_address: address?.toLowerCase(),
                        fid: fid || null,
                        username: username || null,
                        claim_amount: claimAmount ? Number(formatUnits(claimAmount as bigint, 18)) : FAUCET_CLAIM_AMOUNT,
                        tx_hash: claimTxHash,
                    });

                    if (error) {
                        console.error('Failed to track claim in Supabase:', error);
                        // Don't fail the claim if Supabase tracking fails
                    }

                    setClaimStatus('success');
                } catch (error) {
                    console.error('Error tracking claim:', error);
                    // Don't fail the claim if tracking fails
                    setClaimStatus('success');
                } finally {
                    setIsTracking(false);
                }
            };

            trackClaim();
        }
    }, [isClaimSuccess, claimTxHash, address, fid, username, claimAmount, isTracking, claimStatus]);

    // Handle claim action
    const handleClaim = async () => {
        if (!address) {
            setErrorMessage('Please connect your wallet');
            return;
        }

        if (!FAUCET_CONTRACT_ADDRESS) {
            setErrorMessage('Faucet contract not configured');
            return;
        }

        if (hasClaimed) {
            setErrorMessage('You have already claimed from the faucet');
            return;
        }

        if (isMiniApp) {
            // In miniapp, optionally open share composer before claiming
            // For now, we'll claim directly (can add share flow later)
            try {
                // Could add: await sdk.actions.openUrl({ url: '...', target: 'popup' });
                // For now, claim directly
                writeClaim({
                    address: FAUCET_CONTRACT_ADDRESS as `0x${string}`,
                    abi: faucetAbi,
                    functionName: 'claim',
                });
            } catch (error) {
                console.error('Failed to claim:', error);
                setErrorMessage('Failed to initiate claim');
            }
        } else {
            // Outside miniapp, claim directly
            writeClaim({
                address: FAUCET_CONTRACT_ADDRESS as `0x${string}`,
                abi: faucetAbi,
                functionName: 'claim',
            });
        }
    };

    // Disable claim if contract not deployed
    const contractNotDeployed = !FAUCET_CONTRACT_ADDRESS;

    const displayBalance = faucetBalance ? Number(formatUnits(faucetBalance as bigint, 18)) : 0;
    const displayClaimAmount = claimAmount ? Number(formatUnits(claimAmount as bigint, 18)) : FAUCET_CLAIM_AMOUNT;
    const canClaim = !contractNotDeployed && isConnected && isMainnet && !hasClaimed && !!FAUCET_CONTRACT_ADDRESS && displayBalance >= displayClaimAmount;

    // Reset error message after a delay
    useEffect(() => {
        if (errorMessage) {
            const timer = setTimeout(() => setErrorMessage(''), 5000);
            return () => clearTimeout(timer);
        }
    }, [errorMessage]);

    return (
        <div className="flex items-center justify-center px-4 py-8">
            <div className="max-w-md w-full">
                {/* Faucet Card */}
                <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-8 shadow-2xl">
                    {/* Title */}
                    <h1 className="text-2xl font-black text-center mb-2">FATHOM FAUCET</h1>
                    <p className="text-gray-400 text-center text-sm mb-6">
                        Claim your free FATHOM tokens
                    </p>

                    {/* Claim Amount */}
                    <div className="mb-6 p-6 bg-electric-blue/10 rounded-lg border border-electric-blue/20 text-center">
                        <div className="text-xs text-gray-400 mb-2">Claim Amount</div>
                        <div className="text-4xl font-bold text-electric-blue">
                            {(displayClaimAmount / 1_000).toFixed(0)}K
                        </div>
                        <div className="text-sm text-gray-400 mt-1">FATHOM</div>
                    </div>

                    {/* Faucet Balance */}
                    <div className="mb-4 p-4 bg-white/5 rounded-lg border border-white/5">
                        <div className="flex items-center justify-between">
                            <div className="text-xs text-gray-400">Faucet Balance</div>
                            <div className="text-lg font-bold text-gray-300">
                                {contractNotDeployed
                                    ? 'Not deployed yet'
                                    : faucetBalance !== undefined
                                        ? `${(displayBalance / 1_000_000).toFixed(2)}M FATHOM`
                                        : 'Loading...'}
                            </div>
                        </div>
                    </div>

                    {/* User Info */}
                    {isMiniApp && (fid || username) && (
                        <div className="mb-4 p-4 bg-white/5 rounded-lg border border-white/5 text-center">
                            <div className="text-xs text-gray-400 mb-1">Connected as</div>
                            <div className="text-sm font-mono text-electric-blue">
                                {username ? `@${username}` : `FID: ${fid}`}
                            </div>
                            {address && (
                                <div className="text-xs text-gray-500 mt-2 font-mono">
                                    {address.slice(0, 6)}...{address.slice(-4)}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Claim Status */}
                    {hasClaimed && (
                        <div className="mb-4 p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
                            <div className="flex items-center gap-2 text-green-400 text-sm font-bold">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                Already Claimed
                            </div>
                            <p className="text-xs text-green-300/80 mt-1">
                                You have already claimed your FATHOM tokens from the faucet.
                            </p>
                        </div>
                    )}

                    {/* Action Area */}
                    <div className="flex flex-col gap-4">
                        {!isConnected ? (
                            <div className="text-center py-8">
                                <div className="text-gray-500 text-sm mb-4">
                                    Connect your wallet to claim
                                </div>
                                <div className="text-xs text-gray-600">
                                    Wallet connection handled by parent component
                                </div>
                            </div>
                        ) : (
                            <>
                                {contractNotDeployed && (
                                    <div className="text-yellow-500 text-center text-xs font-mono p-3 bg-yellow-500/10 rounded border border-yellow-500/30 mb-2">
                                        ⚠️ Faucet contract not deployed yet
                                    </div>
                                )}

                                {!contractNotDeployed && !isMainnet && (
                                    <div className="text-yellow-500 text-center text-xs font-mono p-3 bg-yellow-500/10 rounded border border-yellow-500/30">
                                        ⚠️ Please switch to Base Mainnet to claim.
                                    </div>
                                )}

                                {!contractNotDeployed && isMainnet && displayBalance < displayClaimAmount && (
                                    <div className="text-red-500 text-center text-xs font-mono p-3 bg-red-500/10 rounded border border-red-500/30">
                                        ⚠️ Faucet has insufficient balance
                                    </div>
                                )}

                                {/* Claim Button */}
                                <button
                                    onClick={handleClaim}
                                    disabled={contractNotDeployed || !canClaim || claimStatus === 'claiming' || claimStatus === 'tracking' || claimStatus === 'success'}
                                    className={`
                                        w-full py-4 px-6 rounded-lg font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300
                                        ${claimStatus === 'success'
                                            ? 'bg-green-500/20 text-green-400 border border-green-500/50 cursor-default'
                                            : contractNotDeployed || !canClaim || hasClaimed
                                                ? 'bg-gray-800 text-gray-500 cursor-not-allowed border border-white/5'
                                                : 'bg-electric-blue hover:bg-electric-blue/80 active:bg-electric-blue/60 text-black shadow-[0_0_20px_rgba(0,240,255,0.3)] hover:shadow-[0_0_30px_rgba(0,240,255,0.5)] touch-manipulation'
                                        }
                                    `}
                                >
                                    {contractNotDeployed && 'Coming Soon'}
                                    {!contractNotDeployed && claimStatus === 'idle' && 'Claim FATHOM'}
                                    {claimStatus === 'claiming' && 'Claiming...'}
                                    {claimStatus === 'tracking' && 'Tracking...'}
                                    {claimStatus === 'success' && 'Claimed!'}
                                    {claimStatus === 'error' && 'Error - Try Again'}
                                    {!contractNotDeployed && hasClaimed && 'Already Claimed'}
                                </button>

                                {(claimError || errorMessage) && (
                                    <div className="text-red-500 text-xs text-center">
                                        {errorMessage || claimError?.message || 'Transaction error'}
                                    </div>
                                )}

                                {claimTxHash && (
                                    <a
                                        href={`https://basescan.org/tx/${claimTxHash}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="block text-center text-[10px] text-gray-600 hover:text-electric-blue truncate"
                                    >
                                        View on Basescan: {claimTxHash.slice(0, 10)}...
                                    </a>
                                )}
                            </>
                        )}
                    </div>

                    {/* Info Section */}
                    <div className="mt-6 pt-6 border-t border-white/10">
                        <div className="space-y-2 text-xs text-gray-400">
                            <div className="flex items-start gap-2">
                                <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span>One-time claim per wallet address</span>
                            </div>
                            <div className="flex items-start gap-2">
                                <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span>FID tracking prevents multi-wallet abuse</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
