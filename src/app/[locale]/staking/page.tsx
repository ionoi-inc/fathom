"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import { useStakingEVM } from "@/hooks/useStakingEVM";
import { useMcapStatus } from "@/hooks/useMcapStatus";
import { useSchedulerStatus } from "@/hooks/useSchedulerStatus";
import { useTranslations } from "next-intl";
import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { formatUnits } from "viem";

interface PendingFeesData {
    totalWETH: string;
    breakdown: {
        wethForBurn: string;
        wethForStaking: string;
        wethForTreasury: string;
        burnPercentage: number;
        stakingPercentage: number;
        treasuryPercentage: number;
        thresholdsMet: boolean;
    };
}

export default function StakingPage() {
    const t = useTranslations("HomePage");
    const {
        isConnected,
        address,
        totalStaked,
        totalPending,
        stakeCount,
        walletBalance,
        allowance,
        totalWeightedStake,
        positions,
        approve,
        stake,
        claimAll,
        refresh: refreshPositions,
        isLoading: isLoadingPositions,
        isRateLimited,
        rateLimitCooldownRemaining,
        LOCK_1_DAY,
        LOCK_3_DAYS,
        LOCK_7_DAYS,
        LOCK_14_DAYS,
        LOCK_30_DAYS
    } = useStakingEVM();

    const { mcapStatus, isLoading: isLoadingMcap } = useMcapStatus();
    const { status: schedulerStatus, formattedTimeRemaining } = useSchedulerStatus();

    // Pending LP Fees State
    const [pendingFees, setPendingFees] = useState<PendingFeesData | null>(null);
    const [loadingPendingFees, setLoadingPendingFees] = useState(true);

    // Global Rewards Tracker State
    const [totalDistributed, setTotalDistributed] = useState<number>(0);
    const [loadingTotalDistributed, setLoadingTotalDistributed] = useState(true);

    // UI State
    const [stakeAmount, setStakeAmount] = useState("");
    const [lockPeriod, setLockPeriod] = useState(7); // default 7 days
    const [isStaking, setIsStaking] = useState(false);
    const [isApproving, setIsApproving] = useState(false);
    const [isClaiming, setIsClaiming] = useState(false);

    // Fetch pending LP fees
    useEffect(() => {
        const fetchPendingFees = async () => {
            setLoadingPendingFees(true);
            try {
                const response = await fetch('/api/fees/claim/check', { cache: 'no-store' });
                if (response.ok) {
                    const data = await response.json();
                    // Only set if we got valid data (even if it's zeros)
                    if (data && typeof data.totalWETH !== 'undefined') {
                        setPendingFees(data);
                    } else {
                        console.error('Invalid response format from pending fees API');
                        setPendingFees(null);
                    }
                } else {
                    console.error('Failed to fetch pending fees:', response.status, response.statusText);
                    setPendingFees(null);
                }
            } catch (error) {
                console.error('Failed to fetch pending fees:', error);
                setPendingFees(null);
            } finally {
                setLoadingPendingFees(false);
            }
        };

        fetchPendingFees();
        // Refresh every 30 seconds to catch new distributions quickly
        const interval = setInterval(fetchPendingFees, 30 * 1000);
        return () => clearInterval(interval);
    }, []);

    // Fetch total distributed rewards
    useEffect(() => {
        const fetchTotalDistributed = async () => {
            setLoadingTotalDistributed(true);
            try {
                const response = await fetch('/api/staking/distribution/stats', { cache: 'no-store' });
                if (response.ok) {
                    const data = await response.json();
                    if (data.recentDistributions && Array.isArray(data.recentDistributions)) {
                        const total = data.recentDistributions.reduce(
                            (sum: number, dist: any) => {
                                try {
                                    return sum + parseFloat(formatUnits(BigInt(dist.distributedToStakers || '0'), 18));
                                } catch {
                                    return sum;
                                }
                            },
                            0
                        );
                        setTotalDistributed(total);
                    }
                }
            } catch (error) {
                console.error('Failed to fetch total distributed:', error);
            } finally {
                setLoadingTotalDistributed(false);
            }
        };

        fetchTotalDistributed();
        const interval = setInterval(fetchTotalDistributed, 15 * 60 * 1000);
        return () => clearInterval(interval);
    }, []);

    // Format wei to ether
    const formatEther = (wei: string): number => {
        try {
            return Number(BigInt(wei || '0')) / 1e18;
        } catch {
            return 0;
        }
    };

    // Calculate total pending: staking contract + pending LP fees (stakers portion)
    const pendingInStakingContract = parseFloat(totalPending || '0');
    const pendingLPFees = pendingFees ? formatEther(pendingFees.totalWETH) : 0;
    const pendingLPForStakers = pendingFees && pendingFees.breakdown.thresholdsMet
        ? formatEther(pendingFees.breakdown.wethForStaking)
        : 0;
    const totalPendingAll = pendingInStakingContract + pendingLPForStakers;

    // Use exact contract constants to avoid precision issues
    const lockOptions = useMemo(() => {
        const lock1Day = Number(LOCK_1_DAY || 86400);
        const lock3Days = Number(LOCK_3_DAYS || 259200);
        const lock7Days = Number(LOCK_7_DAYS || 604800);
        const lock14Days = Number(LOCK_14_DAYS || 1209600);
        const lock30Days = Number(LOCK_30_DAYS || 2592000);

        return [
            { d: 1, seconds: lock1Day, m: "1.0x", desc: "Day Trade" },
            { d: 3, seconds: lock3Days, m: "1.1x", desc: "Swing" },
            { d: 7, seconds: lock7Days, m: "1.3x", desc: "Weekly" },
            { d: 14, seconds: lock14Days, m: "1.6x", desc: "Fortnightly" },
            { d: 30, seconds: lock30Days, m: "2.0x", desc: "Monthly" }
        ];
    }, [LOCK_1_DAY, LOCK_3_DAYS, LOCK_7_DAYS, LOCK_14_DAYS, LOCK_30_DAYS]);

    const currentMcap = mcapStatus?.currentMcap || 0;
    const currentTier = mcapStatus?.currentTier || { label: "Inactive", threshold: 0, share: 0, color: "text-gray-500" };
    const mcapTiers = mcapStatus?.tiersConfig || [];

    const handleApprove = async () => {
        if (!isConnected) {
            toast.error("Connect wallet to approve");
            return;
        }
        if (!stakeAmount || parseFloat(stakeAmount) <= 0) {
            toast.error("Enter a valid amount first");
            return;
        }

        setIsApproving(true);
        try {
            const hash = await approve(stakeAmount);
            toast.success("Approval transaction submitted!");
            // Wait a bit for the transaction to be confirmed
            setTimeout(() => {
                refreshPositions();
            }, 3000);
        } catch (e: any) {
            console.error(e);
            toast.error(e.message || "Approval failed");
        } finally {
            setIsApproving(false);
        }
    };

    const handleStake = async () => {
        if (!isConnected) {
            toast.error("Connect wallet to stake");
            return;
        }
        if (!stakeAmount || parseFloat(stakeAmount) <= 0) {
            toast.error("Enter a valid amount");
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
            // Use exact contract lock period constants
            const selectedOption = lockOptions.find(opt => opt.d === lockPeriod);
            if (!selectedOption) {
                toast.error("Invalid lock period selected");
                setIsStaking(false);
                return;
            }
            await stake(stakeAmount, selectedOption.seconds);
            toast.success("Stake transaction submitted!");
            setStakeAmount("");
            // Refresh positions after staking with a longer delay to avoid rate limiting
            setTimeout(() => {
                refreshPositions();
            }, 5000); // Wait 5 seconds for transaction to be indexed and to avoid rate limits
        } catch (e: any) {
            console.error(e);
            toast.error(e.message || "Staking failed");
        } finally {
            setIsStaking(false);
        }
    };

    const handleClaim = async () => {
        setIsClaiming(true);
        try {
            await claimAll();
            toast.success("Rewards claimed successfully!");
        } catch (e: any) {
            console.error(e);
            toast.error(e.message || "Claiming failed");
        } finally {
            setIsClaiming(false);
        }
    };

    return (
        <main className="min-h-screen bg-void-black text-white relative overflow-hidden font-sans">
            {/* Background Ambience */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-blue-900/20 via-void-black to-void-black -z-10" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,_var(--tw-gradient-stops))] from-biolum-cyan/5 via-transparent to-transparent -z-10" />

            <FloatingHeader />

            <div className="pt-32 px-6 max-w-7xl mx-auto pb-20">
                {/* Header Section */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col md:flex-row justify-between items-end gap-6 mb-12"
                >
                    <div>
                        <h1 className="text-5xl md:text-7xl font-bold tracking-tighter mb-4">
                            STAKING <span className="text-biolum-cyan">VAULTS</span>
                        </h1>
                        <p className="text-gray-400 font-mono text-lg max-w-2xl mb-4">
                            Lock $FATHOM to earn protocol revenue and increase your governance weight.
                            Rewards scale with protocol Market Cap.
                        </p>
                        <div className="bg-biolum-cyan/10 border border-biolum-cyan/30 rounded-xl p-4 max-w-2xl">
                            <p className="text-sm text-biolum-cyan font-mono">
                                <span className="font-bold">💰 Dynamic Fee Distribution:</span> When FATHOM's Market Cap reaches <span className="font-bold text-white">$25,000+</span>,
                                LP fees automatically split based on MCAP tier:
                            </p>
                            <ul className="text-xs text-biolum-cyan font-mono mt-2 ml-4 space-y-1">
                                <li>• <span className="text-white font-bold">Tier 1 ($25k-$50k):</span> 7.5% to Stakers, 7.5% to Burn, 85% to Treasury</li>
                                <li>• <span className="text-white font-bold">Tier 2 ($50k-$100k):</span> 15% to Stakers, 15% to Burn, 70% to Treasury</li>
                                <li>• <span className="text-white font-bold">Tier 3 ($100k+):</span> 33% to Stakers, 33% to Burn, 34% to Treasury</li>
                            </ul>
                            <p className="text-xs text-biolum-cyan font-mono mt-2">
                                Below $25K, all fees go to Treasury until thresholds are met.
                            </p>
                        </div>
                    </div>

                    {/* Stats Summary */}
                    <div className="flex flex-col gap-4">
                        <div className="flex gap-4">
                            <div className="glass-panel p-4 rounded-xl border-white/5 flex flex-col items-end">
                                <span className="text-[10px] font-mono text-gray-500 uppercase tracking-widest">Global TVL</span>
                                <span className="text-2xl font-bold text-white tracking-tight">
                                    {parseFloat(totalWeightedStake || '0').toLocaleString(undefined, { maximumFractionDigits: 0 })} $FATHOM
                                </span>
                                <span className="text-xs font-mono text-biolum-cyan">
                                    {((parseFloat(totalWeightedStake || '0') / 100_000_000_000) * 100).toFixed(3)}% of supply
                                </span>
                            </div>
                            <div className="glass-panel p-4 rounded-xl border-biolum-cyan/20 flex flex-col items-end">
                                <span className="text-[10px] font-mono text-biolum-cyan uppercase tracking-widest">Your Staked</span>
                                <span className="text-2xl font-bold text-biolum-cyan tracking-tight">
                                    {parseFloat(totalStaked || '0').toLocaleString(undefined, { maximumFractionDigits: 2 })} $FATHOM
                                </span>
                            </div>
                        </div>
                        {/* Off-Market Supply */}
                        <div className="glass-panel p-4 rounded-xl border-purple-500/30 bg-gradient-to-r from-purple-500/10 to-transparent">
                            <div className="flex items-center gap-2 mb-2">
                                <span>🔒</span>
                                <span className="text-xs font-mono text-purple-400 uppercase tracking-wider">Off-Market Supply</span>
                            </div>
                            <div className="flex gap-6 text-center">
                                <div>
                                    <div className="text-xl font-bold text-white">30%</div>
                                    <div className="text-[10px] font-mono text-gray-500">Vaulted</div>
                                </div>
                                <div>
                                    <div className="text-xl font-bold text-biolum-cyan">
                                        {((parseFloat(totalWeightedStake || '0') / 100_000_000_000) * 100).toFixed(2)}%
                                    </div>
                                    <div className="text-[10px] font-mono text-gray-500">Staked</div>
                                </div>
                                <div>
                                    <div className="text-xl font-bold text-purple-400">
                                        {(30 + (parseFloat(totalWeightedStake || '0') / 100_000_000_000) * 100).toFixed(2)}%
                                    </div>
                                    <div className="text-[10px] font-mono text-gray-500">Total Off-Market</div>
                                </div>
                                <div>
                                    <div className="text-xl font-bold text-green-400">
                                        {(100 - 30 - (parseFloat(totalWeightedStake || '0') / 100_000_000_000) * 100).toFixed(1)}%
                                    </div>
                                    <div className="text-[10px] font-mono text-gray-500">Circulating</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </motion.div>

                {/* Main Content Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

                    {/* Left: Staking Interface */}
                    <div className="lg:col-span-7 flex flex-col gap-8">

                        {/* Stake Manager */}
                        <motion.div
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.2 }}
                            className="glass-panel p-8 rounded-2xl border-white/10 relative overflow-hidden"
                        >
                            <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                                <svg width="120" height="120" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                                    <path d="M12 2L2 7L12 12L22 7L12 2Z" />
                                    <path d="M2 17L12 22L22 17" />
                                    <path d="M2 12L12 17L22 12" />
                                </svg>
                            </div>

                            <h3 className="text-2xl font-bold mb-8 flex items-center gap-3">
                                <span className="w-2 h-2 rounded-full bg-biolum-cyan animate-pulse" />
                                STAKE MANAGER
                            </h3>

                            <div className="space-y-8">
                                {/* Amount Input */}
                                <div className="space-y-3">
                                    <div className="flex justify-between text-xs font-mono text-gray-400">
                                        <label>STAKE AMOUNT</label>
                                        <span>Wallet: {parseFloat(walletBalance || '0').toLocaleString(undefined, { maximumFractionDigits: 2 })} $FATHOM</span>
                                    </div>
                                    <div className="relative">
                                        <input
                                            type="number"
                                            value={stakeAmount}
                                            onChange={(e) => setStakeAmount(e.target.value)}
                                            placeholder="0.00"
                                            className="w-full bg-void-black/50 border border-white/10 rounded-xl px-6 py-4 text-2xl font-bold focus:outline-none focus:border-biolum-cyan/50 transition-colors"
                                        />
                                    </div>
                                    {/* Quick Select Buttons */}
                                    <div className="flex gap-2">
                                        {[10, 25, 50, 100].map((percent) => {
                                            const amount = percent === 100
                                                ? walletBalance || "0"
                                                : ((parseFloat(walletBalance || '0') * percent) / 100).toString();
                                            return (
                                                <button
                                                    key={percent}
                                                    onClick={() => setStakeAmount(amount)}
                                                    disabled={!walletBalance || parseFloat(walletBalance) === 0}
                                                    className="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-xs font-bold hover:bg-biolum-cyan/10 hover:border-biolum-cyan/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                                                >
                                                    {percent === 100 ? 'MAX' : `${percent}%`}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* Lock Period Selection */}
                                <div className="space-y-3">
                                    <label className="text-xs font-mono text-gray-400 tracking-widest">LOCK DURATION</label>
                                    <div className="grid grid-cols-5 gap-2">
                                        {lockOptions.map((period) => (
                                            <button
                                                key={period.d}
                                                onClick={() => setLockPeriod(period.d)}
                                                className={`p-3 rounded-xl border flex flex-col items-center gap-1 transition-all ${lockPeriod === period.d
                                                    ? 'bg-biolum-cyan/10 border-biolum-cyan text-white shadow-[0_0_20px_rgba(0,217,255,0.1)]'
                                                    : 'bg-white/5 border-white/5 text-gray-500 hover:border-white/20'
                                                    }`}
                                            >
                                                <span className="text-sm font-bold">{period.d}D</span>
                                                <span className={`text-[8px] font-mono ${lockPeriod === period.d ? 'text-biolum-cyan' : ''}`}>
                                                    {period.m}
                                                </span>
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
                                                Approved: {parseFloat(allowance || '0').toFixed(2)} $FATHOM
                                            </div>
                                        ) : (
                                            <div className="space-y-2">
                                                <div className="flex items-center gap-2 text-yellow-400 text-xs font-mono">
                                                    <span className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
                                                    Approval needed: {parseFloat(allowance || '0').toFixed(2)} / {parseFloat(stakeAmount).toFixed(2)} $FATHOM
                                                </div>
                                                <button
                                                    onClick={handleApprove}
                                                    disabled={isApproving || !stakeAmount || parseFloat(stakeAmount) <= 0}
                                                    className="w-full py-2 rounded-lg bg-yellow-500/20 hover:bg-yellow-500/30 border border-yellow-500/50 text-yellow-400 font-bold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                                >
                                                    {isApproving ? (
                                                        <>
                                                            <span className="animate-spin w-4 h-4 border-2 border-yellow-400 border-t-transparent rounded-full" />
                                                            Approving...
                                                        </>
                                                    ) : (
                                                        <>
                                                            <span>Approve $FATHOM</span>
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Stake Button */}
                                <button
                                    onClick={handleStake}
                                    disabled={!isConnected || isStaking || !stakeAmount || parseFloat(stakeAmount) <= 0 || parseFloat(allowance || '0') < parseFloat(stakeAmount)}
                                    className="w-full py-5 rounded-2xl bg-biolum-cyan hover:bg-cyan-400 text-black font-bold text-xl transition-all hover:scale-[1.02] shadow-[0_0_30px_rgba(0,217,255,0.3)] disabled:opacity-50 disabled:cursor-not-allowed group flex items-center justify-center gap-3"
                                >
                                    {isStaking ? (
                                        <span className="animate-spin w-6 h-6 border-4 border-black border-t-transparent rounded-full" />
                                    ) : (
                                        <>
                                            CONFIRM LOCK
                                            <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                                            </svg>
                                        </>
                                    )}
                                </button>

                                {!isConnected && (
                                    <p className="text-center text-xs text-red-400 font-mono animate-pulse">
                                        WALLET NOT CONNECTED
                                    </p>
                                )}
                            </div>
                        </motion.div>

                        {/* Staking Positions Table */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.4 }}
                            className="glass-panel p-8 rounded-2xl border-white/10"
                        >
                            <h4 className="text-lg font-bold mb-6 flex justify-between items-center">
                                YOUR POSITIONS
                                <span className="text-[10px] font-mono text-gray-500">{stakeCount} ACTIVE STAKE(S)</span>
                            </h4>

                            {isRateLimited && rateLimitCooldownRemaining > 0 && (
                                <div className="mb-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                                    <p className="text-xs font-mono text-yellow-400">
                                        ⚠️ Rate limited - positions will refresh in {rateLimitCooldownRemaining}s
                                    </p>
                                </div>
                            )}

                            {isLoadingPositions ? (
                                <div className="h-32 border-2 border-dashed border-white/5 rounded-xl flex items-center justify-center">
                                    <span className="text-gray-600 font-mono text-xs animate-pulse">Loading positions...</span>
                                </div>
                            ) : stakeCount > 0 ? (
                                positions.length > 0 ? (
                                    <div className="space-y-4">
                                        {/* Position Header */}
                                        <div className="grid grid-cols-4 px-4 text-[10px] font-mono text-gray-500 uppercase">
                                            <span>Amount</span>
                                            <span>Lock Ends</span>
                                            <span>Reward Bonus</span>
                                            <span className="text-right">Rewards</span>
                                        </div>

                                        {/* Positions */}
                                        {positions.map((position) => {
                                            const isLocked = Date.now() < position.unlockTime;
                                            const multiplierLabel = `${(position.multiplier / 100).toFixed(1)}x`;
                                            // Use explicit Tailwind classes instead of template literals
                                            const multiplierClass = position.multiplier >= 200
                                                ? 'bg-purple-500/10 text-purple-400'
                                                : position.multiplier >= 160
                                                    ? 'bg-blue-500/10 text-blue-400'
                                                    : 'bg-cyan-500/10 text-cyan-400';

                                            return (
                                                <div key={position.index} className="grid grid-cols-4 items-center bg-white/5 p-4 rounded-lg border border-white/5 hover:border-white/10 transition-colors">
                                                    <div className="flex flex-col">
                                                        <span className="font-bold">{parseFloat(position.amount).toLocaleString(undefined, { maximumFractionDigits: 2 })} $FATHOM</span>
                                                        <span className="text-[10px] text-gray-500 font-mono">Reward Bonus: {multiplierLabel}</span>
                                                    </div>
                                                    <span className="font-mono text-xs">
                                                        {new Date(position.unlockTime).toLocaleDateString()}
                                                    </span>
                                                    <div>
                                                        <span className={`px-2 py-1 rounded ${multiplierClass} text-[10px] font-bold`}>
                                                            {multiplierLabel}
                                                        </span>
                                                    </div>
                                                    <div className="text-right">
                                                        <span className="text-[10px] font-bold text-biolum-cyan">
                                                            {parseFloat(position.pendingRewards).toFixed(4)} WETH
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="h-32 border-2 border-dashed border-white/5 rounded-xl flex items-center justify-center text-gray-600 font-mono text-xs">
                                        <div className="text-center">
                                            <p>Stakes detected but positions not loaded</p>
                                            <button
                                                onClick={() => refreshPositions()}
                                                className="mt-2 px-4 py-2 bg-biolum-cyan/10 text-biolum-cyan rounded hover:bg-biolum-cyan/20 transition-colors text-xs"
                                            >
                                                Refresh Positions
                                            </button>
                                        </div>
                                    </div>
                                )
                            ) : (
                                <div className="h-32 border-2 border-dashed border-white/5 rounded-xl flex items-center justify-center text-gray-600 font-mono text-xs">
                                    NO ACTIVE STAKES FOUND
                                </div>
                            )}
                        </motion.div>
                    </div>

                    {/* Right: Rewards & Status */}
                    <div className="lg:col-span-5 flex flex-col gap-8">

                        {/* Global Rewards Tracker */}
                        <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.2 }}
                            className="glass-panel p-6 rounded-2xl border-biolum-cyan/30 bg-gradient-to-br from-biolum-cyan/10 to-transparent"
                        >
                            <h3 className="text-sm font-bold text-biolum-cyan mb-4 uppercase tracking-wider">
                                GLOBAL REWARDS TRACKER
                            </h3>
                            <div className="space-y-4">
                                <div className="flex justify-between items-center">
                                    <span className="text-xs text-gray-400 font-mono uppercase">Total Distributed</span>
                                    <span className="text-2xl font-bold text-white">
                                        {loadingTotalDistributed ? (
                                            <span className="text-sm text-gray-500">Loading...</span>
                                        ) : (
                                            <>
                                                {totalDistributed.toFixed(6)} <span className="text-sm text-gray-400">WETH</span>
                                            </>
                                        )}
                                    </span>
                                </div>
                                <div className="flex justify-between items-center pt-3 border-t border-white/10">
                                    <span className="text-xs text-gray-400 font-mono uppercase">Currently Pending</span>
                                    <span className="text-2xl font-bold text-biolum-cyan">
                                        {totalPendingAll.toFixed(6)} <span className="text-sm text-gray-400">WETH</span>
                                    </span>
                                </div>
                            </div>
                        </motion.div>

                        {/* Pending LP Fees Card - Always show if data is available */}
                        {pendingFees && (
                            <motion.div
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.25 }}
                                className="glass-panel p-6 rounded-2xl border-purple-500/30 bg-gradient-to-br from-purple-500/10 to-transparent"
                            >
                                <h3 className="text-sm font-bold text-purple-400 mb-4 uppercase tracking-wider">
                                    PENDING LP FEES IN CLANKER FEE LOCKER
                                </h3>

                                <div className="mb-4">
                                    <div className="mb-1">
                                        <div className="flex items-center justify-between mb-1">
                                            <div className="text-3xl font-bold text-white">
                                                {formatEther(pendingFees.totalWETH).toFixed(6)} <span className="text-sm text-gray-400">WETH</span>
                                            </div>
                                            {schedulerStatus && schedulerStatus.initialized && schedulerStatus.isRunning && (
                                                <div className="text-3xl font-bold font-mono text-blue-400">
                                                    {formattedTimeRemaining}
                                                </div>
                                            )}
                                        </div>
                                        {schedulerStatus && schedulerStatus.initialized && schedulerStatus.isRunning && (
                                            <div className="text-xs text-gray-400 font-mono text-right">
                                                Time until threshold check
                                            </div>
                                        )}
                                    </div>
                                    <div className="text-xs text-gray-400 font-mono mb-2">
                                        Pending fees in Clanker Fee Locker v4.0.0
                                    </div>
                                    <div className={`text-xs font-mono ${pendingFees.breakdown.thresholdsMet ? 'text-green-400' : 'text-yellow-400'}`}>
                                        {pendingFees.breakdown.thresholdsMet
                                            ? '✓ Distribution Enabled! Will be split on next claim. Keep MCAP above $25K!'
                                            : `⚠️ Keep MCAP above $25K to unlock staking rewards! Need $${(25000 - currentMcap).toLocaleString()} more. All fees currently go to Treasury.`}
                                    </div>
                                </div>

                                {/* Current Tier Breakdown */}
                                <div className="space-y-2 text-xs mb-4">
                                    <div className="text-[10px] font-mono text-gray-500 mb-2">CURRENT TIER DISTRIBUTION</div>
                                    <div className={`flex justify-between items-center p-2 rounded border ${pendingFees.breakdown.thresholdsMet ? 'bg-red-500/10 border-red-500/20' : 'bg-red-500/5 border-red-500/10 opacity-60'}`}>
                                        <span className="text-red-400 font-bold">🔥 Burn</span>
                                        <span className={pendingFees.breakdown.thresholdsMet ? 'text-white' : 'text-gray-500'}>
                                            {formatEther(pendingFees.breakdown.wethForBurn).toFixed(6)} WETH ({pendingFees.breakdown.burnPercentage}%)
                                            {!pendingFees.breakdown.thresholdsMet && <span className="text-[10px] ml-1">(if thresholds met)</span>}
                                        </span>
                                    </div>
                                    <div className={`flex justify-between items-center p-2 rounded border ${pendingFees.breakdown.thresholdsMet ? 'bg-purple-500/10 border-purple-500/20' : 'bg-purple-500/5 border-purple-500/10 opacity-60'}`}>
                                        <span className="text-purple-400 font-bold">💎 Stakers</span>
                                        <span className={pendingFees.breakdown.thresholdsMet ? 'text-white' : 'text-gray-500'}>
                                            {formatEther(pendingFees.breakdown.wethForStaking).toFixed(6)} WETH ({pendingFees.breakdown.stakingPercentage}%)
                                            {!pendingFees.breakdown.thresholdsMet && <span className="text-[10px] ml-1">(if thresholds met)</span>}
                                        </span>
                                    </div>
                                    <div className={`flex justify-between items-center p-2 rounded border ${pendingFees.breakdown.thresholdsMet ? 'bg-blue-500/10 border-blue-500/20' : 'bg-blue-500/10 border-blue-500/20'}`}>
                                        <span className="text-blue-400 font-bold">🏛️ Treasury</span>
                                        <span className="text-white">
                                            {pendingFees.breakdown.thresholdsMet
                                                ? `${formatEther(pendingFees.breakdown.wethForTreasury).toFixed(6)} WETH (${pendingFees.breakdown.treasuryPercentage}%)`
                                                : `${formatEther(pendingFees.totalWETH).toFixed(6)} WETH (100% - all fees this round)`}
                                        </span>
                                    </div>
                                </div>

                                {/* Projected Higher Tier Breakdowns */}
                                {pendingFees.breakdown.thresholdsMet && mcapTiers.length > 0 && (
                                    <div className="space-y-2 text-xs border-t border-white/10 pt-4">
                                        <div className="text-[10px] font-mono text-gray-500 mb-2">PROJECTED AT HIGHER TIERS</div>
                                        {mcapTiers.filter(tier => tier.threshold > currentMcap).map((tier) => {
                                            const totalWETH = formatEther(pendingFees.totalWETH);
                                            const sharePercent = tier.share;
                                            const burnAmount = (totalWETH * sharePercent) / 100;
                                            const stakingAmount = (totalWETH * sharePercent) / 100;
                                            const treasuryAmount = totalWETH - burnAmount - stakingAmount;
                                            const treasuryPercent = 100 - (sharePercent * 2);

                                            return (
                                                <div key={tier.threshold} className="bg-white/5 border border-white/5 rounded p-2">
                                                    <div className="text-[10px] font-mono text-gray-400 mb-1">{tier.label} (${tier.threshold.toLocaleString()}+)</div>
                                                    <div className="flex justify-between text-[10px]">
                                                        <span className="text-red-400">🔥 {burnAmount.toFixed(6)} ({sharePercent}%)</span>
                                                        <span className="text-purple-400">💎 {stakingAmount.toFixed(6)} ({sharePercent}%)</span>
                                                        <span className="text-blue-400">🏛️ {treasuryAmount.toFixed(6)} ({treasuryPercent.toFixed(2)}%)</span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </motion.div>
                        )}

                        {/* Show loading or error state if pending fees not loaded */}
                        {!pendingFees && !loadingPendingFees && (
                            <motion.div
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.25 }}
                                className="glass-panel p-6 rounded-2xl border-yellow-500/30 bg-gradient-to-br from-yellow-500/10 to-transparent"
                            >
                                <h3 className="text-sm font-bold text-yellow-400 mb-4 uppercase tracking-wider">
                                    PENDING LP FEES IN CLANKER FEE LOCKER
                                </h3>
                                <div className="text-sm text-yellow-400 font-mono mb-2">
                                    ⚠ Backend unavailable - Cannot fetch pending fees
                                </div>
                                <div className="text-xs text-gray-500 font-mono">
                                    Make sure backend is running and BACKEND_URL is configured correctly.
                                </div>
                            </motion.div>
                        )}

                        {/* Show loading state */}
                        {loadingPendingFees && (
                            <motion.div
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.25 }}
                                className="glass-panel p-6 rounded-2xl border-gray-500/30 bg-gradient-to-br from-gray-500/10 to-transparent"
                            >
                                <h3 className="text-sm font-bold text-gray-400 mb-4 uppercase tracking-wider">
                                    PENDING LP FEES IN CLANKER FEE LOCKER
                                </h3>
                                <div className="text-sm text-gray-500 font-mono">
                                    Loading...
                                </div>
                            </motion.div>
                        )}

                        {/* Rewards Card */}
                        <motion.div
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.3 }}
                            className="glass-panel p-8 rounded-2xl border-white/10 bg-gradient-to-br from-white/5 to-transparent relative overflow-hidden"
                        >
                            <h3 className="text-xl font-bold mb-8 text-glow">PENDING REWARDS</h3>

                            {/* Total Pending (All Sources) */}
                            <div className="mb-6">
                                <div className="text-5xl font-bold text-white mb-2 tabular-nums">
                                    {totalPendingAll.toFixed(6)} <span className="text-lg text-gray-500">WETH</span>
                                </div>
                                <div className="text-xs text-gray-400 font-mono mb-4">
                                    Total Pending (Claimable + Pending Distribution)
                                </div>
                                <div className="text-sm font-mono text-biolum-green flex items-center gap-2">
                                    <span className="relative flex h-2 w-2">
                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-biolum-green opacity-75"></span>
                                        <span className="relative inline-flex rounded-full h-2 w-2 bg-biolum-green"></span>
                                    </span>
                                    ACCUMULATING LIVE REWARDS
                                </div>
                            </div>

                            {/* Breakdown */}
                            <div className="mb-6 space-y-2 text-sm">
                                <div className="flex justify-between items-center bg-white/5 p-3 rounded border border-white/10">
                                    <span className="text-gray-400 font-mono">In Staking Contract</span>
                                    <span className="text-white font-bold">{pendingInStakingContract.toFixed(6)} WETH</span>
                                </div>
                                {pendingLPForStakers > 0 && (
                                    <div className="flex justify-between items-center bg-purple-500/10 p-3 rounded border border-purple-500/20">
                                        <span className="text-purple-400 font-mono">Pending LP Distribution</span>
                                        <span className="text-purple-400 font-bold">{pendingLPForStakers.toFixed(6)} WETH</span>
                                    </div>
                                )}
                                {pendingLPFees > 0 && !pendingFees?.breakdown.thresholdsMet && (
                                    <div className="flex justify-between items-center bg-yellow-500/10 p-3 rounded border border-yellow-500/20">
                                        <span className="text-yellow-400 font-mono text-xs">LP Fees (Thresholds Not Met)</span>
                                        <span className="text-yellow-400 font-bold text-xs">{pendingLPFees.toFixed(6)} WETH</span>
                                    </div>
                                )}
                            </div>

                            <button
                                onClick={handleClaim}
                                disabled={isClaiming || pendingInStakingContract <= 0}
                                className="w-full py-4 rounded-xl border border-biolum-cyan/30 bg-biolum-cyan/5 hover:bg-biolum-cyan/10 text-biolum-cyan font-bold transition-all disabled:opacity-30 flex items-center justify-center gap-2"
                            >
                                {isClaiming ? <span className="animate-spin w-4 h-4 border-2 border-biolum-cyan border-t-transparent rounded-full" /> : 'HARVEST ALL PROFITS'}
                            </button>
                            {pendingInStakingContract <= 0 && totalPendingAll > 0 && (
                                <p className="text-xs text-gray-500 mt-2 text-center font-mono">
                                    Rewards will be available after next fee distribution
                                </p>
                            )}
                        </motion.div>

                        {/* MCAP Tiers & Sharing Status */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.5 }}
                            className="glass-panel p-8 rounded-2xl border-white/10"
                        >
                            <div className="flex justify-between items-center mb-6">
                                <h4 className="text-lg font-bold">MCAP STATUS</h4>
                                {isLoadingMcap && (
                                    <span className="text-xs text-gray-500 animate-pulse">Loading...</span>
                                )}
                            </div>

                            {/* Current Protocol Sharing Tier */}
                            <div className="space-y-6">
                                <div className="p-4 rounded-xl bg-white/5 border border-white/5">
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-xs text-gray-500 font-mono">Current Market Cap</span>
                                        <span className="text-lg font-bold text-white">${currentMcap.toLocaleString()}</span>
                                    </div>
                                    <div className="w-full h-2 bg-void-black rounded-full overflow-hidden">
                                        <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${Math.min((currentMcap / 100000) * 100, 100)}%` }}
                                            className="h-full bg-biolum-cyan shadow-[0_0_10px_rgba(0,217,255,0.5)]"
                                        />
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <span className="text-[10px] font-mono text-gray-500 mb-2 block">REVENUE SHARING TIERS</span>
                                    {currentMcap < 25000 && (
                                        <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30 mb-3">
                                            <p className="text-xs font-mono text-yellow-400 leading-relaxed">
                                                ⚠️ <span className="font-bold">Keep MCAP above $25K to unlock staking rewards!</span> Need ${(25000 - currentMcap).toLocaleString()} more. Below $25K, all fees go to Treasury.
                                            </p>
                                        </div>
                                    )}
                                    {currentMcap >= 25000 && (
                                        <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/30 mb-3">
                                            <p className="text-xs font-mono text-green-400 leading-relaxed">
                                                ✓ <span className="font-bold">MCAP threshold met! Staking rewards are active.</span> Keep it above $25K to continue earning.
                                            </p>
                                        </div>
                                    )}
                                    <p className="text-[9px] text-gray-500 font-mono mb-3 leading-relaxed">
                                        Protocol revenue share increases with Market Cap. At $25K+ MCAP, fee distribution activates with dynamic percentages:
                                        <br />• Tier 1 ($25k-$50k): 7.5% stakers, 7.5% burn
                                        <br />• Tier 2 ($50k-$100k): 15% stakers, 15% burn
                                        <br />• Tier 3 ($100k+): 33% stakers, 33% burn
                                        <br />Remainder goes to Treasury.
                                    </p>
                                    {mcapTiers.map((tier, idx) => {
                                        const isActive = currentMcap >= tier.threshold;
                                        return (
                                            <div
                                                key={idx}
                                                className={`flex items-center justify-between p-3 rounded-lg border transition-all ${isActive
                                                    ? `bg-white/5 ${tier.color.replace('text-', 'border-')}/30`
                                                    : 'bg-transparent border-white/5 opacity-40'
                                                    }`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-1.5 h-1.5 rounded-full ${isActive ? tier.color.replace('text-', 'bg-') : 'bg-gray-700'}`} />
                                                    <span className={`text-sm font-bold ${isActive ? 'text-white' : 'text-gray-500'}`}>{tier.label}</span>
                                                </div>
                                                <div className="flex items-center gap-4 text-right">
                                                    <span className="text-[10px] font-mono text-gray-500">${tier.threshold.toLocaleString()}+</span>
                                                    <span className={`text-sm font-bold ${isActive ? tier.color : 'text-gray-600'}`}>{tier.share}% SHARE</span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </div>
        </main>
    );
}
