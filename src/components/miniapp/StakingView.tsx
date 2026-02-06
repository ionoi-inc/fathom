'use client';

import { useFarcasterMiniApp } from '@/components/FarcasterMiniAppProvider';
import { useMcapStatus } from '@/hooks/useMcapStatus';
import { useSchedulerStatus } from '@/hooks/useSchedulerStatus';
import { useStakingEVM } from '@/hooks/useStakingEVM';
import { FATHOM_TOKEN_ADDRESS } from '@/lib/constants';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { erc20Abi, formatUnits } from 'viem';
import { useAccount, useConnect, useConnectors, useReadContract, useWaitForTransactionReceipt } from 'wagmi';

export function StakingView() {
    const { isConnected, address } = useAccount();
    const { connect, isPending: isConnecting, error: connectError } = useConnect();
    const connectors = useConnectors();
    const { isMiniApp, fid } = useFarcasterMiniApp();
    const [stakeAmount, setStakeAmount] = useState("");
    const [lockPeriod, setLockPeriod] = useState(1); // Default to 1 day
    const [isComposingCast, setIsComposingCast] = useState(false);

    const {
        totalStaked,
        totalPending,
        stakeCount,
        positions,
        walletBalance: hookWalletBalance,
        allowance,
        totalWeightedStake,
        stake,
        unstake,
        claimAll,
        approve,
        refresh: refreshPositions,
        isLoading
    } = useStakingEVM(fid);

    const { mcapStatus, isLoading: isLoadingMcap } = useMcapStatus();
    const { status: schedulerStatus, formattedTimeRemaining } = useSchedulerStatus();
    const currentMcap = mcapStatus?.currentMcap || 0;
    const mcapTiers = mcapStatus?.tiersConfig || [];

    // Format wei to ether
    const formatEther = (wei: string): number => {
        try {
            return Number(BigInt(wei || '0')) / 1e18;
        } catch {
            return 0;
        }
    };

    // Get FATHOM balance (use hook's balance if available, otherwise read directly)
    const { data: walletBalance, isLoading: isLoadingBalance, refetch: refetchBalance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: address ? [address] : undefined,
        query: { enabled: !!address }
    });

    // Use hook's balance if available, otherwise use direct read
    const balance = hookWalletBalance && parseFloat(hookWalletBalance) > 0
        ? hookWalletBalance
        : (walletBalance ? formatUnits(walletBalance as bigint, 18) : '0');

    const [timeRemaining, setTimeRemaining] = useState<Record<number, string>>({});

    // Use exact contract lock period constants (in seconds) to match contract requirements
    const lockOptions = [
        { d: 1, seconds: 86400, m: "1.0x", label: "1D" },      // 1 day = 86400 seconds
        { d: 3, seconds: 259200, m: "1.1x", label: "3D" },     // 3 days = 259200 seconds
        { d: 7, seconds: 604800, m: "1.3x", label: "7D" },     // 7 days = 604800 seconds
        { d: 14, seconds: 1209600, m: "1.6x", label: "14D" },  // 14 days = 1209600 seconds
        { d: 30, seconds: 2592000, m: "2.0x", label: "30D" }  // 30 days = 2592000 seconds
    ];

    const currentMultiplier = lockOptions.find(o => o.d === lockPeriod)?.m || "1.0x";

    // Calculate time remaining for each position
    useEffect(() => {
        const updateTimers = () => {
            const now = Date.now();
            const newTimeRemaining: Record<number, string> = {};

            positions.forEach((position) => {
                const remaining = position.unlockTime - now;
                if (remaining > 0) {
                    const days = Math.floor(remaining / (1000 * 60 * 60 * 24));
                    const hours = Math.floor((remaining % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                    const minutes = Math.floor((remaining % (1000 * 60 * 60)) / (1000 * 60));

                    if (days > 0) {
                        newTimeRemaining[position.index] = `${days}d ${hours}h`;
                    } else if (hours > 0) {
                        newTimeRemaining[position.index] = `${hours}h ${minutes}m`;
                    } else {
                        newTimeRemaining[position.index] = `${minutes}m`;
                    }
                } else {
                    newTimeRemaining[position.index] = 'Ready';
                }
            });

            setTimeRemaining(newTimeRemaining);
        };

        updateTimers();
        const interval = setInterval(updateTimers, 60000); // Update every minute
        return () => clearInterval(interval);
    }, [positions]);

    // Transaction state
    const [isStaking, setIsStaking] = useState(false);
    const [isApproving, setIsApproving] = useState(false);
    const [isClaiming, setIsClaiming] = useState(false);
    const [stakeTxHash, setStakeTxHash] = useState<`0x${string}` | undefined>();
    const [unstakeTxHash, setUnstakeTxHash] = useState<`0x${string}` | undefined>();
    const [claimTxHash, setClaimTxHash] = useState<`0x${string}` | undefined>();
    const [approveTxHash, setApproveTxHash] = useState<`0x${string}` | undefined>();

    // Wait for transaction receipts
    const { isLoading: isStakeWaiting, isSuccess: isStakeSuccess } = useWaitForTransactionReceipt({
        hash: stakeTxHash,
    });

    const { isLoading: isUnstakeWaiting, isSuccess: isUnstakeSuccess } = useWaitForTransactionReceipt({
        hash: unstakeTxHash,
    });

    const { isLoading: isClaimWaiting, isSuccess: isClaimSuccess } = useWaitForTransactionReceipt({
        hash: claimTxHash,
    });

    const { isLoading: isApproveWaiting, isSuccess: isApproveSuccess } = useWaitForTransactionReceipt({
        hash: approveTxHash,
    });

    // Pending LP Fees State
    const [pendingFees, setPendingFees] = useState<any>(null);
    const [loadingPendingFees, setLoadingPendingFees] = useState(true);

    // Calculate total pending: staking contract + pending LP fees (stakers portion)
    const pendingInStakingContract = parseFloat(totalPending || '0');
    const pendingLPFees = pendingFees ? formatEther(pendingFees.totalWETH) : 0;
    const pendingLPForStakers = pendingFees && pendingFees.breakdown?.thresholdsMet
        ? formatEther(pendingFees.breakdown.wethForStaking)
        : 0;
    const pendingLPForBurn = pendingFees && pendingFees.breakdown?.thresholdsMet
        ? formatEther(pendingFees.breakdown.wethForBurn)
        : 0;
    const pendingLPForTreasury = pendingFees && pendingFees.breakdown?.thresholdsMet
        ? formatEther(pendingFees.breakdown.wethForTreasury)
        : pendingLPFees; // If thresholds not met, all goes to treasury
    const totalPendingAll = pendingInStakingContract + pendingLPForStakers;

    // Global Rewards Tracker State
    const [totalDistributed, setTotalDistributed] = useState<number>(0);
    const [loadingTotalDistributed, setLoadingTotalDistributed] = useState(true);

    // Fetch pending LP fees
    useEffect(() => {
        const fetchPendingFees = async () => {
            setLoadingPendingFees(true);
            try {
                const response = await fetch('/api/fees/claim/check', { cache: 'no-store' });
                if (response.ok) {
                    const data = await response.json();
                    if (data && typeof data.totalWETH !== 'undefined') {
                        setPendingFees(data);
                    }
                }
            } catch (error) {
                console.error('Failed to fetch pending fees:', error);
            } finally {
                setLoadingPendingFees(false);
            }
        };

        fetchPendingFees();
        // Refresh every 30 seconds to catch new distributions quickly
        const interval = setInterval(fetchPendingFees, 30 * 1000);
        return () => clearInterval(interval);
    }, []);

    // Compose cast after successful staking
    const handleComposeCast = async () => {
        if (!isMiniApp || !fid) return;

        try {
            setIsComposingCast(true);
            const { sdk } = await import('@farcaster/miniapp-sdk');
            const miniappUrl = typeof window !== 'undefined'
                ? `${window.location.origin}/miniapp/mint?tab=staking`
                : 'https://fathomtheabyss.xyz/miniapp/mint?tab=staking';

            await sdk.actions.composeCast({
                text: `Just staked $FATHOM to earn protocol rewards! Keep MCAP above $25K to unlock staking rewards 💎 @fathomabyss.eth`,
                embeds: [miniappUrl],
            });
        } catch (error) {
            console.error('[Staking] Failed to compose cast:', error);
        } finally {
            setIsComposingCast(false);
        }
    };

    // Refresh positions after successful transactions
    useEffect(() => {
        if (isStakeSuccess) {
            toast.success("Stake transaction confirmed!");
            setStakeAmount("");
            // Refresh balance immediately
            refetchBalance();

            // Show compose cast option after successful staking
            if (isMiniApp && fid) {
                setTimeout(async () => {
                    await handleComposeCast();
                }, 1000);
            }

            // Refresh positions after delay to allow indexing
            setTimeout(() => {
                refreshPositions();
                refetchBalance(); // Refresh balance again after positions update
            }, 5000);
            setStakeTxHash(undefined);
        }
    }, [isStakeSuccess, refreshPositions, refetchBalance, isMiniApp, fid]);

    useEffect(() => {
        if (isUnstakeSuccess) {
            toast.success("Unstake transaction confirmed!");
            refetchBalance();
            setTimeout(() => {
                refreshPositions();
                refetchBalance();
            }, 5000);
            setUnstakeTxHash(undefined);
        }
    }, [isUnstakeSuccess, refreshPositions, refetchBalance]);

    useEffect(() => {
        if (isClaimSuccess) {
            toast.success("Rewards claimed successfully!");
            refetchBalance();
            setTimeout(() => {
                refreshPositions();
                refetchBalance();
            }, 3000);
            setClaimTxHash(undefined);
        }
    }, [isClaimSuccess, refreshPositions, refetchBalance]);

    // Refresh allowance after approval succeeds
    useEffect(() => {
        if (isApproveSuccess) {
            toast.success("Approval confirmed!");
            setTimeout(() => {
                refreshPositions();
            }, 3000);
            setApproveTxHash(undefined);
        }
    }, [isApproveSuccess, refreshPositions]);

    const handleApprove = async () => {
        if (!isConnected || !stakeAmount) return;

        setIsApproving(true);
        try {
            const txHash = await approve(stakeAmount);
            if (txHash) {
                setApproveTxHash(txHash as `0x${string}`);
                toast.success("Approval transaction submitted!");
            }
        } catch (error: any) {
            console.error('Approval failed:', error);
            toast.error(error?.message || 'Approval failed');
            setIsApproving(false);
        }
    };

    const handleStake = async () => {
        if (!isConnected) {
            toast.error('Connect wallet to stake');
            return;
        }
        if (!stakeAmount || parseFloat(stakeAmount) <= 0) {
            toast.error('Enter a valid amount');
            return;
        }

        // Check if approval is needed
        const amountFloat = parseFloat(stakeAmount);
        const allowanceFloat = parseFloat(allowance || '0');
        if (allowanceFloat < amountFloat) {
            toast.error(`Insufficient allowance. Please approve first. Current: ${allowanceFloat.toFixed(2)}, Required: ${amountFloat}`);
            return;
        }

        setIsStaking(true);
        try {
            const selectedOption = lockOptions.find(opt => opt.d === lockPeriod);
            if (!selectedOption) {
                toast.error('Invalid lock period selected');
                setIsStaking(false);
                return;
            }
            const txHash = await stake(stakeAmount, selectedOption.seconds);
            if (txHash) {
                setStakeTxHash(txHash as `0x${string}`);
                toast.success("Stake transaction submitted!");
            }
        } catch (error: any) {
            console.error('Staking failed:', error);
            toast.error(error?.message || 'Staking failed');
        } finally {
            setIsStaking(false);
        }
    };

    const handleClaim = async () => {
        setIsClaiming(true);
        try {
            const txHash = await claimAll();
            if (txHash) {
                setClaimTxHash(txHash as `0x${string}`);
                toast.success("Claim transaction submitted!");
            }
        } catch (error: any) {
            console.error('Claiming failed:', error);
            toast.error(error?.message || 'Claiming failed');
        } finally {
            setIsClaiming(false);
        }
    };

    const handleUnstake = async (index: number) => {
        try {
            const txHash = await unstake(index);
            if (txHash) {
                setUnstakeTxHash(txHash as `0x${string}`);
                toast.success("Unstake transaction submitted!");
            }
        } catch (error: any) {
            console.error('Failed to unstake:', error);
            toast.error(error?.message || 'Unstaking failed');
        }
    };

    // Check if approval is needed
    const needsApproval = isConnected && stakeAmount && parseFloat(stakeAmount) > 0 && parseFloat(allowance || '0') < parseFloat(stakeAmount);
    const isProcessing = isStaking || isStakeWaiting || isApproving || isApproveWaiting || isUnstakeWaiting || isClaiming || isClaimWaiting;

    return (
        <div className="flex flex-col gap-4 py-2">
            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 gap-3">
                <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-4">
                    <div className="text-[10px] font-mono text-gray-500 uppercase mb-1">Global TVL</div>
                    <div className="text-xl font-black text-white">
                        {parseFloat(totalWeightedStake || '0').toLocaleString(undefined, { maximumFractionDigits: 0 })} <span className="text-[10px] text-gray-500">FATHOM</span>
                    </div>
                    <div className="text-[10px] font-mono text-biolum-cyan mt-1">
                        {((parseFloat(totalWeightedStake || '0') / 100_000_000_000) * 100).toFixed(3)}% of supply
                    </div>
                </div>
                <div className="bg-black/40 backdrop-blur-md border border-biolum-cyan/20 rounded-2xl p-4">
                    <div className="text-[10px] font-mono text-biolum-cyan uppercase mb-1">Your Staked</div>
                    <div className="text-xl font-black text-biolum-cyan">
                        {parseFloat(totalStaked || '0').toLocaleString(undefined, { maximumFractionDigits: 2 })} <span className="text-[10px] text-gray-500">FATHOM</span>
                    </div>
                </div>
            </div>

            {/* Off-Market Supply Card */}
            <div className="bg-black/40 backdrop-blur-md border border-purple-500/30 rounded-2xl p-4">
                <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm">🔒</span>
                    <span className="text-[10px] font-mono text-purple-400 uppercase tracking-wider">Off-Market Supply</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                        <div className="text-lg font-black text-white">30%</div>
                        <div className="text-[9px] font-mono text-gray-500">Vaulted</div>
                    </div>
                    <div>
                        <div className="text-lg font-black text-biolum-cyan">
                            {((parseFloat(totalWeightedStake || '0') / 100_000_000_000) * 100).toFixed(2)}%
                        </div>
                        <div className="text-[9px] font-mono text-gray-500">Staked</div>
                    </div>
                    <div>
                        <div className="text-lg font-black text-purple-400">
                            {(30 + (parseFloat(totalWeightedStake || '0') / 100_000_000_000) * 100).toFixed(2)}%
                        </div>
                        <div className="text-[9px] font-mono text-gray-500">Total</div>
                    </div>
                </div>
                <div className="mt-2 text-[9px] font-mono text-gray-500 text-center">
                    Only {(100 - 30 - (parseFloat(totalWeightedStake || '0') / 100_000_000_000) * 100).toFixed(1)}% circulating on market
                </div>
            </div>

            {/* Global Rewards Tracker */}
            <div className="bg-black/40 backdrop-blur-md border border-biolum-cyan/30 rounded-2xl p-5 shadow-xl">
                <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 rounded-full bg-biolum-cyan/20 flex items-center justify-center border border-biolum-cyan/30">
                        <span className="text-sm">📊</span>
                    </div>
                    <h3 className="text-sm font-black text-white uppercase tracking-wider">Global Rewards Tracker</h3>
                </div>
                <div className="space-y-4">
                    <div className="flex justify-between items-center">
                        <span className="text-xs text-gray-500 font-mono uppercase">Total Distributed</span>
                        <span className="text-lg font-black text-white">
                            {loadingTotalDistributed ? (
                                <span className="text-[10px] text-gray-500">Loading...</span>
                            ) : (
                                <>
                                    {totalDistributed.toFixed(6)} <span className="text-xs text-gray-500">WETH</span>
                                </>
                            )}
                        </span>
                    </div>
                    <div className="flex justify-between items-center pt-3 border-t border-white/10">
                        <span className="text-xs text-gray-500 font-mono uppercase">Currently Pending</span>
                        <span className="text-lg font-black text-biolum-cyan">
                            {totalPendingAll.toFixed(6)} <span className="text-xs text-gray-500">WETH</span>
                        </span>
                    </div>
                </div>
            </div>

            {/* MCAP Status Card - Encourage keeping above $25k */}
            {isConnected && (
                <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-5 shadow-xl">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-8 h-8 rounded-full bg-biolum-cyan/20 flex items-center justify-center border border-biolum-cyan/30">
                            <span className="text-sm">📊</span>
                        </div>
                        <h3 className="text-sm font-black text-white uppercase tracking-wider">MCAP Status</h3>
                        {isLoadingMcap && <span className="text-[9px] text-gray-500 animate-pulse ml-auto">Loading...</span>}
                    </div>

                    <div className="space-y-4">
                        {/* Current Market Cap */}
                        <div className="p-3 rounded-lg bg-white/5 border border-white/10">
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-[10px] text-gray-500 font-mono uppercase">Current Market Cap</span>
                                <span className="text-lg font-bold text-white">${currentMcap.toLocaleString()}</span>
                            </div>
                            <div className="w-full h-2 bg-black/40 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-biolum-cyan transition-all duration-500"
                                    style={{ width: `${Math.min((currentMcap / 100000) * 100, 100)}%` }}
                                />
                            </div>
                            {currentMcap < 25000 && (
                                <div className="mt-2 p-2 rounded bg-yellow-500/10 border border-yellow-500/30">
                                    <p className="text-[9px] font-mono text-yellow-400 leading-relaxed">
                                        ⚠️ <span className="font-bold">Keep MCAP above $25K to unlock staking rewards!</span> Need ${(25000 - currentMcap).toLocaleString()} more.
                                    </p>
                                </div>
                            )}
                            {currentMcap >= 25000 && (
                                <div className="mt-2 p-2 rounded bg-green-500/10 border border-green-500/30">
                                    <p className="text-[9px] font-mono text-green-400 leading-relaxed">
                                        ✓ <span className="font-bold">MCAP threshold met! Staking rewards are active.</span> Keep it above $25K to continue earning.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Revenue Sharing Tiers */}
                        <div className="space-y-2">
                            <span className="text-[10px] font-mono text-gray-500 block">REVENUE SHARING TIERS</span>
                            <p className="text-[9px] text-gray-400 font-mono leading-relaxed">
                                Keep MCAP above $25K to unlock fee distribution. Higher MCAP = higher rewards:
                            </p>
                            {mcapTiers.map((tier, idx) => {
                                const isActive = currentMcap >= tier.threshold;
                                return (
                                    <div
                                        key={idx}
                                        className={`flex items-center justify-between p-2 rounded-lg border text-xs ${isActive
                                            ? 'bg-white/5 border-biolum-cyan/30'
                                            : 'bg-transparent border-white/5 opacity-40'
                                            }`}
                                    >
                                        <div className="flex items-center gap-2">
                                            <div className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-biolum-cyan' : 'bg-gray-700'}`} />
                                            <span className={`font-bold ${isActive ? 'text-white' : 'text-gray-500'}`}>{tier.label}</span>
                                        </div>
                                        <div className="flex items-center gap-3 text-right">
                                            <span className="text-[9px] font-mono text-gray-500">${tier.threshold.toLocaleString()}+</span>
                                            <span className={`font-bold ${isActive ? 'text-biolum-cyan' : 'text-gray-600'}`}>{tier.share}%</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Pending LP Fees Card */}
            {isConnected && pendingFees && (
                <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-5 shadow-xl">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-8 h-8 rounded-full bg-purple-500/20 flex items-center justify-center border border-purple-500/30">
                            <span className="text-sm">💰</span>
                        </div>
                        <h3 className="text-sm font-black text-white uppercase tracking-wider">Pending LP Fees</h3>
                    </div>
                    <div className="space-y-3">
                        <div className="flex flex-col gap-2">
                            <div className="flex justify-between items-center">
                                <span className="text-xs text-gray-500 font-mono uppercase">Total WETH</span>
                                <span className="text-lg font-black text-white">
                                    {pendingLPFees.toLocaleString(undefined, { maximumFractionDigits: 6 })} <span className="text-xs text-gray-500">WETH</span>
                                </span>
                            </div>
                            {schedulerStatus && schedulerStatus.initialized && schedulerStatus.isRunning && (
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-gray-500 font-mono uppercase">Time until threshold check</span>
                                    <span className="text-lg font-black text-blue-400 font-mono">
                                        {formattedTimeRemaining}
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Threshold Status - Encourage keeping above $25k */}
                        <div className={`p-3 rounded-lg border ${pendingFees.breakdown?.thresholdsMet ? 'bg-green-500/10 border-green-500/30' : 'bg-yellow-500/10 border-yellow-500/30'}`}>
                            {pendingFees.breakdown?.thresholdsMet ? (
                                <div className="text-xs font-mono text-green-400">
                                    ✓ <span className="font-bold">Distribution Enabled!</span> Will be split on next claim. Keep MCAP above $25K!
                                </div>
                            ) : (
                                <div className="text-xs font-mono text-yellow-400">
                                    ⚠️ <span className="font-bold">Keep MCAP above $25K to unlock staking rewards!</span> Need ${(25000 - currentMcap).toLocaleString()} more. All fees currently go to Treasury.
                                </div>
                            )}
                        </div>

                        {pendingFees.breakdown && (
                            <>
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-gray-500 font-mono uppercase">To Stakers</span>
                                    <span className={`text-lg font-black ${pendingFees.breakdown.thresholdsMet ? 'text-biolum-cyan' : 'text-gray-500'}`}>
                                        {pendingLPForStakers.toLocaleString(undefined, { maximumFractionDigits: 6 })} <span className="text-xs text-gray-500">WETH</span>
                                        {!pendingFees.breakdown.thresholdsMet && <span className="text-[9px] ml-1">(if thresholds met)</span>}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-gray-500 font-mono uppercase">To Burn</span>
                                    <span className={`text-lg font-black ${pendingFees.breakdown.thresholdsMet ? 'text-red-400' : 'text-gray-500'}`}>
                                        {pendingLPForBurn.toLocaleString(undefined, { maximumFractionDigits: 6 })} <span className="text-xs text-gray-500">WETH</span>
                                        {!pendingFees.breakdown.thresholdsMet && <span className="text-[9px] ml-1">(if thresholds met)</span>}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-gray-500 font-mono uppercase">To Treasury</span>
                                    <span className="text-lg font-black text-purple-400">
                                        {pendingLPForTreasury.toLocaleString(undefined, { maximumFractionDigits: 6 })} {!pendingFees.breakdown.thresholdsMet && <span className="text-xs">(100%)</span>} <span className="text-xs text-gray-500">WETH</span>
                                    </span>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* Stake Manager */}
            <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-5 shadow-xl">
                <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 rounded-full bg-biolum-cyan/20 flex items-center justify-center border border-biolum-cyan/30">
                        <span className="text-sm">⚓</span>
                    </div>
                    <h2 className="text-sm font-black text-white uppercase tracking-wider">Stake Tokens</h2>
                </div>

                {/* Balance Display */}
                {isConnected && address && (
                    <div className="mb-4 p-4 bg-biolum-cyan/10 rounded-lg border border-biolum-cyan/20">
                        <div className="flex items-center justify-between">
                            <div className="text-xs text-gray-400 font-mono uppercase">Your FATHOM Balance</div>
                            <div className="text-lg font-black text-biolum-cyan">
                                {isLoadingBalance || walletBalance === undefined
                                    ? 'Loading...'
                                    : Number(balance).toLocaleString(undefined, { maximumFractionDigits: 2 })} <span className="text-xs text-gray-500">FATHOM</span>
                            </div>
                        </div>
                    </div>
                )}

                <div className="space-y-4">
                    {/* Amount Input */}
                    <div className="space-y-2">
                        <div className="flex justify-between text-[10px] font-mono text-gray-400 mb-1">
                            <label>STAKE AMOUNT</label>
                            {isConnected && <span>Wallet: {Number(balance).toLocaleString(undefined, { maximumFractionDigits: 2 })} FATHOM</span>}
                        </div>
                        <div className="relative">
                            <input
                                type="number"
                                value={stakeAmount}
                                onChange={(e) => setStakeAmount(e.target.value)}
                                placeholder="0.00"
                                disabled={!isConnected}
                                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-4 text-xl font-bold focus:outline-none focus:border-biolum-cyan/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                            />
                            <div className="absolute right-4 top-1/2 -translate-y-1/2 text-[10px] font-mono text-gray-500">FATHOM</div>
                        </div>
                        {/* Quick Select Buttons */}
                        {isConnected && Number(balance) > 0 && (
                            <div className="flex gap-2">
                                {[10, 25, 50, 100].map((percent) => {
                                    const amount = percent === 100
                                        ? balance
                                        : ((Number(balance) * percent) / 100).toString();
                                    return (
                                        <button
                                            key={percent}
                                            onClick={() => setStakeAmount(amount)}
                                            disabled={!balance || Number(balance) === 0}
                                            className="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-xs font-bold hover:bg-biolum-cyan/10 hover:border-biolum-cyan/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                        >
                                            {percent === 100 ? 'MAX' : `${percent}%`}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Lock Selector - Compact for mobile */}
                    <div className="space-y-2">
                        <label className="text-[10px] font-mono text-gray-500 uppercase tracking-widest pl-1">Lock Period</label>
                        <div className="grid grid-cols-5 gap-2">
                            {lockOptions.map((opt) => (
                                <button
                                    key={opt.d}
                                    onClick={() => setLockPeriod(opt.d)}
                                    className={`py-3 rounded-lg border transition-all flex flex-col items-center justify-center gap-1 ${lockPeriod === opt.d
                                        ? 'bg-biolum-cyan/10 border-biolum-cyan text-white shadow-[0_0_15px_rgba(0,217,255,0.1)]'
                                        : 'bg-white/5 border-white/5 text-gray-500'
                                        }`}
                                >
                                    <span className="text-xs font-bold">{opt.label}</span>
                                    <span className="text-[7px] opacity-60">{opt.m}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Approval Status */}
                    {isConnected && stakeAmount && parseFloat(stakeAmount) > 0 && (
                        <div className="bg-white/5 border border-white/10 rounded-xl p-3">
                            {parseFloat(allowance || '0') >= parseFloat(stakeAmount) ? (
                                <div className="flex items-center gap-2 text-green-400 text-xs font-mono">
                                    <span className="w-2 h-2 rounded-full bg-green-400" />
                                    Approved: {parseFloat(allowance || '0').toFixed(2)} FATHOM
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2 text-yellow-400 text-xs font-mono">
                                        <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
                                        Approval needed: {parseFloat(allowance || '0').toFixed(2)} / {parseFloat(stakeAmount).toFixed(2)} FATHOM
                                    </div>
                                    <button
                                        onClick={handleApprove}
                                        disabled={isApproving || isApproveWaiting || !stakeAmount || parseFloat(stakeAmount) <= 0}
                                        className="w-full py-2 rounded-lg bg-yellow-500/20 hover:bg-yellow-500/30 border border-yellow-500/50 text-yellow-400 font-bold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                    >
                                        {isApproving || isApproveWaiting ? (
                                            <>
                                                <span className="animate-spin w-4 h-4 border-2 border-yellow-400 border-t-transparent rounded-full" />
                                                Approving...
                                            </>
                                        ) : (
                                            <span>Approve FATHOM</span>
                                        )}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Action Buttons */}
                    {!isConnected ? (
                        <ConnectButton
                            connectors={connectors}
                            connect={connect}
                            isConnecting={isConnecting}
                            connectError={connectError}
                        />
                    ) : (
                        <button
                            onClick={handleStake}
                            disabled={Boolean(!stakeAmount || stakeAmount === "" || isProcessing || Number(stakeAmount) <= 0 || Number(stakeAmount) > Number(balance) || needsApproval)}
                            className={`w-full py-4 rounded-xl font-bold font-mono text-sm tracking-widest uppercase transition-all duration-300 ${stakeAmount && !isProcessing && Number(stakeAmount) > 0 && Number(stakeAmount) <= Number(balance) && !needsApproval
                                ? 'bg-biolum-cyan text-black shadow-[0_0_20px_rgba(0,217,255,0.3)]'
                                : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                                }`}
                        >
                            {isStaking || isStakeWaiting ? 'Processing...' : needsApproval ? 'Approve First' : Number(stakeAmount) > Number(balance) ? 'Insufficient Balance' : 'Confirm Stake'}
                        </button>
                    )}
                </div>
            </div>

            {/* Claims & Rewards Card */}
            <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-5 shadow-xl">
                <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 rounded-full bg-purple-500/20 flex items-center justify-center border border-purple-500/30">
                        <span className="text-sm">💎</span>
                    </div>
                    <h3 className="text-sm font-black text-white uppercase tracking-wider">Unclaimed Rewards</h3>
                </div>

                <div className="bg-white/5 rounded-xl p-4 border border-white/10 text-center mb-4">
                    <div className="text-2xl font-black text-white mb-1">
                        {pendingInStakingContract.toFixed(6)} <span className="text-xs text-gray-400">WETH</span>
                    </div>
                    <div className="text-[10px] font-mono text-gray-400 uppercase">Across {stakeCount} positions</div>
                </div>

                {pendingInStakingContract > 0 ? (
                    <button
                        onClick={handleClaim}
                        disabled={isClaiming || isClaimWaiting}
                        className="w-full py-4 rounded-xl bg-biolum-cyan text-black font-bold font-mono text-sm uppercase tracking-wider transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,217,255,0.3)] hover:shadow-[0_0_30px_rgba(0,217,255,0.5)]"
                    >
                        {isClaiming || isClaimWaiting ? (
                            <>
                                <span className="animate-spin w-4 h-4 border-2 border-black border-t-transparent rounded-full" />
                                Claiming...
                            </>
                        ) : (
                            'Harvest All Profits'
                        )}
                    </button>
                ) : (
                    <div className="w-full py-3 rounded-xl border border-gray-500/30 bg-gray-500/5 text-gray-400 font-mono text-sm uppercase tracking-wider text-center">
                        No Rewards Available
                    </div>
                )}

                <p className="mt-4 text-[9px] text-gray-500 leading-relaxed font-mono italic">
                    * Rewards are NOT auto-distributed. "Harvest All Profits" claims only YOUR rewards from all your positions.
                    Each distribution period's rewards are allocated independently - your share is reserved and not affected by others claiming.
                </p>
            </div>

            {/* Your Positions */}
            {isConnected && (
                <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-5 shadow-xl">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="w-8 h-8 rounded-full bg-biolum-cyan/20 flex items-center justify-center border border-biolum-cyan/30">
                            <span className="text-sm">⚓</span>
                        </div>
                        <h3 className="text-sm font-black text-white uppercase tracking-wider">Your Positions ({stakeCount})</h3>
                    </div>

                    {isLoading ? (
                        <div className="text-center py-8 text-gray-500 text-xs font-mono">
                            Loading positions...
                        </div>
                    ) : positions.length > 0 ? (
                        <div className="space-y-3">
                            {positions.map((position) => {
                                const isUnlocked = Date.now() >= position.unlockTime;
                                const timeRemainingStr = timeRemaining[position.index] || 'Calculating...';

                                return (
                                    <div
                                        key={position.index}
                                        className="bg-white/5 rounded-xl p-4 border border-white/10"
                                    >
                                        <div className="flex justify-between items-start mb-3">
                                            <div>
                                                <div className="text-lg font-black text-white">
                                                    {parseFloat(position.amount).toLocaleString(undefined, { maximumFractionDigits: 2 })} <span className="text-xs text-gray-500">FATHOM</span>
                                                </div>
                                                <div className="text-[10px] font-mono text-gray-500 mt-1">
                                                    Reward Bonus: {position.multiplier.toFixed(1)}x (affects WETH rewards only)
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className={`text-xs font-mono ${isUnlocked ? 'text-biolum-cyan' : 'text-gray-400'}`}>
                                                    {isUnlocked ? '🔓 Ready' : `🔒 ${timeRemainingStr}`}
                                                </div>
                                                {!isUnlocked && (
                                                    <div className="text-[9px] text-gray-500 font-mono mt-1">
                                                        Unlocks: {new Date(position.unlockTime).toLocaleDateString()}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {(() => {
                                            // Safely format pending rewards - handle both wei and already-formatted values
                                            let pendingRewardsValue: number;
                                            try {
                                                const parsed = parseFloat(position.pendingRewards);
                                                // If value is suspiciously large (> 1e10), it's likely in wei format
                                                if (parsed > 1e10) {
                                                    pendingRewardsValue = formatEther(position.pendingRewards);
                                                } else {
                                                    pendingRewardsValue = parsed;
                                                }
                                            } catch {
                                                pendingRewardsValue = 0;
                                            }

                                            return pendingRewardsValue > 0 ? (
                                                <div className="bg-biolum-cyan/10 rounded-lg p-2 mb-3 border border-biolum-cyan/20">
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-[10px] font-mono text-gray-400 uppercase">Pending Rewards</span>
                                                        <span className="text-sm font-black text-biolum-cyan">
                                                            {pendingRewardsValue.toFixed(6)} <span className="text-xs">WETH</span>
                                                        </span>
                                                    </div>
                                                </div>
                                            ) : null;
                                        })()}

                                        <button
                                            onClick={() => handleUnstake(position.index)}
                                            disabled={!isUnlocked || isUnstakeWaiting}
                                            className={`w-full py-2 rounded-lg font-mono text-xs font-bold transition-all ${isUnlocked && !isUnstakeWaiting
                                                ? 'bg-biolum-cyan text-black hover:bg-biolum-cyan/80'
                                                : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                                                }`}
                                        >
                                            {isUnstakeWaiting ? 'Processing...' : isUnlocked ? 'Unlock Position' : `Unlocks in ${timeRemainingStr}`}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="text-center py-8 text-gray-500 text-xs font-mono">
                            No active positions. Stake tokens to get started!
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

// Connect Button Component (same as MintView)
function ConnectButton({
    connectors,
    connect,
    isConnecting,
    connectError,
}: {
    connectors: readonly any[];
    connect: any;
    isConnecting: boolean;
    connectError: any;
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
            <div className="w-full py-4 px-6 rounded-lg font-bold font-mono text-sm tracking-wider uppercase text-center bg-biolum-cyan/50 text-black">
                Connecting Wallet...
            </div>
        );
    }

    return farcasterConnector ? (
        <>
            <button
                onClick={handleConnect}
                disabled={isConnecting}
                className="w-full py-4 px-6 rounded-lg font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300 disabled:opacity-50 bg-biolum-cyan hover:bg-biolum-cyan/80 text-black shadow-[0_0_20px_rgba(0,217,255,0.3)]"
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
