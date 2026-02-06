'use client';

import { FARCASTER_REFERRAL_CODE, FAUCET_ETH_USD_VALUE, FAUCET_CONTRACT_ADDRESS, BASE_EXPLORER_URL } from '@/lib/constants';
import Link from 'next/link';
import CopyButton from '@/components/ui/CopyButton';
import { useReadContract } from 'wagmi';
import { formatUnits } from 'viem';

// Faucet Contract ABI for getFaucetStats
const faucetAbi = [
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
] as const;

export function OnboardingCard() {
    const farcasterUrl = `https://farcaster.xyz/~/code/${FARCASTER_REFERRAL_CODE}`;
    const miniappUrl = '/miniapp/mint?tab=faucet';

    // Read faucet stats to show balance
    const { data: faucetStats } = useReadContract({
        address: FAUCET_CONTRACT_ADDRESS as `0x${string}`,
        abi: faucetAbi,
        functionName: 'getFaucetStats',
        query: { enabled: !!FAUCET_CONTRACT_ADDRESS }
    });

    const displayBalance = faucetStats && faucetStats[0] ? Number(formatUnits(faucetStats[0] as bigint, 18)) : 0;
    const displayEthBalance = faucetStats && faucetStats[2] ? Number(formatUnits(faucetStats[2] as bigint, 18)) : 0;

    return (
        <div className="flex items-center justify-center px-4 py-8">
            <div className="max-w-md w-full">
                <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-8 shadow-2xl">
                    {/* Title */}
                    <h1 className="text-2xl font-black text-center mb-2">GET STARTED</h1>
                    <p className="text-gray-400 text-center text-sm mb-8">
                        Claim your free FATHOM tokens + ETH
                    </p>

                    {/* Steps */}
                    <div className="space-y-6 mb-8">
                        {/* Step 1 */}
                        <div className="flex gap-4">
                            <div className="flex-shrink-0">
                                <div className="w-8 h-8 rounded-full bg-electric-blue/20 border border-electric-blue/50 flex items-center justify-center text-electric-blue font-bold text-sm">
                                    1
                                </div>
                            </div>
                            <div className="flex-1">
                                <h3 className="text-sm font-bold text-white mb-1">Get Farcaster</h3>
                                <p className="text-xs text-gray-400 mb-3">
                                    Download the Farcaster app to access the miniapp and claim your tokens
                                </p>
                                <a
                                    href={farcasterUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-block px-4 py-2 bg-electric-blue hover:bg-electric-blue/80 text-black font-bold text-xs rounded-lg transition-all duration-300 shadow-[0_0_20px_rgba(0,240,255,0.3)] hover:shadow-[0_0_30px_rgba(0,240,255,0.5)]"
                                >
                                    Get Farcaster →
                                </a>
                            </div>
                        </div>

                        {/* Step 2 */}
                        <div className="flex gap-4">
                            <div className="flex-shrink-0">
                                <div className="w-8 h-8 rounded-full bg-purple-500/20 border border-purple-500/50 flex items-center justify-center text-purple-400 font-bold text-sm">
                                    2
                                </div>
                            </div>
                            <div className="flex-1">
                                <h3 className="text-sm font-bold text-white mb-1">Open Miniapp</h3>
                                <p className="text-xs text-gray-400 mb-3">
                                    Access the Fathom miniapp from within Farcaster to claim your tokens
                                </p>
                                <Link
                                    href={miniappUrl}
                                    className="inline-block px-4 py-2 bg-purple-500/20 hover:bg-purple-500/30 text-purple-400 font-bold text-xs rounded-lg border border-purple-500/50 transition-all duration-300"
                                >
                                    Open Miniapp →
                                </Link>
                            </div>
                        </div>

                        {/* Step 3 */}
                        <div className="flex gap-4">
                            <div className="flex-shrink-0">
                                <div className="w-8 h-8 rounded-full bg-green-500/20 border border-green-500/50 flex items-center justify-center text-green-400 font-bold text-sm">
                                    3
                                </div>
                            </div>
                            <div className="flex-1">
                                <h3 className="text-sm font-bold text-white mb-1">Claim Your Tokens</h3>
                                <p className="text-xs text-gray-400">
                                    Get {FAUCET_ETH_USD_VALUE.toFixed(2)} USD worth of ETH + 100K FATHOM tokens for free
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Info Box */}
                    <div className="p-4 bg-electric-blue/10 rounded-lg border border-electric-blue/20 mb-6">
                        <div className="flex items-start gap-2">
                            <svg className="w-5 h-5 text-electric-blue flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <div className="text-xs text-gray-300">
                                <p className="font-bold text-electric-blue mb-1">Why Farcaster?</p>
                                <p className="text-gray-400">
                                    Farcaster is a decentralized social network built on Ethereum. By using our referral link, you help support the Fathom ecosystem while getting started!
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Faucet Contents & Address */}
                    {FAUCET_CONTRACT_ADDRESS && (
                        <div className="pt-6 border-t border-white/10 space-y-3">
                            <div className="p-3 bg-white/5 rounded-lg border border-white/5">
                                <div className="text-[10px] text-gray-500 mb-2 text-center">Faucet Contents</div>
                                <div className="flex items-center justify-between text-xs">
                                    <div className="text-gray-400">FATHOM</div>
                                    <div className="font-bold text-electric-blue font-mono">
                                        {faucetStats !== undefined
                                            ? `${(displayBalance / 1_000_000).toFixed(2)}M`
                                            : 'Loading...'}
                                    </div>
                                </div>
                                <div className="flex items-center justify-between text-xs mt-1">
                                    <div className="text-gray-400">ETH</div>
                                    <div className="font-bold text-purple-400 font-mono">
                                        {faucetStats !== undefined
                                            ? `${displayEthBalance.toFixed(4)}`
                                            : 'Loading...'}
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center justify-center gap-2">
                                <CopyButton
                                    text={FAUCET_CONTRACT_ADDRESS}
                                    address={FAUCET_CONTRACT_ADDRESS}
                                    label="Faucet"
                                    className="px-2 py-1 text-[10px]"
                                />
                                <a
                                    href={`${BASE_EXPLORER_URL}/address/${FAUCET_CONTRACT_ADDRESS}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-gray-500 hover:text-electric-blue transition-colors"
                                    title="View on Basescan"
                                >
                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                    </svg>
                                </a>
                            </div>
                        </div>
                    )}

                    {/* Alternative: Base App */}
                    <div className="pt-6 border-t border-white/10">
                        <p className="text-xs text-gray-500 text-center mb-3">
                            Don't have Farcaster? Try the Base app instead:
                        </p>
                        <a
                            href="https://base.org/ecosystem"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block text-center px-4 py-2 bg-white/5 hover:bg-white/10 text-gray-300 font-bold text-xs rounded-lg border border-white/10 transition-all duration-300"
                        >
                            Learn about Base →
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}

