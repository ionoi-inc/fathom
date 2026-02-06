'use client';

import { useFarcasterMiniApp } from '@/components/FarcasterMiniAppProvider';
import { FATHOM_TOKEN_ADDRESS, NFT_CONTRACT_ADDRESS, NFT_MINT_PRICE, ACHIEVEMENT_NFT_ADDRESS, CASE_CLOSED_NFT_ADDRESS } from '@/lib/constants';
import { useEffect, useState, useRef } from 'react';
import { erc20Abi, formatUnits, parseUnits } from 'viem';
import { useAccount, useConnect, useConnectors, useReadContract, useWaitForTransactionReceipt, useWriteContract } from 'wagmi';
import { base } from 'wagmi/chains';

// NFT Collection Data
const NFT_COLLECTIONS = [
    {
        id: 'fathom',
        name: 'Fathom Collective',
        image: '/images/animated-fathom.png',
        description: 'Join the Inner Circle',
        price: NFT_MINT_PRICE,
        priceLabel: '2M FATHOM',
        contractAddress: NFT_CONTRACT_ADDRESS,
        requiresQuest: false,
        questType: null,
    },
    {
        id: 'abyss-pioneer',
        name: 'Abyss Pioneer',
        image: '/images/redmonkey.png',
        description: 'Complete All Quests',
        price: 0, // Free for quest completers
        priceLabel: 'FREE',
        contractAddress: ACHIEVEMENT_NFT_ADDRESS,
        requiresQuest: true,
        questType: 'ALL_QUESTS', // Requires both Social Pioneer + Beta Tester
    },
    {
        id: 'case-closed',
        name: 'Case Closed!',
        image: '/images/caseClosed.png',
        description: 'Gift for $Fathom Holders',
        price: 0,
        priceLabel: 'GIFT',
        contractAddress: CASE_CLOSED_NFT_ADDRESS,
        requiresQuest: false,
        questType: 'HOLDER',
    },
];

// Minimal ABIs
const nftAbi = [
    {
        inputs: [{ name: 'quantity', type: 'uint256' }],
        name: 'mint',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
    },
] as const;

const achievementAbi = [
    {
        name: 'hasClaimed',
        type: 'function',
        stateMutability: 'view',
        inputs: [{ name: '', type: 'address' }, { name: '', type: 'uint8' }],
        outputs: [{ name: '', type: 'bool' }],
    },
    {
        name: 'getShareProgress',
        type: 'function',
        stateMutability: 'view',
        inputs: [{ name: '_user', type: 'address' }],
        outputs: [
            { name: 'streak', type: 'uint32' },
            { name: 'total', type: 'uint32' },
            { name: 'streakGoal', type: 'uint32' },
            { name: 'totalGoal', type: 'uint32' },
            { name: 'eligible', type: 'bool' },
        ],
    },
] as const;

const caseClosedAbi = [
    {
        name: 'hasClaimed',
        type: 'function',
        stateMutability: 'view',
        inputs: [{ name: '', type: 'address' }],
        outputs: [{ name: '', type: 'bool' }],
    },
    {
        name: 'claim',
        type: 'function',
        stateMutability: 'nonpayable',
        inputs: [],
        outputs: [],
    },
] as const;

interface MintViewProps {
    onNavigateToQuests?: () => void;
}

export function MintView({ onNavigateToQuests }: MintViewProps) {
    const { address, isConnected, chain } = useAccount();
    const { isMiniApp, fid, username } = useFarcasterMiniApp();
    const { connect, isPending: isConnecting, error: connectError } = useConnect();
    const connectors = useConnectors();

    // NFT Selection State
    const [selectedNFT, setSelectedNFT] = useState(0);
    const scrollRef = useRef<HTMLDivElement>(null);

    // Only use chain from connected wallet - Base mainnet is 8453
    const isMainnet = chain?.id === 8453 || chain?.id === base.id;

    // Get FATHOM balance
    const { data: finalBalance, isLoading: isLoadingBalance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: address ? [address] : undefined,
        query: { enabled: !!address }
    });

    const { data: allowance, refetch: refetchAllowance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'allowance',
        args: address ? [address, NFT_CONTRACT_ADDRESS as `0x${string}`] : undefined,
        query: { enabled: !!address && isMainnet }
    });

    // Check quest completion for Abyss Pioneer (requires BOTH Social Pioneer + Beta Tester)
    const { data: hasClaimedPioneer } = useReadContract({
        address: ACHIEVEMENT_NFT_ADDRESS as `0x${string}`,
        abi: achievementAbi,
        functionName: 'hasClaimed',
        args: address ? [address, 0] : undefined, // 0 = SOCIAL_PIONEER
        query: { enabled: !!address }
    });

    const { data: hasClaimedBetaTester } = useReadContract({
        address: ACHIEVEMENT_NFT_ADDRESS as `0x${string}`,
        abi: achievementAbi,
        functionName: 'hasClaimed',
        args: address ? [address, 1] : undefined, // 1 = BETA_TESTER
        query: { enabled: !!address }
    });

    const { data: questProgress } = useReadContract({
        address: ACHIEVEMENT_NFT_ADDRESS as `0x${string}`,
        abi: achievementAbi,
        functionName: 'getShareProgress',
        args: address ? [address] : undefined,
        query: { enabled: !!address }
    });

    const isSocialPioneerComplete = questProgress ? (questProgress[0] >= 7 || questProgress[1] >= 14) : false;
    const isBetaTesterComplete = Boolean(hasClaimedBetaTester); // Will be tracked via Neynar
    const isAllQuestsComplete = isSocialPioneerComplete && isBetaTesterComplete;
    const hasAbyssPioneer = Boolean(hasClaimedPioneer) && Boolean(hasClaimedBetaTester);

    // Contract Writes
    const { writeContract: writeApprove, data: approveTxHash, isPending: isApproving, error: approveError } = useWriteContract();
    const { writeContract: writeMint, data: mintTxHash, isPending: isMinting, error: mintError } = useWriteContract();
    const { writeContract: writeClaim, data: claimTxHash, isPending: isClaiming, error: claimError } = useWriteContract();

    // Transaction Waiters
    const { isSuccess: isApproveSuccess, isLoading: isApproveWaiting } = useWaitForTransactionReceipt({ hash: approveTxHash });
    const { isSuccess: isMintSuccess, isLoading: isMintWaiting } = useWaitForTransactionReceipt({ hash: mintTxHash });
    const { isSuccess: isClaimSuccess, isLoading: isClaimWaiting } = useWaitForTransactionReceipt({ hash: claimTxHash });

    // Status State
    const [step, setStep] = useState<'IDLE' | 'APPROVING' | 'MINTING' | 'CLAIMING' | 'SUCCESS'>('IDLE');

    // Case Closed! Claim Status
    const { data: hasClaimedCaseClosed, refetch: refetchCaseClosed } = useReadContract({
        address: CASE_CLOSED_NFT_ADDRESS as `0x${string}`,
        abi: caseClosedAbi,
        functionName: 'hasClaimed',
        args: address ? [address] : undefined,
        query: { enabled: !!address && !!CASE_CLOSED_NFT_ADDRESS }
    });

    // Cast verification state (for Fathom Collective)
    const [hasRequiredCast, setHasRequiredCast] = useState<boolean | null>(null);
    const [isCheckingCast, setIsCheckingCast] = useState(false);
    const [isComposingCast, setIsComposingCast] = useState(false);

    useEffect(() => {
        if (isApproving || isApproveWaiting) setStep('APPROVING');
        else if (isMinting || isMintWaiting || isClaiming) setStep('MINTING');
        else if (isMintSuccess || isClaimSuccess) setStep('SUCCESS');
        else setStep('IDLE');
    }, [isApproving, isApproveWaiting, isMinting, isMintWaiting, isMintSuccess, isClaiming, isClaimSuccess]);

    // Check if user has posted the required cast (for Fathom Collective)
    useEffect(() => {
        const checkRequiredCast = async () => {
            if (!fid || !isMiniApp) {
                setHasRequiredCast(null);
                return;
            }

            setIsCheckingCast(true);
            try {
                const requiredText = 'I just joined the Inner circle with @fathomabyss.eth!';
                const response = await fetch(`/api/farcaster/verify-cast?fid=${fid}&requiredText=${encodeURIComponent(requiredText)}`);

                if (response.ok) {
                    const data = await response.json();
                    setHasRequiredCast(data.hasRequiredCast || false);
                } else {
                    setHasRequiredCast(false);
                }
            } catch (error) {
                setHasRequiredCast(false);
            } finally {
                setIsCheckingCast(false);
            }
        };

        checkRequiredCast();
    }, [fid, isMiniApp]);

    const checkRequiredCast = async () => {
        if (!fid) return;
        setIsCheckingCast(true);
        try {
            const requiredText = 'I just joined the Inner circle with @fathomabyss.eth!';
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

    const handleComposeCast = async () => {
        if (!isMiniApp || !fid) return;

        try {
            setIsComposingCast(true);
            const { sdk } = await import('@farcaster/miniapp-sdk');
            const miniappUrl = typeof window !== 'undefined'
                ? `${window.location.origin}/miniapp/mint?tab=mint`
                : 'https://fathomtheabyss.xyz/miniapp/mint?tab=mint';

            const result = await sdk.actions.composeCast({
                text: 'I just joined the Inner circle with @fathomabyss.eth!',
                embeds: [miniappUrl],
            });

            if (result?.cast) {
                setTimeout(async () => {
                    await checkRequiredCast();
                }, 2000);
            }
        } catch (error) {
            console.error('[Mint] Failed to compose cast:', error);
        } finally {
            setIsComposingCast(false);
        }
    };

    const handleClaimCaseClosed = () => {
        if (!address || !CASE_CLOSED_NFT_ADDRESS) return;
        writeClaim({
            address: CASE_CLOSED_NFT_ADDRESS as `0x${string}`,
            abi: caseClosedAbi,
            functionName: 'claim',
            args: [],
        });
    };

    const handleMint = () => {
        if (!address) return;

        if (NFT_COLLECTIONS[selectedNFT].id === 'case-closed') {
            handleClaimCaseClosed();
            return;
        }

        if (isMiniApp && hasRequiredCast === false) return;

        const price = BigInt(parseUnits(NFT_MINT_PRICE.toString(), 18));
        const currentAllowance = allowance as bigint || BigInt(0);

        if (currentAllowance < price) {
            writeApprove({
                address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
                abi: erc20Abi,
                functionName: 'approve',
                args: [NFT_CONTRACT_ADDRESS as `0x${string}`, price],
            });
        } else {
            writeMint({
                address: NFT_CONTRACT_ADDRESS as `0x${string}`,
                abi: nftAbi,
                functionName: 'mint',
                args: [BigInt(1)],
            });
        }
    };

    const handleBuyFathom = async () => {
        if (!isMiniApp) {
            window.open(`https://app.uniswap.org/swap?outputCurrency=${FATHOM_TOKEN_ADDRESS}&chain=base`, '_blank');
            return;
        }

        try {
            const { sdk } = await import('@farcaster/miniapp-sdk');
            const result = await sdk.actions.swapToken({
                sellToken: 'eip155:8453/erc20:0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
                buyToken: `eip155:8453/erc20:${FATHOM_TOKEN_ADDRESS}`,
            });

            if (!result.success) {
                window.open(`https://app.uniswap.org/swap?outputCurrency=${FATHOM_TOKEN_ADDRESS}&chain=base`, '_blank');
            }
        } catch (error) {
            window.open(`https://app.uniswap.org/swap?outputCurrency=${FATHOM_TOKEN_ADDRESS}&chain=base`, '_blank');
        }
    };

    // Auto-mint after approval
    useEffect(() => {
        if (isApproveSuccess && step === 'APPROVING' && address) {
            refetchAllowance().then((result) => {
                const price = BigInt(parseUnits(NFT_MINT_PRICE.toString(), 18));
                const updatedAllowance = result.data as bigint || BigInt(0);

                if (updatedAllowance >= price) {
                    writeMint({
                        address: NFT_CONTRACT_ADDRESS as `0x${string}`,
                        abi: nftAbi,
                        functionName: 'mint',
                        args: [BigInt(1)],
                    });
                }
            });
        }
    }, [isApproveSuccess, step, address, refetchAllowance, writeMint]);

    const currentNFT = NFT_COLLECTIONS[selectedNFT];
    const canMintFathom = isConnected && isMainnet &&
        (Number(formatUnits(finalBalance as bigint || BigInt(0), 18)) >= NFT_MINT_PRICE) &&
        (hasRequiredCast !== false || !isMiniApp);

    // Handle NFT card scroll/swipe
    const handleNFTSelect = (index: number) => {
        setSelectedNFT(index);
        setStep('IDLE'); // Reset state when switching
    };

    return (
        <div className="flex flex-col py-4">
            {/* NFT Selector - Horizontal Scroll */}
            <div className="mb-6">
                <div
                    ref={scrollRef}
                    className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scrollbar-hide justify-center"
                    style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                >
                    {NFT_COLLECTIONS.map((nft, index) => {
                        const isLocked = nft.requiresQuest && !isAllQuestsComplete && !hasAbyssPioneer;
                        const isOwned = (nft.id === 'abyss-pioneer' && hasAbyssPioneer) ||
                            (nft.id === 'case-closed' && hasClaimedCaseClosed);
                        const isSelected = selectedNFT === index;

                        return (
                            <button
                                key={nft.id}
                                onClick={() => handleNFTSelect(index)}
                                className={`relative flex-shrink-0 w-[140px] snap-center rounded-xl overflow-hidden border-2 transition-all duration-300 ${isSelected
                                        ? nft.id === 'abyss-pioneer'
                                            ? 'border-orange-500 shadow-[0_0_20px_rgba(255,120,0,0.4)]'
                                            : 'border-electric-blue shadow-[0_0_20px_rgba(0,240,255,0.4)]'
                                        : 'border-white/10 opacity-60'
                                    }`}
                            >
                                {/* NFT Preview Image */}
                                <div className="aspect-square w-full relative">
                                    <img
                                        src={nft.image}
                                        alt={nft.name}
                                        className={`w-full h-full object-cover ${isLocked ? 'blur-[2px]' : ''}`}
                                    />

                                    {/* Lock Overlay */}
                                    {isLocked && (
                                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                                            <div className="text-center">
                                                <div className="text-2xl mb-1">🔒</div>
                                                <div className="text-[10px] text-gray-400 font-mono uppercase">Quest Required</div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Claimed Badge */}
                                    {isOwned && (
                                        <div className="absolute top-2 right-2 bg-green-500 text-black text-[8px] font-bold px-2 py-1 rounded-full">
                                            OWNED
                                        </div>
                                    )}
                                </div>

                                {/* NFT Name */}
                                <div className={`py-2 px-2 text-center ${nft.id === 'abyss-pioneer' ? 'bg-orange-950/80' : 'bg-black/80'
                                    }`}>
                                    <div className="text-xs font-bold text-white truncate">{nft.name}</div>
                                    <div className={`text-[10px] font-mono ${nft.id === 'abyss-pioneer' ? 'text-orange-400' : 'text-electric-blue'
                                        }`}>
                                        {nft.priceLabel}
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Dot Indicators */}
                <div className="flex justify-center gap-2 mt-3">
                    {NFT_COLLECTIONS.map((nft, index) => (
                        <button
                            key={nft.id}
                            onClick={() => handleNFTSelect(index)}
                            className={`h-2 rounded-full transition-all ${selectedNFT === index
                                    ? nft.id === 'abyss-pioneer'
                                        ? 'w-6 bg-orange-500'
                                        : 'w-6 bg-electric-blue'
                                    : 'w-2 bg-white/20'
                                }`}
                        />
                    ))}
                </div>
            </div>

            {/* Selected NFT Detail Card */}
            <div className={`bg-black/40 backdrop-blur-md border rounded-2xl p-6 shadow-2xl transition-all duration-300 ${currentNFT.id === 'abyss-pioneer'
                    ? 'border-orange-500/30'
                    : 'border-white/10'
                }`}>
                {/* NFT Image - Larger */}
                <div className={`aspect-square w-full max-w-[200px] mx-auto mb-6 relative rounded-xl overflow-hidden border ${currentNFT.id === 'abyss-pioneer'
                        ? 'border-orange-500/30 shadow-[0_0_30px_rgba(255,120,0,0.2)]'
                        : 'border-white/10'
                    }`}>
                    <img
                        src={currentNFT.image}
                        alt={currentNFT.name}
                        className="w-full h-full object-cover"
                    />
                </div>

                {/* Title */}
                <h1 className={`text-2xl font-black text-center mb-2 ${currentNFT.id === 'abyss-pioneer' ? 'text-orange-400' : 'text-white'
                    }`}>
                    {currentNFT.name}
                </h1>
                <p className="text-gray-400 text-center text-sm mb-6">
                    {currentNFT.description}
                </p>

                {/* ===== FATHOM COLLECTIVE MINT ===== */}
                {currentNFT.id === 'fathom' && (
                    <>
                        {/* Stats */}
                        <div className="grid grid-cols-2 gap-4 mb-4 font-mono text-xs">
                            <div className="bg-white/5 rounded-lg p-3 text-center border border-white/5">
                                <div className="text-gray-500 mb-1">Price</div>
                                <div className="text-electric-blue font-bold text-lg">{currentNFT.priceLabel}</div>
                            </div>
                            <div className="bg-white/5 rounded-lg p-3 text-center border border-white/5">
                                <div className="text-gray-500 mb-1">Burn</div>
                                <div className="text-red-400 font-bold text-lg">50%</div>
                            </div>
                        </div>

                        {/* Balance Display */}
                        {isConnected && address && (
                            <div className="mb-4 p-4 bg-electric-blue/10 rounded-lg border border-electric-blue/20">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="text-xs text-gray-400">Your FATHOM Balance</div>
                                    {finalBalance !== undefined && Number(formatUnits(finalBalance as bigint, 18)) < NFT_MINT_PRICE && (
                                        <button
                                            onClick={handleBuyFathom}
                                            className="text-xs text-electric-blue hover:underline"
                                        >
                                            Buy FATHOM →
                                        </button>
                                    )}
                                </div>
                                <div className="text-2xl font-bold text-electric-blue">
                                    {isLoadingBalance || finalBalance === undefined
                                        ? 'Loading...'
                                        : Number(formatUnits(finalBalance as bigint || BigInt(0), 18)).toLocaleString(undefined, { maximumFractionDigits: 0 })} FATHOM
                                </div>
                                {!isMainnet && (
                                    <div className="mt-2 text-xs text-yellow-400">
                                        ⚠️ Please switch to Base Mainnet
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Cast Requirement */}
                        {isMiniApp && hasRequiredCast === false && (
                            <div className="mb-4 p-4 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                                <div className="flex items-center gap-2 text-yellow-400 text-sm font-bold mb-2">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                    Share Required
                                </div>
                                <p className="text-xs text-yellow-300/80 mb-3">
                                    Share a cast about joining the Inner circle to unlock minting!
                                </p>
                                <button
                                    onClick={handleComposeCast}
                                    disabled={isComposingCast}
                                    className="w-full py-3 px-4 rounded-lg font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300 bg-yellow-500 hover:bg-yellow-500/80 text-black disabled:opacity-50"
                                >
                                    {isComposingCast ? 'Opening Composer...' : 'Share Cast'}
                                </button>
                            </div>
                        )}

                        {/* Action Buttons */}
                        <div className="flex flex-col gap-4">
                            {!isConnected ? (
                                <ConnectButton connectors={connectors} connect={connect} isConnecting={isConnecting} connectError={connectError} />
                            ) : (
                                <>
                                    {!isMainnet && (
                                        <div className="text-yellow-500 text-center text-xs font-mono p-3 bg-yellow-500/10 rounded border border-yellow-500/30">
                                            ⚠️ Please switch to Base Mainnet to mint.
                                        </div>
                                    )}

                                    <button
                                        onClick={handleMint}
                                        disabled={!canMintFathom || step === 'APPROVING' || step === 'MINTING' || step === 'SUCCESS' || (isMiniApp && hasRequiredCast === false)}
                                        className={`w-full py-4 px-6 rounded-lg font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300 ${step === 'SUCCESS'
                                                ? 'bg-green-500/20 text-green-400 border border-green-500/50'
                                                : !canMintFathom || (isMiniApp && hasRequiredCast === false)
                                                    ? 'bg-gray-800 text-gray-500 cursor-not-allowed border border-white/5'
                                                    : 'bg-electric-blue hover:bg-electric-blue/80 text-black shadow-[0_0_20px_rgba(0,240,255,0.3)]'
                                            }`}
                                    >
                                        {step === 'IDLE' && isMiniApp && hasRequiredCast === false && 'Share Cast First'}
                                        {step === 'IDLE' && (hasRequiredCast !== false || !isMiniApp) && 'MINT'}
                                        {step === 'APPROVING' && 'APPROVING...'}
                                        {step === 'MINTING' && 'MINTING...'}
                                        {step === 'SUCCESS' && 'SUCCESS!'}
                                    </button>

                                    {(approveError || mintError) && (
                                        <div className="text-red-500 text-xs text-center">
                                            {approveError?.message || mintError?.message || 'Transaction error'}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </>
                )}

                {/* ===== ABYSS PIONEER (Quest Reward - Both Quests Required) ===== */}
                {currentNFT.id === 'abyss-pioneer' && (
                    <>
                        {/* Already Owned */}
                        {hasAbyssPioneer ? (
                            <div className="text-center">
                                <div className="inline-flex items-center gap-2 bg-green-500/20 text-green-400 px-4 py-2 rounded-full border border-green-500/30 mb-4">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                    </svg>
                                    You own this NFT!
                                </div>
                                <p className="text-gray-500 text-sm">
                                    You completed all quests and earned this exclusive Abyss Pioneer NFT.
                                </p>
                            </div>
                        ) : isAllQuestsComplete ? (
                            /* All Quests Complete - Can Claim */
                            <div className="text-center">
                                <div className="inline-flex items-center gap-2 bg-orange-500/20 text-orange-400 px-4 py-2 rounded-full border border-orange-500/30 mb-4">
                                    <span className="text-lg">🎉</span>
                                    All Quests Complete!
                                </div>
                                <p className="text-gray-400 text-sm mb-6">
                                    You've completed all quests. Claim your free Abyss Pioneer NFT!
                                </p>
                                {!isConnected ? (
                                    <ConnectButton connectors={connectors} connect={connect} isConnecting={isConnecting} connectError={connectError} color="orange" />
                                ) : (
                                    <button
                                        className="w-full py-4 px-6 rounded-lg font-bold font-mono text-sm tracking-wider uppercase bg-orange-500 hover:bg-orange-500/80 text-black shadow-[0_0_20px_rgba(255,120,0,0.3)] transition-all"
                                    >
                                        CLAIM NFT
                                    </button>
                                )}
                            </div>
                        ) : (
                            /* Quests Not Complete - Show Progress + CTA */
                            <div className="text-center">
                                <div className="inline-flex items-center gap-2 bg-orange-500/10 text-orange-400 px-4 py-2 rounded-full border border-orange-500/30 mb-4">
                                    <span className="text-lg">🔒</span>
                                    Complete Both Quests
                                </div>

                                {/* Quest Progress */}
                                <div className="space-y-3 mb-4">
                                    {/* Social Pioneer */}
                                    <div className={`rounded-xl p-4 border ${isSocialPioneerComplete ? 'bg-green-500/10 border-green-500/30' : 'bg-white/5 border-white/10'}`}>
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="text-sm font-bold text-white flex items-center gap-2">
                                                {isSocialPioneerComplete ? '✅' : '🚀'} Social Pioneer
                                            </div>
                                            {isSocialPioneerComplete ? (
                                                <span className="text-green-400 text-xs font-bold">DONE</span>
                                            ) : (
                                                <span className="text-gray-500 text-xs">
                                                    {isConnected && questProgress ? `${questProgress[0]}/7 streak` : '0/7'}
                                                </span>
                                            )}
                                        </div>
                                        <div className="text-[10px] text-gray-500">Share 7 consecutive days or 14 total</div>
                                    </div>

                                    {/* Beta Tester */}
                                    <div className={`rounded-xl p-4 border ${isBetaTesterComplete ? 'bg-green-500/10 border-green-500/30' : 'bg-white/5 border-white/10'}`}>
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="text-sm font-bold text-white flex items-center gap-2">
                                                {isBetaTesterComplete ? '✅' : '🧪'} Beta Tester
                                            </div>
                                            {isBetaTesterComplete ? (
                                                <span className="text-green-400 text-xs font-bold">DONE</span>
                                            ) : (
                                                <span className="text-gray-500 text-xs">Incomplete</span>
                                            )}
                                        </div>
                                        <div className="text-[10px] text-gray-500">Add app + enable notifications</div>
                                    </div>
                                </div>

                                {/* CTA to Quests Tab */}
                                <button
                                    onClick={onNavigateToQuests}
                                    className="w-full py-4 px-6 rounded-lg font-bold font-mono text-sm tracking-wider uppercase bg-gradient-to-r from-orange-600 to-orange-500 hover:from-orange-500 hover:to-orange-400 text-black shadow-[0_0_20px_rgba(255,120,0,0.3)] transition-all flex items-center justify-center gap-2"
                                >
                                    View Quests
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                    </svg>
                                </button>
                            </div>
                        )}
                    </>
                )}

                {/* Tx Hash Links */}
                {(approveTxHash || mintTxHash) && currentNFT.id === 'fathom' && (
                    <div className="mt-4 text-center space-y-1">
                        {approveTxHash && (
                            <a href={`https://basescan.org/tx/${approveTxHash}`} target="_blank" rel="noopener noreferrer" className="block text-[10px] text-gray-600 hover:text-electric-blue truncate">
                                Approve: {approveTxHash.slice(0, 10)}...
                            </a>
                        )}
                        {mintTxHash && (
                            <a href={`https://basescan.org/tx/${mintTxHash}`} target="_blank" rel="noopener noreferrer" className="block text-[10px] text-gray-600 hover:text-electric-blue truncate">
                                Mint: {mintTxHash.slice(0, 10)}...
                            </a>
                        )}
                        {claimTxHash && (
                            <a href={`https://basescan.org/tx/${claimTxHash}`} target="_blank" rel="noopener noreferrer" className="block text-[10px] text-gray-600 hover:text-electric-blue truncate">
                                Claim: {claimTxHash.slice(0, 10)}...
                            </a>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

// Extracted Connect Button Component
function ConnectButton({
    connectors,
    connect,
    isConnecting,
    connectError,
    color = 'blue'
}: {
    connectors: readonly any[];
    connect: any;
    isConnecting: boolean;
    connectError: any;
    color?: 'blue' | 'orange';
}) {
    const farcasterConnector = connectors.find(
        (c) => c.id === 'farcasterMiniApp' || c.id === 'farcaster' || c.name?.toLowerCase().includes('farcaster')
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
            <div className={`w-full py-4 px-6 rounded-lg font-bold font-mono text-sm tracking-wider uppercase text-center ${color === 'orange' ? 'bg-orange-500/50 text-black' : 'bg-electric-blue/50 text-black'
                }`}>
                Connecting Wallet...
            </div>
        );
    }

    return farcasterConnector ? (
        <>
            <button
                onClick={handleConnect}
                disabled={isConnecting}
                className={`w-full py-4 px-6 rounded-lg font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300 disabled:opacity-50 ${color === 'orange'
                        ? 'bg-orange-500 hover:bg-orange-500/80 text-black shadow-[0_0_20px_rgba(255,120,0,0.3)]'
                        : 'bg-electric-blue hover:bg-electric-blue/80 text-black shadow-[0_0_20px_rgba(0,240,255,0.3)]'
                    }`}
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
        <div className="text-red-500 text-xs text-center">Farcaster wallet not available</div>
    );
}
