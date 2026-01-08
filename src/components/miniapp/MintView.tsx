'use client';

import { useFarcasterMiniApp } from '@/components/FarcasterMiniAppProvider';
import { FATHOM_TOKEN_ADDRESS, NFT_CONTRACT_ADDRESS, NFT_MINT_PRICE } from '@/lib/constants';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useEffect, useState } from 'react';
import { erc20Abi, formatUnits, parseUnits } from 'viem';
import { useAccount, useConnect, useConnectors, useReadContract, useWaitForTransactionReceipt, useWriteContract } from 'wagmi';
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

export function MintView() {
    console.log('[MintView] Component mounting');
    const { address, isConnected, chain } = useAccount();
    const { isMiniApp, fid, username } = useFarcasterMiniApp();
    const { connect, isPending: isConnecting, error: connectError } = useConnect();
    const connectors = useConnectors();

    // Only use chain from connected wallet - Base mainnet is 8453
    const isMainnet = chain?.id === 8453 || chain?.id === base.id;

    // Balance state - use Farcaster SDK directly in miniapp, wagmi otherwise
    const [fathomBalance, setFathomBalance] = useState<bigint | undefined>(undefined);
    const [isLoadingBalance, setIsLoadingBalance] = useState(false);

    // Get balance from Farcaster SDK directly when in miniapp
    // In miniapp, use SDK's provider directly, not wagmi's publicClient
    useEffect(() => {
        if (!isMiniApp || !address) {
            return;
        }

        const fetchBalanceFromSDK = async () => {
            setIsLoadingBalance(true);
            try {
                // Use Farcaster SDK directly - it provides its own RPC provider
                const { sdk } = await import('@farcaster/miniapp-sdk');
                const { createPublicClient } = await import('viem');

                // Get wallet provider from SDK
                const context = await sdk.context;
                if (context?.wallet) {
                    const provider = context.wallet;
                    const client = createPublicClient({
                        transport: {
                            request: async ({ method, params }) => {
                                return await provider.request({ method, params });
                            }
                        }
                    });
                    const balance = await client.readContract({
                        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
                        abi: erc20Abi,
                        functionName: 'balanceOf',
                        args: [address as `0x${string}`],
                    });
                    setFathomBalance(balance as bigint);
                }
            } catch (error) {
                console.error('[MintView] Failed to fetch balance from Farcaster SDK:', error);
                setFathomBalance(undefined);
            } finally {
                setIsLoadingBalance(false);
            }
        };

        fetchBalanceFromSDK();
    }, [isMiniApp, address]);

    // Fallback to wagmi's useReadContract when not in miniapp
    const { data: wagmiBalance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: address ? [address] : undefined,
        query: { enabled: !!address && !isMiniApp }
    });

    // Use SDK balance (via Farcaster connector) in miniapp, wagmi balance otherwise
    const finalBalance = isMiniApp ? fathomBalance : wagmiBalance;

    const { data: allowance, refetch: refetchAllowance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'allowance',
        args: address ? [address, NFT_CONTRACT_ADDRESS as `0x${string}`] : undefined,
        query: { enabled: !!address && isMainnet }
    });

    // Contract Writes
    const { writeContract: writeApprove, data: approveTxHash, isPending: isApproving, error: approveError } = useWriteContract();
    const { writeContract: writeMint, data: mintTxHash, isPending: isMinting, error: mintError } = useWriteContract();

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

    // Actions - CRITICAL: Must be synchronous for mobile modal to work
    const handleMint = () => {
        if (!address) {
            console.error('[Mint] No address available');
            return;
        }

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

    // Buy FATHOM token
    const handleBuyFathom = async () => {
        if (!isMiniApp) {
            window.open(`https://app.uniswap.org/swap?outputCurrency=${FATHOM_TOKEN_ADDRESS}&chain=base`, '_blank');
            return;
        }

        try {
            // Dynamically import SDK to avoid bundling it in main chunk
            const { sdk } = await import('@farcaster/miniapp-sdk');
            const result = await sdk.actions.swapToken({
                sellToken: 'eip155:8453/erc20:0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', // Base USDC
                buyToken: `eip155:8453/erc20:${FATHOM_TOKEN_ADDRESS}`,
            });

            if (!result.success) {
                window.open(`https://app.uniswap.org/swap?outputCurrency=${FATHOM_TOKEN_ADDRESS}&chain=base`, '_blank');
            }
        } catch (error) {
            window.open(`https://app.uniswap.org/swap?outputCurrency=${FATHOM_TOKEN_ADDRESS}&chain=base`, '_blank');
        }
    };

    // Auto-mint after approval succeeds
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

    const canMint = isConnected && isMainnet && (Number(formatUnits(finalBalance as bigint || BigInt(0), 18)) >= NFT_MINT_PRICE);
    const mintPriceLabel = `${(NFT_MINT_PRICE / 1_000_000).toFixed(0)}M FATHOM`;

    return (
        <div className="flex items-center justify-center px-4 py-8">
            <div className="max-w-md w-full">
                {/* Mint Card */}
                <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-8 shadow-2xl">
                    {/* NFT Image */}
                    <div className="aspect-square w-full max-w-[200px] mx-auto mb-6 relative rounded-xl overflow-hidden border border-white/10">
                        <img
                            src="/images/animated-fathom.png"
                            alt="Fathom Thinking NFT"
                            className="w-full h-full object-cover"
                        />
                    </div>

                    {/* Title */}
                    <h1 className="text-2xl font-black text-center mb-2">FATHOM NFT</h1>
                    <p className="text-gray-400 text-center text-sm mb-6">
                        Mint your Fathom Collective NFT
                    </p>

                    {/* Stats */}
                    <div className="grid grid-cols-2 gap-4 mb-4 font-mono text-xs">
                        <div className="bg-white/5 rounded-lg p-3 text-center border border-white/5">
                            <div className="text-gray-500 mb-1">Price</div>
                            <div className="text-electric-blue font-bold text-lg">{mintPriceLabel}</div>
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
                                    : Number(formatUnits(finalBalance as bigint || BigInt(0), 18)).toLocaleString(undefined, { maximumFractionDigits: 2 })} FATHOM
                            </div>
                            {!isMainnet && (
                                <div className="mt-2 text-xs text-yellow-400">
                                    ⚠️ Please switch to Base Mainnet
                                </div>
                            )}
                            {isMainnet && finalBalance !== undefined && Number(formatUnits(finalBalance as bigint || BigInt(0), 18)) < NFT_MINT_PRICE && (
                                <div className="mt-2 text-xs text-yellow-400">
                                    Need {((NFT_MINT_PRICE - Number(formatUnits(finalBalance as bigint || BigInt(0), 18))) / 1_000_000).toFixed(2)}M more to mint
                                </div>
                            )}
                        </div>
                    )}

                    {/* Farcaster User Info */}
                    {isMiniApp && (fid || username) && (
                        <div className="mb-4 text-center">
                            <div className="text-xs text-gray-500 mb-1">Connected as</div>
                            <div className="text-sm font-mono text-electric-blue">
                                {username ? `@${username}` : `FID: ${fid}`}
                            </div>
                        </div>
                    )}

                    {/* Action Area */}
                    <div className="flex flex-col gap-4">
                        {!isConnected ? (
                            <div className="flex flex-col items-center gap-3">
                                {isMiniApp ? (() => {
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
                                })() : (
                                    // Outside miniapp, use standard ConnectButton (shows all wallets)
                                    <ConnectButton />
                                )}
                            </div>
                        ) : (
                            <>
                                {!isMainnet && (
                                    <div className="text-yellow-500 text-center text-xs font-mono p-3 bg-yellow-500/10 rounded border border-yellow-500/30">
                                        ⚠️ Please switch to Base Mainnet to mint.
                                    </div>
                                )}

                                {isMainnet && !canMint && step !== 'SUCCESS' && (
                                    <div className="text-red-500 text-center text-xs font-mono mb-2">
                                        Insufficient balance ({Number(formatUnits(finalBalance as bigint || BigInt(0), 18)).toFixed(2)} FATHOM)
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
                                                : 'bg-electric-blue hover:bg-electric-blue/80 active:bg-electric-blue/60 text-black shadow-[0_0_20px_rgba(0,240,255,0.3)] hover:shadow-[0_0_30px_rgba(0,240,255,0.5)] touch-manipulation'
                                        }
                                    `}
                                >
                                    {step === 'IDLE' && 'MINT'}
                                    {step === 'APPROVING' && 'APPROVING...'}
                                    {step === 'MINTING' && 'MINTING...'}
                                    {step === 'SUCCESS' && 'SUCCESS!'}
                                </button>

                                {(approveError || mintError) && (
                                    <div className="mt-2 text-red-500 text-xs text-center">
                                        {approveError?.message || mintError?.message || 'Transaction error'}
                                    </div>
                                )}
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
                                    Approve: {approveTxHash.slice(0, 10)}...
                                </a>
                            )}
                            {mintTxHash && (
                                <a
                                    href={`https://basescan.org/tx/${mintTxHash}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block text-[10px] text-gray-600 hover:text-electric-blue truncate"
                                >
                                    Mint: {mintTxHash.slice(0, 10)}...
                                </a>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

