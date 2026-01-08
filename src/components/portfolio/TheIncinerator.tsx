"use client";

import { useState, useRef } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { Transaction, PublicKey } from '@solana/web3.js';
import { createBurnInstruction, createCloseAccountInstruction, getAssociatedTokenAddress } from '@solana/spl-token';
import { toast } from 'sonner';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { TokenAsset } from '@/hooks/usePortfolio';
import { useAccount, useWriteContract } from 'wagmi';
import { parseUnits, erc20Abi } from 'viem';

interface TheIncineratorProps {
    token: TokenAsset;
    onClose: () => void;
    onSuccess: () => void;
}

export default function TheIncinerator({ token, onClose, onSuccess }: TheIncineratorProps) {
    // EVM Hooks
    const { address: evmAddress, isConnected: isEvmConnected } = useAccount();
    const { writeContractAsync } = useWriteContract();

    // Solana Hooks
    const { connection } = useConnection();
    const { publicKey, sendTransaction } = useWallet();

    const [status, setStatus] = useState<'IDLE' | 'BURNING' | 'SUCCESS'>('IDLE');

    // Animation Refs
    const containerRef = useRef<HTMLDivElement>(null);
    const fireRef = useRef<HTMLDivElement>(null);

    useGSAP(() => {
        if (status === 'BURNING') {
            gsap.to(fireRef.current, {
                opacity: 1,
                duration: 0.5,
                scale: 1.5,
                ease: "power2.in"
            });
            // Shake effect
            gsap.to(containerRef.current, {
                x: "+=5",
                yoyo: true,
                repeat: -1,
                duration: 0.05
            });
        }
    }, [status]);

    const handleBurn = async () => {
        setStatus('BURNING');

        try {
            if (token.chain === 'EVM') {
                // EVM LOGIC: Send to Dead Address
                if (!evmAddress || !writeContractAsync) return;

                const DEAD_ADDRESS = '0x000000000000000000000000000000000000dEaD';
                const amount = parseUnits(token.amount.toString(), token.decimals);

                const hash = await writeContractAsync({
                    address: token.mint as `0x${string}`,
                    abi: erc20Abi,
                    functionName: 'transfer',
                    args: [DEAD_ADDRESS, amount],
                });

                console.log("Burn (Transfer to Dead) TX:", hash);
                toast.success(`SENT ${token.symbol} TO THE ABYSS`, {
                    className: 'bg-red-900 border-red-500 text-white font-mono'
                });

            } else {
                // SOLANA LOGIC
                if (!publicKey) return;

                const mint = new PublicKey(token.mint);
                const tokenAccount = await getAssociatedTokenAddress(mint, publicKey);
                const tx = new Transaction();

                if (token.amount > 0) {
                    const rawAmount = BigInt(Math.round(token.amount * Math.pow(10, token.decimals)));
                    tx.add(createBurnInstruction(tokenAccount, mint, publicKey, rawAmount));
                }

                // Close account to reclaim rent
                tx.add(createCloseAccountInstruction(tokenAccount, publicKey, publicKey));

                const signature = await sendTransaction(tx, connection);
                await connection.confirmTransaction(signature, 'confirmed');

                toast.success(`INCINERATED ${token.symbol}. Rent Reclaimed!`, {
                    className: 'bg-red-900 border-red-500 text-white font-mono'
                });
            }

            setStatus('SUCCESS');
            setTimeout(() => {
                onSuccess();
                onClose();
            }, 2000);

        } catch (error: any) {
            console.error("Incineration Failed:", error);
            setStatus('IDLE');
            // Simplified error message
            toast.error("Incineration Failed");

            // Reset animations
            gsap.killTweensOf(containerRef.current);
            gsap.set(containerRef.current, { x: 0 });
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md">
            <div
                ref={containerRef}
                className="relative bg-black border border-red-500/50 rounded-2xl p-8 max-w-md w-full shadow-[0_0_50px_rgba(239,68,68,0.2)] overflow-hidden"
            >
                {/* Fire Animation Layer */}
                <div
                    ref={fireRef}
                    className="absolute inset-0 bg-gradient-to-t from-red-600/40 via-orange-500/20 to-transparent opacity-0 pointer-events-none z-0"
                />

                <div className="relative z-10 flex flex-col items-center text-center">
                    <div className="w-16 h-16 mb-6 rounded-full bg-red-500/10 border border-red-500 flex items-center justify-center">
                        <span className="text-3xl">🔥</span>
                    </div>

                    <h2 className="text-2xl font-bold font-mono text-red-500 mb-2 tracking-widest">
                        THE INCINERATOR
                    </h2>

                    <p className="text-gray-400 mb-6 font-mono text-sm leading-relaxed">
                        {token.chain === 'EVM' ? (
                            <>Sending <span className="text-white font-bold">{token.symbol}</span> to the Void (Dead Address) permanently.</>
                        ) : (
                            <>Permanently destroy <span className="text-white font-bold">{token.symbol}</span> and reclaim SOL rent.</>
                        )}
                    </p>

                    <div className="bg-red-900/20 border border-red-900/50 p-4 rounded-lg w-full mb-8">
                        <div className="flex justify-between text-xs font-mono text-red-400 mb-1">
                            <span>DESTINATION</span>
                            <span>{token.chain === 'EVM' ? '0x...dEaD' : 'SOLANA BURN'}</span>
                        </div>
                        <div className="flex justify-between text-xs font-mono text-red-400">
                            <span>TOKEN VALUE</span>
                            <span>${(token.valueUsd || 0).toFixed(4)}</span>
                        </div>
                    </div>

                    <div className="flex gap-4 w-full">
                        <button
                            onClick={onClose}
                            disabled={status !== 'IDLE'}
                            className="flex-1 px-4 py-3 bg-white/5 border border-white/10 rounded-lg font-mono text-sm hover:bg-white/10 transition-colors disabled:opacity-50"
                        >
                            CANCEL
                        </button>
                        <button
                            onClick={handleBurn}
                            disabled={status !== 'IDLE'}
                            className="flex-1 px-4 py-3 bg-red-600 border border-red-500 rounded-lg font-mono text-sm font-bold hover:bg-red-500 transition-all shadow-[0_0_20px_rgba(220,38,38,0.5)] disabled:opacity-50 flex items-center justify-center gap-2 group"
                        >
                            {status === 'BURNING' ? (
                                <span className="animate-pulse">BURNING...</span>
                            ) : status === 'SUCCESS' ? (
                                <span>ASHES 💀</span>
                            ) : (
                                <>
                                    <span>{token.chain === 'EVM' ? 'SEND TO ABYSS' : 'BURN IT'}</span>
                                    <span className="group-hover:translate-x-1 transition-transform">→</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
