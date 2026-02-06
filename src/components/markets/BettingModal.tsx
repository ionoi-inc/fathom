'use client';

import { useState, useEffect } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits, formatUnits, erc20Abi } from 'viem';
import { FATHOM_TOKEN_ADDRESS } from '@/lib/constants';
import { base } from 'wagmi/chains';
import { useNFTOwnership } from '@/hooks/useNFTOwnership';

interface Market {
    id: string;
    title: string;
    category: string;
    endsIn: string;
    yesPercent: number;
    noPercent: number;
    volume: string;
}

interface BettingModalProps {
    market: Market | null;
    isOpen: boolean;
    onClose: () => void;
}

export default function BettingModal({ market, isOpen, onClose }: BettingModalProps) {
    const { address } = useAccount();
    const { ownsNFT, canAccess, blockReason } = useNFTOwnership();
    const [selectedSide, setSelectedSide] = useState<'YES' | 'NO'>('YES');
    const [betAmount, setBetAmount] = useState('1000');
    const [step, setStep] = useState<'IDLE' | 'APPROVING' | 'BETTING' | 'SUCCESS'>('IDLE');

    // Mock prediction market contract address (replace with real contract)
    const PREDICTION_MARKET_ADDRESS = "0x0000000000000000000000000000000000000000";

    // Read FTHM balance
    const { data: fthomBalance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: address ? [address] : undefined,
        query: { enabled: !!address }
    });

    // Read allowance
    const { data: allowance, refetch: refetchAllowance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'allowance',
        args: address ? [address, PREDICTION_MARKET_ADDRESS] : undefined,
        query: { enabled: !!address }
    });

    // Contract writes
    const { writeContract: writeApprove, data: approveTxHash, isPending: isApproving } = useWriteContract();
    const { writeContract: placeBet, data: betTxHash, isPending: isBetting } = useWriteContract();

    // Transaction waiters
    const { isSuccess: isApproveSuccess, isLoading: isApproveWaiting } = useWaitForTransactionReceipt({ hash: approveTxHash });
    const { isSuccess: isBetSuccess, isLoading: isBetWaiting } = useWaitForTransactionReceipt({ hash: betTxHash });

    useEffect(() => {
        if (isApproving || isApproveWaiting) setStep('APPROVING');
        else if (isBetting || isBetWaiting) setStep('BETTING');
        else if (isBetSuccess) setStep('SUCCESS');
        else setStep('IDLE');
    }, [isApproving, isApproveWaiting, isBetting, isBetWaiting, isBetSuccess]);

    const handleBet = async () => {
        if (!address || !canAccess) return;

        const amount = BigInt(parseUnits(betAmount, 18));
        const currentAllowance = (allowance as bigint) || BigInt(0);

        if (currentAllowance < amount) {
            // Approve first
            writeApprove({
                address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
                abi: erc20Abi,
                functionName: 'approve',
                args: [PREDICTION_MARKET_ADDRESS, amount],
            });
        } else {
            // TODO: Replace with actual prediction market contract call
            // For now, this is a placeholder
            console.log(`Placing bet: ${betAmount} FATHOM on ${selectedSide} for market ${market?.id}`);
            // placeBet({...})
        }
    };

    // Auto-bet after approval
    useEffect(() => {
        if (isApproveSuccess && step === 'APPROVING' && address) {
            refetchAllowance().then((result) => {
                const amount = BigInt(parseUnits(betAmount, 18));
                const updatedAllowance = (result.data as bigint) || BigInt(0);

                if (updatedAllowance >= amount) {
                    // TODO: Call actual bet function
                    console.log('Approved! Now placing bet...');
                    setStep('SUCCESS'); // Temporary for demo
                }
            });
        }
    }, [isApproveSuccess, step, address, refetchAllowance, betAmount]);

    const canPlaceBet = canAccess &&
                       Number(betAmount) > 0 &&
                       Number(formatUnits((fthomBalance as bigint) || BigInt(0), 18)) >= Number(betAmount);

    if (!isOpen || !market) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-deep-ocean/95 border border-electric-blue/30 rounded-2xl p-8 max-w-lg w-full shadow-2xl relative" onClick={(e) => e.stopPropagation()}>
                {/* Close button */}
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 text-gray-400 hover:text-white text-2xl font-thin"
                >
                    ×
                </button>

                {/* Header */}
                <div className="mb-6">
                    <span className="text-xs font-bold bg-purple-500/20 text-purple-300 px-2 py-1 rounded inline-block mb-3">
                        {market.category}
                    </span>
                    <h2 className="text-xl font-bold text-white mb-2">{market.title}</h2>
                    <p className="text-xs text-gray-400">Ends in {market.endsIn}</p>
                </div>

                {/* NFT Gating Warning */}
                {!canAccess && (
                    <div className="mb-6 p-4 bg-orange-500/20 border border-orange-500/50 rounded-lg">
                        <div className="text-sm font-mono text-orange-400">
                            {blockReason === 'NOT_CONNECTED' && '⚠️ Connect your wallet to bet'}
                            {blockReason === 'WRONG_CHAIN' && '⚠️ Switch to Base Mainnet'}
                            {blockReason === 'NO_NFT' && '⚠️ You need a Fathom NFT to bet. Visit the MINT page.'}
                        </div>
                    </div>
                )}

                {/* Current Odds */}
                <div className="mb-6 p-4 bg-white/5 rounded-lg border border-white/5">
                    <div className="text-xs text-gray-400 mb-2">Current Odds</div>
                    <div className="flex justify-between text-sm font-mono">
                        <span className="text-green-400">YES {market.yesPercent}%</span>
                        <span className="text-red-400">NO {market.noPercent}%</span>
                    </div>
                </div>

                {/* Side Selection */}
                <div className="mb-6">
                    <div className="text-xs text-gray-400 mb-2">Pick Your Side</div>
                    <div className="grid grid-cols-2 gap-3">
                        <button
                            onClick={() => setSelectedSide('YES')}
                            disabled={!canAccess}
                            className={`py-3 rounded-lg font-bold text-sm transition-all ${
                                selectedSide === 'YES'
                                    ? 'bg-green-500/30 text-green-300 border-2 border-green-500'
                                    : 'bg-white/5 text-gray-400 border border-white/10 hover:bg-white/10'
                            } ${!canAccess ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                            YES
                        </button>
                        <button
                            onClick={() => setSelectedSide('NO')}
                            disabled={!canAccess}
                            className={`py-3 rounded-lg font-bold text-sm transition-all ${
                                selectedSide === 'NO'
                                    ? 'bg-red-500/30 text-red-300 border-2 border-red-500'
                                    : 'bg-white/5 text-gray-400 border border-white/10 hover:bg-white/10'
                            } ${!canAccess ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                            NO
                        </button>
                    </div>
                </div>

                {/* Bet Amount */}
                <div className="mb-6">
                    <div className="text-xs text-gray-400 mb-2">Bet Amount (FATHOM)</div>
                    <input
                        type="number"
                        value={betAmount}
                        onChange={(e) => setBetAmount(e.target.value)}
                        disabled={!canAccess}
                        min="0"
                        step="100"
                        className={`w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white font-mono focus:outline-none focus:border-electric-blue/50 ${
                            !canAccess ? 'opacity-50 cursor-not-allowed' : ''
                        }`}
                        placeholder="1000"
                    />
                    {fthomBalance !== undefined && (
                        <div className="mt-2 text-xs text-gray-500">
                            Balance: {Number(formatUnits((fthomBalance as bigint) || BigInt(0), 18)).toLocaleString()} FATHOM
                        </div>
                    )}
                </div>

                {/* Potential Return */}
                {canAccess && Number(betAmount) > 0 && (
                    <div className="mb-6 p-4 bg-electric-blue/10 rounded-lg border border-electric-blue/20">
                        <div className="text-xs text-gray-400 mb-1">Potential Return</div>
                        <div className="text-2xl font-bold text-electric-blue">
                            {(Number(betAmount) * (selectedSide === 'YES' ? (100 / market.yesPercent) : (100 / market.noPercent))).toLocaleString(undefined, { maximumFractionDigits: 2 })} FATHOM
                        </div>
                    </div>
                )}

                {/* Action Button */}
                <button
                    onClick={handleBet}
                    disabled={!canPlaceBet || step === 'APPROVING' || step === 'BETTING' || step === 'SUCCESS'}
                    className={`w-full py-4 rounded-lg font-bold font-mono text-sm tracking-wider uppercase transition-all ${
                        step === 'SUCCESS'
                            ? 'bg-green-500/20 text-green-400 border border-green-500/50'
                            : !canPlaceBet
                                ? 'bg-gray-800 text-gray-500 cursor-not-allowed border border-white/5'
                                : 'bg-electric-blue hover:bg-electric-blue/80 text-black shadow-[0_0_20px_rgba(0,240,255,0.3)]'
                    }`}
                >
                    {step === 'IDLE' && `Place Bet on ${selectedSide}`}
                    {step === 'APPROVING' && 'Approving FATHOM...'}
                    {step === 'BETTING' && 'Placing Bet...'}
                    {step === 'SUCCESS' && 'Bet Placed!'}
                </button>

                {/* Transaction Links */}
                {(approveTxHash || betTxHash) && (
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
                        {betTxHash && (
                            <a
                                href={`https://basescan.org/tx/${betTxHash}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block text-[10px] text-gray-600 hover:text-electric-blue truncate"
                            >
                                Bet: {betTxHash}
                            </a>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
