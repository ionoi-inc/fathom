"use client";

import { useEffect, useState, useMemo } from "react";

interface PendingFeesData {
    token0Fees: string;
    token1Fees: string;
    token0: string;
    token1: string;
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

// Convert from wei to ether (18 decimals) - moved outside component
const formatEther = (wei: string): number => {
    try {
        const weiBigInt = BigInt(wei || '0');
        return Number(weiBigInt) / 1e18;
    } catch {
        return 0;
    }
};

export default function PendingFeesDisplay() {
    const [data, setData] = useState<PendingFeesData | null>(null);
    const [loading, setLoading] = useState(true);
    const [ethPrice, setEthPrice] = useState<number | null>(null);

    useEffect(() => {
        let mounted = true;
        let intervalId: NodeJS.Timeout | null = null;

        const fetchData = async () => {
            if (!mounted) return;

            try {
                const [feesResponse, ethPriceResponse] = await Promise.allSettled([
                    fetch('/api/fees/claim/check', { cache: 'no-store' }),
                    fetch('https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd', { cache: 'no-store' })
                ]);

                if (!mounted) return;

                // Handle fees response
                if (feesResponse.status === 'fulfilled') {
                    try {
                        if (feesResponse.value.ok) {
                            const feesData = await feesResponse.value.json();
                            // Only set data if there's no error field, or if error is just informational
                            if (!feesData.error || feesData.totalWETH !== undefined) {
                                setData(feesData);
                            }
                        } else {
                            // Response not ok, but might still have useful data
                            console.warn("Fees API returned non-ok status:", feesResponse.value.status);
                        }
                    } catch (e) {
                        console.warn("Failed to parse fees data:", e);
                    }
                } else if (feesResponse.status === 'rejected') {
                    console.warn("Failed to fetch pending fees:", feesResponse.reason);
                }

                // Handle ETH price response
                if (ethPriceResponse.status === 'fulfilled' && ethPriceResponse.value.ok) {
                    try {
                        const ethData = await ethPriceResponse.value.json();
                        setEthPrice(ethData?.ethereum?.usd || null);
                    } catch (e) {
                        console.warn("Failed to parse ETH price data:", e);
                    }
                } else if (ethPriceResponse.status === 'rejected') {
                    console.warn("Failed to fetch ETH price:", ethPriceResponse.reason);
                }
            } catch (error) {
                if (mounted) {
                    console.error("Failed to fetch pending fees:", error);
                }
            } finally {
                if (mounted) {
                    setLoading(false);
                }
            }
        };

        fetchData();
        intervalId = setInterval(fetchData, 15 * 60 * 1000); // Poll every 15 minutes (matches MCAP check interval)

        return () => {
            mounted = false;
            if (intervalId) {
                clearInterval(intervalId);
            }
        };
    }, []);

    // Memoize calculations to prevent unnecessary re-renders - MUST be before early returns
    const calculations = useMemo(() => {
        if (!data) {
            return {
                totalWETH: 0,
                wethForBurn: 0,
                wethForStaking: 0,
                wethForTreasury: 0,
                totalUSD: null,
                burnUSD: null,
                stakingUSD: null,
                treasuryUSD: null
            };
        }

        const totalWETH = formatEther(data.totalWETH || '0');
        const wethForBurn = formatEther(data.breakdown.wethForBurn || '0');
        const wethForStaking = formatEther(data.breakdown.wethForStaking || '0');
        const wethForTreasury = formatEther(data.breakdown.wethForTreasury || '0');

        return {
            totalWETH,
            wethForBurn,
            wethForStaking,
            wethForTreasury,
            totalUSD: ethPrice ? totalWETH * ethPrice : null,
            burnUSD: ethPrice ? wethForBurn * ethPrice : null,
            stakingUSD: ethPrice ? wethForStaking * ethPrice : null,
            treasuryUSD: ethPrice ? wethForTreasury * ethPrice : null
        };
    }, [data, ethPrice]);

    if (loading) {
        return (
            <div className="bg-gradient-to-br from-purple-500/10 to-blue-500/10 border border-purple-500/30 p-6 rounded-lg">
                <div className="text-center py-8">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-purple-500"></div>
                </div>
            </div>
        );
    }

    if (!data) {
        return (
            <div className="bg-gradient-to-br from-purple-500/10 to-blue-500/10 border border-purple-500/30 p-6 rounded-lg">
                <p className="text-gray-400">No pending fees data available</p>
            </div>
        );
    }

    const { totalWETH, wethForBurn, wethForStaking, wethForTreasury, totalUSD, burnUSD, stakingUSD, treasuryUSD } = calculations;

    return (
        <div className="bg-gradient-to-br from-purple-500/10 to-blue-500/10 border border-purple-500/30 p-6 rounded-lg">
            <h2 className="text-2xl font-bold text-purple-400 mb-6">PENDING FEES TO CLAIM</h2>

            {/* Total Pending */}
            <div className="mb-6">
                <div className="bg-black/40 border border-white/10 p-4 rounded mb-4">
                    <p className="text-sm text-gray-400 uppercase mb-2">Total Pending WETH</p>
                    <p className="text-4xl font-bold text-purple-400">
                        {totalWETH.toFixed(6)} <span className="text-lg text-gray-500">WETH</span>
                    </p>
                    {totalUSD && (
                        <p className="text-xs text-gray-400 mt-2">
                            ≈ ${totalUSD.toFixed(2)} USD
                        </p>
                    )}
                </div>

                {/* Threshold Status */}
                <div className={`p-3 rounded border ${data.breakdown.thresholdsMet ? 'bg-green-500/10 border-green-500/30' : 'bg-yellow-500/10 border-yellow-500/30'}`}>
                    <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${data.breakdown.thresholdsMet ? 'bg-green-500 animate-pulse' : 'bg-yellow-500'}`} />
                        <span className="text-xs font-bold uppercase">
                            {data.breakdown.thresholdsMet ? 'MCAP Thresholds Met - Distribution Enabled' : 'MCAP Thresholds Not Met - All Fees to Treasury'}
                        </span>
                    </div>
                </div>
            </div>

            {/* Distribution Breakdown */}
            {data.breakdown.thresholdsMet && totalWETH > 0 && (
                <div className="space-y-4">
                    <h3 className="text-lg font-bold text-white uppercase tracking-wider">Distribution Breakdown</h3>

                    {/* Burn */}
                    <div className="bg-red-500/10 border border-red-500/30 p-4 rounded">
                        <div className="flex justify-between items-center mb-2">
                            <span className="font-bold text-red-400">🔥 Buyback & Burn</span>
                            <span className="text-sm text-gray-400">{data.breakdown.burnPercentage}%</span>
                        </div>
                        <p className="text-2xl font-bold text-red-400">
                            {wethForBurn.toFixed(6)} <span className="text-sm text-gray-500">WETH</span>
                        </p>
                        {burnUSD && (
                            <p className="text-xs text-gray-400 mt-1">≈ ${burnUSD.toFixed(2)} USD</p>
                        )}
                        <p className="text-xs text-gray-500 mt-2 font-mono">
                            Will be swapped to FATHOM and burned
                        </p>
                    </div>

                    {/* Staking */}
                    <div className="bg-purple-500/10 border border-purple-500/30 p-4 rounded">
                        <div className="flex justify-between items-center mb-2">
                            <span className="font-bold text-purple-400">💎 Stakers Rewards</span>
                            <span className="text-sm text-gray-400">{data.breakdown.stakingPercentage}%</span>
                        </div>
                        <p className="text-2xl font-bold text-purple-400">
                            {wethForStaking.toFixed(6)} <span className="text-sm text-gray-500">WETH</span>
                        </p>
                        {stakingUSD && (
                            <p className="text-xs text-gray-400 mt-1">≈ ${stakingUSD.toFixed(2)} USD</p>
                        )}
                        <p className="text-xs text-gray-500 mt-2 font-mono">
                            Distributed to stakers as WETH rewards
                        </p>
                    </div>

                    {/* Treasury */}
                    <div className="bg-blue-500/10 border border-blue-500/30 p-4 rounded">
                        <div className="flex justify-between items-center mb-2">
                            <span className="font-bold text-blue-400">🏛️ Treasury</span>
                            <span className="text-sm text-gray-400">{data.breakdown.treasuryPercentage}%</span>
                        </div>
                        <p className="text-2xl font-bold text-blue-400">
                            {wethForTreasury.toFixed(6)} <span className="text-sm text-gray-500">WETH</span>
                        </p>
                        {treasuryUSD && (
                            <p className="text-xs text-gray-400 mt-1">≈ ${treasuryUSD.toFixed(2)} USD</p>
                        )}
                        <p className="text-xs text-gray-500 mt-2 font-mono">
                            Kept as WETH in treasury
                        </p>
                    </div>
                </div>
            )}

            {(!data.breakdown.thresholdsMet || totalWETH === 0) && (
                <div className="bg-gray-500/10 border border-gray-500/30 p-4 rounded">
                    <p className="text-sm text-gray-400">
                        {totalWETH === 0
                            ? 'No pending fees to claim'
                            : 'All pending fees will go to treasury until MCAP thresholds are met'
                        }
                    </p>
                </div>
            )}
        </div>
    );
}
