'use client';

import { useState, useEffect } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits, formatUnits, erc20Abi } from 'viem';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { FATHOM_TOKEN_ADDRESS } from '@/lib/constants';
import { base } from 'wagmi/chains';

interface MarketEntryProps {
    onEnter: () => void;
    entryCost?: number; // Cost in FTHM
}

export default function MarketEntry({ onEnter, entryCost = 1000 }: MarketEntryProps) {
    const { address, isConnected, chain } = useAccount();
    const isMainnet = chain?.id === 8453 || chain?.id === base.id;

    // Use a simplified constant for burn address or treasury
    // In production, this would likely interact with a specific Market Contract
    const MARKET_TREASURY_ADDRESS = "0x000000000000000000000000000000000000dEaD";

    // Contract Reads
    const { data: balance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: address ? [address] : undefined,
        query: { enabled: !!address && isMainnet }
    });

    const { data: allowance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'allowance',
        args: address ? [address, MARKET_TREASURY_ADDRESS] : undefined,
        query: { enabled: !!address && isMainnet }
    });

    // Contract Writes
    const { writeContract: writeApprove, data: approveTxHash, isPending: isApproving } = useWriteContract();

    // Status State
    const [step, setStep] = useState<'IDLE' | 'APPROVING' | 'READY'>('IDLE');

    // Wait for Approve
    const { isSuccess: isApproveSuccess, isLoading: isApproveWaiting } = useWaitForTransactionReceipt({ hash: approveTxHash });

    useEffect(() => {
        if (isApproving || isApproveWaiting) setStep('APPROVING');
        else if (isApproveSuccess) setStep('READY');
        else if (allowance && (allowance as bigint) >= parseUnits(entryCost.toString(), 18)) setStep('READY');
        else setStep('IDLE');
    }, [isApproving, isApproveWaiting, isApproveSuccess, allowance, entryCost]);

    const handleApprove = () => {
        writeApprove({
            address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
            abi: erc20Abi,
            functionName: 'approve',
            args: [MARKET_TREASURY_ADDRESS, parseUnits(entryCost.toString(), 18)],
        });
    };

    // For now, "Entering" is just a state change in the parent, simulating the robust check
    // In real app, this might be a transaction to "deposit" or "stake"
    const handleEnter = () => {
        onEnter();
    };

    const hasBalance = isConnected && isMainnet && (Number(formatUnits(balance as bigint || BigInt(0), 18)) >= entryCost);

    return (
        <div className="w-full max-w-md mx-auto p-8 rounded-2xl bg-black/40 backdrop-blur-md border border-white/10 shadow-2xl relative overflow-hidden group">
            {/* Ambient Glow */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-purple-600/20 blur-[100px] rounded-full group-hover:bg-purple-600/30 transition-all duration-700"></div>

            <div className="relative z-10 text-center">
                <div className="mb-6 inline-flex items-center justify-center w-16 h-16 rounded-full bg-white/5 border border-white/10 mx-auto">
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" className="text-purple-400">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                </div>

                <h2 className="text-2xl font-bold text-white mb-2 tracking-tight">Access Prediction Arena</h2>
                <p className="text-gray-400 text-sm mb-8">
                    Enter the Fathom Prediction Market to test your foresight against the agents.
                </p>

                <div className="bg-white/5 rounded-lg p-4 mb-8 border border-white/5">
                    <div className="text-xs text-gray-500 uppercase tracking-widest mb-1">Entry Fee</div>
                    <div className="text-2xl font-mono font-bold text-electric-blue">
                        {entryCost.toLocaleString()} <span className="text-sm text-gray-400">FATHOM</span>
                    </div>
                </div>

                {!isConnected ? (
                    <div className="flex justify-center">
                        <ConnectButton />
                    </div>
                ) : !isMainnet ? (
                    <div className="text-yellow-500 text-xs font-mono p-3 bg-yellow-500/10 rounded border border-yellow-500/30">
                        ⚠️ Switch to Base Mainnet
                    </div>
                ) : !hasBalance ? (
                    <div className="text-red-400 text-xs font-mono p-3 bg-red-500/10 rounded border border-red-500/20">
                        Insufficient Balance
                    </div>
                ) : (
                    <div className="space-y-3">
                        {/* Approval Step */}
                        {step !== 'READY' && (
                            <button
                                onClick={handleApprove}
                                disabled={step === 'APPROVING'}
                                className={`w-full py-3 rounded-lg font-bold font-mono text-xs tracking-wider uppercase transition-all
                                    ${step === 'APPROVING'
                                        ? 'bg-purple-500/20 text-purple-300 border border-purple-500/50 animate-pulse'
                                        : 'bg-white/10 hover:bg-white/20 text-white border border-white/10'
                                    }
                                `}
                            >
                                {step === 'APPROVING' ? 'Approving...' : '1. Approve FATHOM'}
                            </button>
                        )}

                        {/* Enter Step (Only enabled if Approved) */}
                        <button
                            onClick={handleEnter}
                            disabled={step !== 'READY'}
                            className={`w-full py-3 rounded-lg font-bold font-mono text-xs tracking-wider uppercase transition-all
                                ${step === 'READY'
                                    ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-[0_0_20px_rgba(147,51,234,0.3)] hover:shadow-[0_0_30px_rgba(147,51,234,0.5)]'
                                    : 'bg-gray-800 text-gray-600 cursor-not-allowed'
                                }
                            `}
                        >
                            2. Enter Arena
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
