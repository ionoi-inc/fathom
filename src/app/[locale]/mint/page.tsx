'use client';

import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits, formatUnits, erc20Abi } from 'viem';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { NFT_CONTRACT_ADDRESS, FATHOM_TOKEN_ADDRESS, NFT_MINT_PRICE } from '@/lib/constants';
import FloatingHeader from "@/components/layout/FloatingHeader";
import { SwipeableTabNavigator } from '@/components/miniapp/SwipeableTabNavigator';
import { OnboardingCard } from '@/components/OnboardingCard';
import { StakingView } from '@/components/miniapp/StakingView';
import { base } from 'wagmi/chains';

// Minimal ABI for NFT Mint
const nftAbi = [
    {
        inputs: [{ name: 'quantity', type: 'uint256' }],
        name: 'mint',
        outputs: [],
        stateMutability: 'nonpayable',
        type: 'function',
    },
] as const;

export default function MintPage() {
    const t = useTranslations('Mint');
    const { address, isConnected, chain } = useAccount();
    const [isHovered, setIsHovered] = useState(false);
    const [activeTab, setActiveTab] = useState('mint');

    // Only use chain from connected wallet (not useChainId which reads from all providers)
    // Check if chain is defined and matches Base mainnet (8453)
    const isMainnet = chain ? (chain.id === 8453 || chain.id === base.id) : false;
    const isWrongChain = chain && chain.id !== 8453 && chain.id !== base.id;

    // Contract Reads
    const { data: fathomBalance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: address ? [address] : undefined,
        query: { enabled: !!address && isMainnet }
    });

    const { data: allowance, refetch: refetchAllowance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'allowance',
        args: address ? [address, NFT_CONTRACT_ADDRESS as `0x${string}`] : undefined,
        query: { enabled: !!address && isMainnet }
    });

    // Contract Writes
    const { writeContract: writeApprove, data: approveTxHash, isPending: isApproving } = useWriteContract();
    const { writeContract: writeMint, data: mintTxHash, isPending: isMinting } = useWriteContract();

    // Transaction Waiters
    const { isSuccess: isApproveSuccess, isLoading: isApproveWaiting } = useWaitForTransactionReceipt({ hash: approveTxHash });
    const { isSuccess: isMintSuccess, isLoading: isMintWaiting } = useWaitForTransactionReceipt({ hash: mintTxHash });

    // Status State
    const [step, setStep] = useState<'IDLE' | 'APPROVING' | 'MINTING' | 'SUCCESS'>('IDLE');

    useEffect(() => {
        if (isApproving || isApproveWaiting) setStep('APPROVING');
        else if (isMinting || isMintWaiting) setStep('MINTING');
        else if (isMintSuccess) setStep('SUCCESS');
        else setStep('IDLE');
    }, [isApproving, isApproveWaiting, isMinting, isMintWaiting, isMintSuccess]);

    // Actions
    const handleMint = async () => {
        if (!address) return;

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

    // Auto-mint after approval succeeds
    useEffect(() => {
        if (isApproveSuccess && step === 'APPROVING' && address) {
            // Refetch allowance to get updated value, then mint
            refetchAllowance().then((result) => {
                const price = BigInt(parseUnits(NFT_MINT_PRICE.toString(), 18));
                const updatedAllowance = result.data as bigint || BigInt(0);

                // Only mint if allowance is sufficient (should be after approval)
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

    const canMint = isConnected && isMainnet && (Number(formatUnits(fathomBalance as bigint || BigInt(0), 18)) >= NFT_MINT_PRICE);
    const mintPriceLabel = `${(NFT_MINT_PRICE / 1_000_000).toFixed(0)}M FATHOM`;

    return (
        <div className="min-h-screen bg-void-black text-white pt-32 pb-20 px-4 relative overflow-hidden">
            {/* Background Ambience */}
            <div className="absolute top-0 left-0 w-full h-full pointer-events-none opacity-30">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-deep-ocean/20 blur-[120px] rounded-full animate-pulse-slow"></div>
            </div>

            <FloatingHeader />

            <div className="max-w-xl mx-auto relative z-10">
                {/* Header */}
                <div className="text-center mb-8">
                    <h1 className="text-4xl md:text-5xl font-black tracking-tighter mb-4 glitch-text" data-text={t('title')}>
                        {t('title')}
                    </h1>
                    <p className="text-gray-400 font-mono text-sm md:text-base max-w-md mx-auto">
                        {t('subtitle')}
                    </p>
                </div>

                {/* Tab Navigator */}
                <SwipeableTabNavigator
                    tabs={[
                        { id: 'mint', label: 'Mint' },
                        { id: 'get-started', label: 'Get Started' },
                        { id: 'staking', label: 'Staking' },
                    ]}
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                    variant="integrated"
                >
                    {activeTab === 'mint' && (
                        <div className="px-0">
                            {/* Mint Card */}
                            <div
                                className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-8 shadow-2xl hover:border-electric-blue/30 transition-all duration-500 relative group"
                                onMouseEnter={() => setIsHovered(true)}
                                onMouseLeave={() => setIsHovered(false)}
                            >
                                {/* Glowing Border FX */}
                                <div className={`absolute inset-0 rounded-2xl bg-electric-blue/5 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none`}></div>

                                {/* Visual */}
                                <div className="aspect-square w-full max-w-[200px] mx-auto mb-8 relative rounded-xl overflow-hidden border border-white/10">
                                    <img
                                        src="/images/animated-fathom.png"
                                        alt="Fathom Thinking NFT"
                                        className="w-full h-full object-cover"
                                    />
                                    {/* Scanline */}
                                    <div className="absolute inset-0 bg-scanline opacity-20 pointer-events-none"></div>
                                </div>

                                {/* Stats */}
                                <div className="grid grid-cols-2 gap-4 mb-8 font-mono text-xs">
                                    <div className="bg-white/5 rounded-lg p-3 text-center border border-white/5">
                                        <div className="text-gray-500 mb-1">{t('price_label')}</div>
                                        <div className="text-electric-blue font-bold text-lg">{mintPriceLabel}</div>
                                    </div>
                                    <div className="bg-white/5 rounded-lg p-3 text-center border border-white/5">
                                        <div className="text-gray-500 mb-1">{t('burn_label')}</div>
                                        <div className="text-red-400 font-bold text-lg">50%</div>
                                    </div>
                                </div>

                                {/* FTHM Balance Display - Show if connected */}
                                {isConnected && address && (
                                    <div className="mb-6 p-4 bg-electric-blue/10 rounded-lg border border-electric-blue/20">
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="text-xs text-gray-400">Your FATHOM Balance</div>
                                            {fathomBalance && Number(formatUnits(fathomBalance as bigint, 18)) < NFT_MINT_PRICE && (
                                                <a
                                                    href={`https://app.uniswap.org/swap?outputCurrency=${FATHOM_TOKEN_ADDRESS}&chain=base`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-xs text-electric-blue hover:underline"
                                                >
                                                    Buy FATHOM →
                                                </a>
                                            )}
                                        </div>
                                        <div className="text-2xl font-bold text-electric-blue">
                                            {fathomBalance !== undefined
                                                ? Number(formatUnits(fathomBalance as bigint || BigInt(0), 18)).toLocaleString(undefined, { maximumFractionDigits: 2 })
                                                : 'Loading...'} FATHOM
                                        </div>
                                        {isWrongChain && (
                                            <div className="mt-2 text-xs text-yellow-400">
                                                ⚠️ Switch to Base Mainnet (Chain 8453)
                                            </div>
                                        )}
                                        {isMainnet && fathomBalance !== undefined && Number(formatUnits(fathomBalance as bigint || BigInt(0), 18)) < NFT_MINT_PRICE && (
                                            <div className="mt-2 text-xs text-yellow-400">
                                                Need {((NFT_MINT_PRICE - Number(formatUnits(fathomBalance as bigint || BigInt(0), 18))) / 1_000_000).toFixed(2)}M more to mint
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Description */}
                                <p className="text-gray-400 text-center text-sm mb-8 font-light">
                                    {t('description')}
                                </p>

                                {/* Action Area */}
                                <div className="flex flex-col gap-4 relative z-10">
                                    {!isConnected ? (
                                        <div className="flex justify-center">
                                            <ConnectButton />
                                        </div>
                                    ) : (
                                        <>
                                            {/* Network Check */}
                                            {isWrongChain && (
                                                <div className="text-yellow-500 text-center text-xs font-mono mb-4 p-3 bg-yellow-500/10 rounded border border-yellow-500/30">
                                                    ⚠️ Please switch to Base Mainnet (Chain 8453) to mint.
                                                </div>
                                            )}

                                            {/* Balance Check */}
                                            {isMainnet && !canMint && step !== 'SUCCESS' && (
                                                <div className="text-red-500 text-center text-xs font-mono mb-2">
                                                    {t('balance_error')} ({Number(formatUnits(fathomBalance as bigint || BigInt(0), 18)).toFixed(2)} FATHOM)
                                                </div>
                                            )}

                                            {/* Mint Button */}
                                            <button
                                                onClick={handleMint}
                                                disabled={!canMint || step === 'APPROVING' || step === 'MINTING' || step === 'SUCCESS'}
                                                className={`
                                        w-full py-4 px-6 rounded-lg font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300
                                        ${step === 'SUCCESS'
                                                        ? 'bg-green-500/20 text-green-400 border border-green-500/50 cursor-default'
                                                        : !canMint
                                                            ? 'bg-gray-800 text-gray-500 cursor-not-allowed border border-white/5'
                                                            : 'bg-electric-blue hover:bg-electric-blue/80 text-black shadow-[0_0_20px_rgba(0,240,255,0.3)] hover:shadow-[0_0_30px_rgba(0,240,255,0.5)]'
                                                    }
                                    `}
                                            >
                                                {step === 'IDLE' && t('action_mint')}
                                                {step === 'APPROVING' && t('action_approving')}
                                                {step === 'MINTING' && t('action_minting')}
                                                {step === 'SUCCESS' && t('status_success')}
                                            </button>
                                        </>
                                    )}
                                </div>

                                {/* Tx Hash Links */}
                                {(approveTxHash || mintTxHash) && (
                                    <div className="mt-4 text-center space-y-1">
                                        {approveTxHash && (
                                            <a
                                                href={`https://basescan.org/tx/${approveTxHash}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="block text-[10px] text-gray-600 hover:text-electric-blue truncate"
                                            >
                                                Approve: {approveTxHash}
                                            </a>
                                        )}
                                        {mintTxHash && (
                                            <a
                                                href={`https://basescan.org/tx/${mintTxHash}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="block text-[10px] text-gray-600 hover:text-electric-blue truncate"
                                            >
                                                Mint: {mintTxHash}
                                            </a>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                    {activeTab === 'get-started' && (
                        <div className="px-0">
                            <OnboardingCard />
                        </div>
                    )}
                    {activeTab === 'staking' && (
                        <div className="px-0">
                            <StakingView />
                        </div>
                    )}
                </SwipeableTabNavigator>
            </div>
        </div>
    );
}
