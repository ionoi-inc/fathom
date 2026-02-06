"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useAccount, useReadContract } from 'wagmi';
import { formatUnits, erc20Abi } from 'viem';
import { FATHOM_TOKEN_ADDRESS, FATHOM_STAKING_ADDRESS } from '@/lib/constants';
import FathomStakingABI from '@/lib/abi/FathomStaking.json';
import { useStakingEVM } from '@/hooks/useStakingEVM';

interface RevenueDistribution {
    totalRevenue: string;
    stakingRewards: string;
    treasury: string;
    burn: string;
    stakingPercentage: number;
    treasuryPercentage: number;
    burnPercentage: number;
    lastDistribution: number;
}

interface DistributionRecord {
    timestamp: number;
    source: 'lp' | 'agent' | 'prediction' | 'manual';
    totalAmount: string;
    distributedToStakers: string;
    keptInTreasury: string;
    txHash: string;
}

export function RevenueStatusView() {
    const { isConnected, address } = useAccount();
    const [revenue, setRevenue] = useState<RevenueDistribution | null>(null);
    const [distributionHistory, setDistributionHistory] = useState<DistributionRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const { totalStaked: userTotalStaked, totalPending, positions } = useStakingEVM();

    // Calculate user's total weighted stake from positions
    const userTotalWeightedStake = positions.reduce((sum, pos) => sum + parseFloat(pos.weightedAmount || '0'), 0).toString();

    // Get global total staked from contract
    const { data: globalTotalStaked } = useReadContract({
        address: FATHOM_STAKING_ADDRESS as `0x${string}`,
        abi: FathomStakingABI,
        functionName: 'totalStaked',
        args: [],
    });

    // Get global total weighted stake
    const { data: globalTotalWeightedStake } = useReadContract({
        address: FATHOM_STAKING_ADDRESS as `0x${string}`,
        abi: FathomStakingABI,
        functionName: 'totalWeightedStake',
        args: [],
    });

    const globalTotalStakedNum = globalTotalStaked ? parseFloat(formatUnits(globalTotalStaked as bigint, 18)) : 0;
    const globalTotalWeightedStakeNum = globalTotalWeightedStake ? parseFloat(formatUnits(globalTotalWeightedStake as bigint, 18)) : 0;
    const userStakedNum = parseFloat(userTotalStaked || '0');
    const userWeightedStakeNum = parseFloat(userTotalWeightedStake || '0');
    const userShare = globalTotalWeightedStakeNum > 0 ? (userWeightedStakeNum / globalTotalWeightedStakeNum) * 100 : 0;

    const fetchRevenue = async () => {
        try {
            // Fetch distribution stats which includes history
            const statsResponse = await fetch('/api/staking/distribution/stats');
            if (statsResponse.ok) {
                const stats = await statsResponse.json();
                // Extract recent distributions
                if (stats.recentDistributions && Array.isArray(stats.recentDistributions)) {
                    setDistributionHistory(stats.recentDistributions);

                    // Calculate totals from history (amounts are in wei as strings)
                    const totalDistributed = stats.recentDistributions.reduce(
                        (sum: number, dist: DistributionRecord) => {
                            try {
                                return sum + parseFloat(formatUnits(BigInt(dist.distributedToStakers || '0'), 18));
                            } catch {
                                return sum;
                            }
                        },
                        0
                    );
                    const totalTreasury = stats.recentDistributions.reduce(
                        (sum: number, dist: DistributionRecord) => {
                            try {
                                return sum + parseFloat(formatUnits(BigInt(dist.keptInTreasury || '0'), 18));
                            } catch {
                                return sum;
                            }
                        },
                        0
                    );
                    const totalRevenue = totalDistributed + totalTreasury;

                    setRevenue({
                        totalRevenue: totalRevenue.toString(),
                        stakingRewards: totalDistributed.toString(),
                        treasury: totalTreasury.toString(),
                        burn: '0', // Burn is separate
                        stakingPercentage: totalRevenue > 0 ? (totalDistributed / totalRevenue) * 100 : 50,
                        treasuryPercentage: totalRevenue > 0 ? (totalTreasury / totalRevenue) * 100 : 30,
                        burnPercentage: 20,
                        lastDistribution: stats.recentDistributions.length > 0
                            ? stats.recentDistributions[stats.recentDistributions.length - 1].timestamp
                            : Date.now(),
                    });
                    return;
                }
            }

            // Fallback to mock data if API doesn't exist yet
            setRevenue({
                totalRevenue: '0',
                stakingRewards: '0',
                treasury: '0',
                burn: '0',
                stakingPercentage: 50,
                treasuryPercentage: 30,
                burnPercentage: 20,
                lastDistribution: Date.now(),
            });
        } catch (err: any) {
            console.error('Error fetching revenue:', err);
            // Fallback to default distribution
            setRevenue({
                totalRevenue: '0',
                stakingRewards: '0',
                treasury: '0',
                burn: '0',
                stakingPercentage: 50,
                treasuryPercentage: 30,
                burnPercentage: 20,
                lastDistribution: Date.now(),
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchRevenue();
        const interval = setInterval(fetchRevenue, 60000); // Update every minute
        return () => clearInterval(interval);
    }, []);

    if (loading) {
        return (
            <div className="flex items-center justify-center py-12">
                <div className="animate-spin w-6 h-6 border-4 border-biolum-cyan border-t-transparent rounded-full" />
            </div>
        );
    }

    if (!revenue) {
        return (
            <div className="text-center text-red-400 py-12">
                <p>Error loading revenue data</p>
            </div>
        );
    }

    const totalRevenueNum = parseFloat(revenue.totalRevenue || '0');
    const stakingRewardsNum = parseFloat(revenue.stakingRewards || '0');

    return (
        <div className="space-y-6 py-4">
            {/* Total Revenue Card */}
            <div className="glass-panel p-6 rounded-xl border-white/10">
                <h3 className="text-lg font-bold mb-4 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-biolum-cyan animate-pulse" />
                    Protocol Revenue
                </h3>

                <div className="space-y-4">
                    <div>
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-xs text-gray-500 font-mono uppercase">Total Generated</span>
                            <span className="text-2xl font-black text-white">
                                {totalRevenueNum.toLocaleString(undefined, { maximumFractionDigits: 2 })} <span className="text-sm text-gray-500">FTHM</span>
                            </span>
                        </div>
                    </div>

                    <div className="pt-3 border-t border-white/10">
                        <div className="text-xs text-gray-400 font-mono">
                            Last distribution: {new Date(revenue.lastDistribution).toLocaleDateString()}
                        </div>
                    </div>
                </div>
            </div>

            {/* Distribution Breakdown */}
            <div className="glass-panel p-6 rounded-xl border-white/10">
                <h3 className="text-lg font-bold mb-4">Revenue Distribution</h3>

                <div className="space-y-3">
                    <div className="p-4 rounded-lg border bg-biolum-cyan/10 border-biolum-cyan/30">
                        <div className="flex justify-between items-center mb-2">
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-biolum-cyan" />
                                <span className="text-sm font-bold">Staking Rewards</span>
                            </div>
                            <span className="text-xs font-bold text-biolum-cyan">
                                {revenue.stakingPercentage}%
                            </span>
                        </div>
                        <div className="text-lg font-black text-white mt-2">
                            {stakingRewardsNum.toLocaleString(undefined, { maximumFractionDigits: 2 })} <span className="text-xs text-gray-500">FTHM</span>
                        </div>
                        <div className="text-[10px] text-gray-400 font-mono mt-1">
                            Distributed to stakers based on weighted stake
                        </div>
                    </div>

                    <div className="p-4 rounded-lg border bg-purple-500/10 border-purple-500/30">
                        <div className="flex justify-between items-center mb-2">
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-purple-500" />
                                <span className="text-sm font-bold">Treasury</span>
                            </div>
                            <span className="text-xs font-bold text-purple-400">
                                {revenue.treasuryPercentage}%
                            </span>
                        </div>
                        <div className="text-lg font-black text-white mt-2">
                            {parseFloat(revenue.treasury || '0').toLocaleString(undefined, { maximumFractionDigits: 2 })} <span className="text-xs text-gray-500">FTHM</span>
                        </div>
                    </div>

                    <div className="p-4 rounded-lg border bg-red-500/10 border-red-500/30">
                        <div className="flex justify-between items-center mb-2">
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-red-500" />
                                <span className="text-sm font-bold">Burn</span>
                            </div>
                            <span className="text-xs font-bold text-red-400">
                                {revenue.burnPercentage}%
                            </span>
                        </div>
                        <div className="text-lg font-black text-white mt-2">
                            {parseFloat(revenue.burn || '0').toLocaleString(undefined, { maximumFractionDigits: 2 })} <span className="text-xs text-gray-500">FTHM</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* User Staking Stats */}
            {isConnected && (
                <div className="glass-panel p-6 rounded-xl border-white/10">
                    <h3 className="text-lg font-bold mb-4">Your Share</h3>
                    <div className="space-y-3">
                        <div className="flex justify-between items-center">
                            <span className="text-xs text-gray-500 font-mono uppercase">Your Staked</span>
                            <span className="text-xl font-black text-white">
                                {userStakedNum.toLocaleString(undefined, { maximumFractionDigits: 2 })} <span className="text-xs text-gray-500">FTHM</span>
                            </span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-xs text-gray-500 font-mono uppercase">Total Staked</span>
                            <span className="text-xl font-black text-biolum-cyan">
                                {globalTotalStakedNum.toLocaleString(undefined, { maximumFractionDigits: 2 })} <span className="text-xs text-gray-500">FTHM</span>
                            </span>
                        </div>
                        <div className="pt-3 border-t border-white/10">
                            <div className="flex justify-between items-center">
                                <span className="text-xs text-gray-500 font-mono uppercase">Your Share</span>
                                <span className="text-2xl font-black text-biolum-cyan">
                                    {userShare.toFixed(2)}%
                                </span>
                            </div>
                            {userShare > 0 && (
                                <div className="text-[10px] text-gray-400 font-mono mt-2">
                                    Estimated rewards: {(stakingRewardsNum * userShare / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })} FTHM
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Distribution History */}
            {distributionHistory.length > 0 && (
                <div className="glass-panel p-6 rounded-xl border-white/10">
                    <h3 className="text-lg font-bold mb-4">Recent Distributions</h3>
                    <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar">
                        {distributionHistory.slice().reverse().map((dist, idx) => {
                            let distAmount = 0;
                            try {
                                distAmount = parseFloat(formatUnits(BigInt(dist.distributedToStakers || '0'), 18));
                            } catch {
                                distAmount = 0;
                            }
                            const userShareOfDist = userShare > 0 ? (distAmount * userShare / 100) : 0;
                            const sourceLabels: Record<string, string> = {
                                'lp': 'LP Fees',
                                'agent': 'Agent Trading',
                                'prediction': 'Prediction Market',
                                'manual': 'Manual'
                            };

                            return (
                                <div key={idx} className="bg-white/5 rounded-lg p-3 border border-white/5">
                                    <div className="flex justify-between items-start mb-2">
                                        <div>
                                            <div className="text-xs font-bold text-white">
                                                {sourceLabels[dist.source] || dist.source}
                                            </div>
                                            <div className="text-[10px] font-mono text-gray-400 mt-1">
                                                {new Date(dist.timestamp).toLocaleDateString()} {new Date(dist.timestamp).toLocaleTimeString()}
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-sm font-black text-biolum-cyan">
                                                {distAmount.toLocaleString(undefined, { maximumFractionDigits: 4 })} <span className="text-xs">WETH</span>
                                            </div>
                                            {userShare > 0 && (
                                                <div className="text-[10px] font-mono text-gray-400 mt-1">
                                                    Your share: {userShareOfDist.toFixed(6)} WETH
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Info Card */}
            <div className="glass-panel p-4 rounded-xl border-white/10">
                <p className="text-[10px] text-gray-400 font-mono leading-relaxed">
                    <strong className="text-white">How Rewards Work:</strong><br/>
                    Each distribution period allocates rewards based on your weighted stake at that moment.
                    Your share is calculated independently - one person claiming doesn't affect your rewards.
                    Rewards accumulate from all distributions since you staked. The contract reserves WETH for each distribution,
                    so you can claim anytime and receive your full accumulated share.
                </p>
            </div>
        </div>
    );
}
