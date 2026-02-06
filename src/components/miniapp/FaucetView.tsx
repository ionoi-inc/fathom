'use client';

import { useFarcasterMiniApp } from '@/components/FarcasterMiniAppProvider';
import { FAUCET_CONTRACT_ADDRESS, FATHOM_TOKEN_ADDRESS, FAUCET_CLAIM_AMOUNT, FAUCET_ETH_USD_VALUE, BASE_EXPLORER_URL } from '@/lib/constants';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';
import CopyButton from '@/components/ui/CopyButton';
import { useEffect, useState, useRef } from 'react';
import { formatUnits, parseEther } from 'viem';
import { useAccount, usePublicClient, useReadContract, useWaitForTransactionReceipt, useWriteContract, useConnect, useConnectors } from 'wagmi';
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
            { name: 'ethBalance', type: 'uint256' },
            { name: 'ethAmount', type: 'uint256' },
            { name: 'claims', type: 'uint256' },
            { name: 'distributed', type: 'uint256' },
            { name: 'ethDistributed', type: 'uint256' },
        ],
        stateMutability: 'view',
        type: 'function',
    },
    {
        inputs: [],
        name: 'ethClaimAmount',
        outputs: [{ name: '', type: 'uint256' }],
        stateMutability: 'view',
        type: 'function',
    },
] as const;

export function FaucetView() {
    const { address, isConnected, chain } = useAccount();
    const { isMiniApp, fid, username, isLoading: isContextLoading } = useFarcasterMiniApp();
    const publicClient = usePublicClient();
    const { writeContract: writeClaim, data: claimTxHash, isPending: isClaiming, error: claimError } = useWriteContract();
    const { isSuccess: isClaimSuccess, isLoading: isClaimWaiting } = useWaitForTransactionReceipt({ hash: claimTxHash });
    const { connect, isPending: isConnecting, error: connectError } = useConnect();
    const connectors = useConnectors();

    // Only use chain from connected wallet - Base mainnet is 8453
    const isMainnet = chain?.id === 8453 || chain?.id === base.id;

    // Read contract data - use getFaucetStats to get both FATHOM and ETH balances
    const { data: faucetStats, refetch: refetchBalance } = useReadContract({
        address: FAUCET_CONTRACT_ADDRESS as `0x${string}`,
        abi: faucetAbi,
        functionName: 'getFaucetStats',
        query: { enabled: !!FAUCET_CONTRACT_ADDRESS }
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
    const [ethPrice, setEthPrice] = useState<number | null>(null);
    const [ethAmount, setEthAmount] = useState<number | null>(null);

    // Use refs to track latest values for async operations
    const fidRef = useRef(fid);
    const usernameRef = useRef(username);
    const isContextLoadingRef = useRef(isContextLoading);

    // Update refs when values change
    useEffect(() => {
        fidRef.current = fid;
        usernameRef.current = username;
        isContextLoadingRef.current = isContextLoading;
    }, [fid, username, isContextLoading]);

    // Cast verification state
    const [hasRequiredCast, setHasRequiredCast] = useState<boolean | null>(null);
    const [isCheckingCast, setIsCheckingCast] = useState(false);
    const [isComposingCast, setIsComposingCast] = useState(false);

    // Fetch ETH price and calculate amount
    useEffect(() => {
        const fetchEthPrice = async () => {
            try {
                const response = await fetch('/api/eth-price');
                if (response.ok) {
                    const data = await response.json();
                    setEthPrice(data.price);
                    setEthAmount(data.ethAmount);
                }
            } catch (error) {
                console.error('Failed to fetch ETH price:', error);
            }
        };
        fetchEthPrice();
    }, []);

    // Check if user has posted the required cast
    useEffect(() => {
        const checkRequiredCast = async () => {
            if (!fid || !isMiniApp) {
                setHasRequiredCast(null);
                return;
            }

            setIsCheckingCast(true);
            try {
                const requiredText = 'I just got free money from @fathomabyss.eth';
                const response = await fetch(`/api/farcaster/verify-cast?fid=${fid}&requiredText=${encodeURIComponent(requiredText)}`);

                if (response.ok) {
                    const data = await response.json();
                    setHasRequiredCast(data.hasRequiredCast || false);
                } else {
                    console.error('Failed to verify cast');
                    setHasRequiredCast(false);
                }
            } catch (error) {
                console.error('Error checking cast:', error);
                setHasRequiredCast(false);
            } finally {
                setIsCheckingCast(false);
            }
        };

        checkRequiredCast();
    }, [fid, isMiniApp]);

    // Read ETH claim amount from contract
    const { data: ethClaimAmount } = useReadContract({
        address: FAUCET_CONTRACT_ADDRESS as `0x${string}`,
        abi: faucetAbi,
        functionName: 'ethClaimAmount',
        query: { enabled: !!FAUCET_CONTRACT_ADDRESS }
    });

    // Update status based on transaction state
    useEffect(() => {
        if (isClaiming || isClaimWaiting) {
            setClaimStatus('claiming');
        } else if (isTracking) {
            setClaimStatus('tracking');
        } else if (claimError) {
            setClaimStatus('error');
            setErrorMessage(claimError.message || 'Claim failed');
        }
        // Note: 'success' status is set by the tracking useEffect after Supabase insert completes
    }, [isClaiming, isClaimWaiting, isTracking, claimError]);

    // Track claim in Supabase after successful transaction
    useEffect(() => {
        if (isClaimSuccess && claimTxHash && !isTracking && claimStatus !== 'success' && claimStatus !== 'error') {
            const trackClaim = async () => {
                if (!isSupabaseConfigured()) {
                    console.warn('Supabase not configured, skipping claim tracking');
                    setClaimStatus('success');
                    return;
                }

                // Read directly from SDK context to get fresh values (not stale state)
                let currentFid: number | undefined = fidRef.current;
                let currentUsername: string | undefined = usernameRef.current;

                // If in miniapp, try to read directly from SDK context for fresh values
                if (isMiniApp) {
                    try {
                        const { sdk } = await import('@farcaster/miniapp-sdk');
                        const context = await sdk.context;
                        if (context?.user) {
                            currentFid = context.user.fid;
                            currentUsername = context.user.username;
                            // Update refs to keep them in sync
                            fidRef.current = currentFid;
                            usernameRef.current = currentUsername;
                            console.log('[Faucet] ✅ Read fresh context from SDK:', { fid: currentFid, username: currentUsername });
                        } else {
                            console.warn('[Faucet] SDK context exists but no user data:', context);
                        }
                    } catch (err) {
                        console.warn('[Faucet] Could not read fresh context from SDK, using state values:', err);
                    }
                }

                // Log current state BEFORE tracking
                console.log('[Faucet] ⚠️ PRE-TRACKING STATE:', {
                    isMiniApp,
                    fid: currentFid,
                    username: currentUsername,
                    address,
                    claimTxHash,
                    hasFid: !!currentFid,
                    hasUsername: !!currentUsername,
                    stateFid: fidRef.current,
                    stateUsername: usernameRef.current,
                });

                // If in miniapp but still no FID/username, this is a problem
                if (isMiniApp && !currentFid && !currentUsername) {
                    console.error('[Faucet] ❌ CRITICAL: In miniapp but no FID/username found even after reading SDK context!');
                }

                try {
                    setIsTracking(true);
                    setClaimStatus('tracking');

                    const supabase = getSupabaseClient();
                    // Get ETH amount from contract or calculated value
                    const ethAmountValue = ethClaimAmount
                        ? Number(formatUnits(ethClaimAmount as bigint, 18))
                        : ethAmount || 0;

                    // Use the values we just read from SDK (or fallback to refs)
                    const finalFid = currentFid ?? fidRef.current;
                    const finalUsername = currentUsername ?? usernameRef.current;

                    const insertData = {
                        wallet_address: address?.toLowerCase(),
                        fid: finalFid || null,
                        username: finalUsername || null,
                        claim_amount: claimAmount ? Number(formatUnits(claimAmount as bigint, 18)) : FAUCET_CLAIM_AMOUNT,
                        eth_amount: ethAmountValue,
                        tx_hash: claimTxHash,
                    };

                    console.log('[Faucet] 📝 Tracking claim in Supabase:', {
                        wallet: insertData.wallet_address,
                        fid: insertData.fid,
                        username: insertData.username,
                        txHash: insertData.tx_hash,
                        isMiniApp,
                        hasFid: !!finalFid,
                        hasUsername: !!finalUsername,
                    });

                    // Warn if tracking without FID/username in miniapp
                    if (isMiniApp && !insertData.fid && !insertData.username) {
                        console.error('[Faucet] ❌ CRITICAL: Tracking claim in miniapp WITHOUT FID or username!', {
                            wallet: insertData.wallet_address,
                            txHash: insertData.tx_hash,
                            isMiniApp,
                            fid: finalFid,
                            username: finalUsername,
                            contextLoading: isContextLoadingRef.current,
                        });
                    }

                    const { data, error } = await supabase.from('faucet_claims').insert(insertData).select();

                    if (error) {
                        console.error('[Faucet] Failed to track claim in Supabase:', {
                            error: error.message,
                            code: error.code,
                            details: error.details,
                            hint: error.hint,
                            insertData,
                        });
                        // Don't fail the claim if Supabase tracking fails, but log it clearly
                        // Still mark as success so we can proceed
                        setClaimStatus('success');
                    } else {
                        console.log('[Faucet] Successfully tracked claim:', data);
                        setClaimStatus('success');
                    }

                    // Refetch contract data after successful claim
                    refetchBalance();
                    refetchHasClaimed();
                } catch (error: any) {
                    console.error('[Faucet] Error tracking claim:', {
                        error: error.message,
                        stack: error.stack,
                        address,
                        fid,
                        username,
                        claimTxHash,
                    });
                    // Don't fail the claim if tracking fails
                    setClaimStatus('success');
                } finally {
                    setIsTracking(false);
                }
            };

            trackClaim();
        }
    }, [isClaimSuccess, claimTxHash, address, fid, username, claimAmount, ethClaimAmount, ethAmount, isTracking, claimStatus, isContextLoading, isMiniApp]);

    // Helper to re-check cast
    const checkRequiredCast = async () => {
        if (!fid) return;

        setIsCheckingCast(true);
        try {
            const requiredText = 'I just got free money from @fathomabyss.eth';
            const response = await fetch(`/api/farcaster/verify-cast?fid=${fid}&requiredText=${encodeURIComponent(requiredText)}`);

            if (response.ok) {
                const data = await response.json();
                setHasRequiredCast(data.hasRequiredCast || false);
            }
        } catch (error) {
            console.error('Error re-checking cast:', error);
        } finally {
            setIsCheckingCast(false);
        }
    };

    // Handle compose cast action
    const handleComposeCast = async () => {
        if (!isMiniApp || !fid) {
            setErrorMessage('Compose cast only available in miniapp');
            return;
        }

        try {
            setIsComposingCast(true);

            // Dynamically import SDK
            const { sdk } = await import('@farcaster/miniapp-sdk');

            // Get miniapp URL
            const miniappUrl = typeof window !== 'undefined'
                ? `${window.location.origin}/miniapp/mint?tab=faucet`
                : 'https://fathomtheabyss.xyz/miniapp/mint?tab=faucet';

            // Compose cast with required text and miniapp embed
            const result = await sdk.actions.composeCast({
                text: 'I just got free money from @fathomabyss.eth',
                embeds: [miniappUrl],
            });

            if (result?.cast) {
                console.log('[Faucet] Cast posted successfully:', result.cast.hash);
                // Wait a moment for the cast to be indexed, then re-check
                setTimeout(async () => {
                    await checkRequiredCast();
                }, 2000);
            } else {
                console.log('[Faucet] Cast cancelled by user');
            }
        } catch (error) {
            console.error('[Faucet] Failed to compose cast:', error);
            setErrorMessage('Failed to open cast composer');
        } finally {
            setIsComposingCast(false);
        }
    };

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

        // BLOCK claims in miniapp without FID/username
        if (isMiniApp && !fid && !username) {
            console.error('[Faucet] ❌ BLOCKED: Claim attempted in miniapp without FID or username!', {
                address,
                isMiniApp,
            });
            setErrorMessage('Farcaster user data (FID/username) is required to claim from the faucet. Please refresh the page.');
            return;
        }

        // Check if cast is required and posted
        if (isMiniApp && hasRequiredCast === false) {
            setErrorMessage('Please share the cast first to claim from the faucet');
            return;
        }

        try {
            writeClaim({
                address: FAUCET_CONTRACT_ADDRESS as `0x${string}`,
                abi: faucetAbi,
                functionName: 'claim',
            });
        } catch (error) {
            console.error('Failed to claim:', error);
            setErrorMessage('Failed to initiate claim');
        }
    };

    // Disable claim if contract not deployed
    const contractNotDeployed = !FAUCET_CONTRACT_ADDRESS;

    // Extract balances from stats
    const displayBalance = faucetStats && faucetStats[0] ? Number(formatUnits(faucetStats[0] as bigint, 18)) : 0;
    const displayEthBalance = faucetStats && faucetStats[2] ? Number(formatUnits(faucetStats[2] as bigint, 18)) : 0;
    const displayClaimAmount = claimAmount ? Number(formatUnits(claimAmount as bigint, 18)) : FAUCET_CLAIM_AMOUNT;
    const canClaim = !contractNotDeployed &&
                    isConnected &&
                    isMainnet &&
                    !hasClaimed &&
                    !!FAUCET_CONTRACT_ADDRESS &&
                    displayBalance >= displayClaimAmount &&
                    (hasRequiredCast !== false || !isMiniApp) && // Allow claim if not in miniapp or cast is verified
                    (!isMiniApp || (!!fid || !!username)); // In miniapp, require FID/username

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
                        Claim your free FATHOM tokens + ETH
                    </p>

                    {/* Claim Amounts */}
                    <div className="mb-6 grid grid-cols-2 gap-4">
                        <div className="p-6 bg-electric-blue/10 rounded-lg border border-electric-blue/20 text-center">
                            <div className="text-xs text-gray-400 mb-2">FATHOM</div>
                            <div className="text-3xl font-bold text-electric-blue">
                                {(displayClaimAmount / 1_000).toFixed(0)}K
                            </div>
                        </div>
                        <div className="p-6 bg-purple-500/10 rounded-lg border border-purple-500/20 text-center">
                            <div className="text-xs text-gray-400 mb-2">ETH</div>
                            <div className="text-3xl font-bold text-purple-400">
                                {ethClaimAmount
                                    ? Number(formatUnits(ethClaimAmount as bigint, 18)).toFixed(6)
                                    : ethAmount
                                        ? ethAmount.toFixed(6)
                                        : '...'}
                            </div>
                            {ethPrice && (
                                <div className="text-xs text-gray-500 mt-1">
                                    ~${FAUCET_ETH_USD_VALUE.toFixed(2)} USD
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Faucet Balance & Address */}
                    <div className="mb-4 space-y-3">
                        {/* Faucet Balances */}
                        <div className="p-4 bg-white/5 rounded-lg border border-white/5">
                            <div className="text-xs text-gray-400 mb-3">Faucet Contents</div>
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <div className="text-xs text-gray-500">FATHOM</div>
                                    <div className="text-sm font-bold text-electric-blue font-mono">
                                        {contractNotDeployed
                                            ? 'Not deployed yet'
                                            : faucetStats !== undefined
                                                ? `${(displayBalance / 1_000_000).toFixed(2)}M FATHOM`
                                                : 'Loading...'}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between">
                                    <div className="text-xs text-gray-500">ETH</div>
                                    <div className="text-sm font-bold text-purple-400 font-mono">
                                        {contractNotDeployed
                                            ? 'Not deployed yet'
                                            : faucetStats !== undefined
                                                ? `${displayEthBalance.toFixed(4)} ETH`
                                                : 'Loading...'}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Faucet Address Copy Button */}
                        {FAUCET_CONTRACT_ADDRESS && (
                            <div className="flex items-center justify-center">
                                <CopyButton
                                    text={FAUCET_CONTRACT_ADDRESS}
                                    address={FAUCET_CONTRACT_ADDRESS}
                                    label="Faucet"
                                    className="px-3 py-1.5 text-xs"
                                />
                                <a
                                    href={`${BASE_EXPLORER_URL}/address/${FAUCET_CONTRACT_ADDRESS}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="ml-2 text-gray-500 hover:text-electric-blue transition-colors"
                                    title="View on Basescan"
                                >
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                    </svg>
                                </a>
                            </div>
                        )}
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

                    {/* Cast requirement notice */}
                    {isMiniApp && hasRequiredCast === false && (
                        <div className="mb-4 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                            <div className="flex items-center gap-2 text-yellow-400 text-sm font-bold mb-2">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                Share Required
                            </div>
                            <p className="text-xs text-yellow-300/80 mb-3">
                                Share a cast about getting free money to unlock the faucet!
                            </p>
                            <button
                                onClick={handleComposeCast}
                                disabled={isComposingCast}
                                className="w-full py-3 px-4 rounded-lg font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300 bg-yellow-500 hover:bg-yellow-500/80 text-black disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isComposingCast ? 'Opening Composer...' : 'Share Cast'}
                            </button>
                            {isCheckingCast && (
                                <p className="text-xs text-yellow-300/60 mt-2 text-center">
                                    Verifying your cast...
                                </p>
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
                                You have already claimed your FATHOM tokens and ETH from the faucet.
                            </p>
                        </div>
                    )}

                    {/* Action Area */}
                    <div className="flex flex-col gap-4">
                        {!isConnected ? (
                            <div className="flex flex-col items-center gap-3">
                                {/* This component is ONLY used in miniapp routes, so always use Farcaster connector */}
                                {(() => {
                                    const farcasterConnector = connectors.find(
                                        (c) => c.id === 'farcasterMiniApp' ||
                                            c.id === 'farcaster' ||
                                            c.name?.toLowerCase().includes('farcaster')
                                    ) || connectors[0];

                                    const handleConnect = async () => {
                                        if (!farcasterConnector) return;
                                        try {
                                            await connect({ connector: farcasterConnector });
                                        } catch (error) {
                                            console.error('Failed to connect:', error);
                                        }
                                    };

                                    if (isConnecting) {
                                        return (
                                            <div className="w-full py-4 px-6 rounded-lg font-bold font-mono text-sm tracking-wider uppercase bg-electric-blue/50 text-black text-center">
                                                Connecting Wallet...
                                            </div>
                                        );
                                    }

                                    return farcasterConnector ? (
                                        <>
                                            <div className="text-gray-500 text-sm mb-2">
                                                Connect your wallet to claim
                                            </div>
                                            <button
                                                onClick={handleConnect}
                                                disabled={isConnecting}
                                                className="w-full py-4 px-6 rounded-lg font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300 bg-electric-blue hover:bg-electric-blue/80 text-black shadow-[0_0_20px_rgba(0,240,255,0.3)] hover:shadow-[0_0_30px_rgba(0,240,255,0.5)] disabled:opacity-50 disabled:cursor-not-allowed"
                                            >
                                                Connect Wallet
                                            </button>
                                            {connectError && (
                                                <div className="text-red-500 text-xs text-center mt-2">
                                                    {connectError.message || 'Connection failed'}
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <div className="text-red-500 text-xs text-center">
                                            Farcaster wallet not available
                                        </div>
                                    );
                                })()}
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
                                    disabled={contractNotDeployed || !canClaim || claimStatus === 'claiming' || claimStatus === 'tracking' || claimStatus === 'success' || (isMiniApp && hasRequiredCast === false)}
                                    className={`
                                        w-full py-4 px-6 rounded-lg font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300
                                        ${claimStatus === 'success'
                                            ? 'bg-green-500/20 text-green-400 border border-green-500/50 cursor-default'
                                            : contractNotDeployed || !canClaim || hasClaimed || (isMiniApp && hasRequiredCast === false)
                                                ? 'bg-gray-800 text-gray-500 cursor-not-allowed border border-white/5'
                                                : 'bg-electric-blue hover:bg-electric-blue/80 active:bg-electric-blue/60 text-black shadow-[0_0_20px_rgba(0,240,255,0.3)] hover:shadow-[0_0_30px_rgba(0,240,255,0.5)] touch-manipulation'
                                        }
                                    `}
                                >
                                    {contractNotDeployed && 'Coming Soon'}
                                    {!contractNotDeployed && isMiniApp && hasRequiredCast === false && 'Share Cast First'}
                                    {!contractNotDeployed && claimStatus === 'idle' && hasRequiredCast !== false && 'Claim FATHOM + ETH'}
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
