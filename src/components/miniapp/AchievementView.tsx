'use client';

import { useFarcasterMiniApp } from '@/components/FarcasterMiniAppProvider';
import { ACHIEVEMENT_NFT_ADDRESS } from '@/lib/constants';
import { useCallback, useEffect, useState } from 'react';
import { useAccount, useReadContract, useWaitForTransactionReceipt, useWriteContract } from 'wagmi';
import { useRouter } from 'next/navigation';

const achievementAbi = [
    {
        name: 'verifyShare',
        type: 'function',
        stateMutability: 'nonpayable',
        inputs: [
            { name: '_dayNumber', type: 'uint8' },
            { name: '_signature', type: 'bytes' }
        ],
        outputs: [],
    },
    {
        name: 'currentStreak',
        type: 'function',
        stateMutability: 'view',
        inputs: [{ name: '', type: 'address' }],
        outputs: [{ name: '', type: 'uint32' }],
    },
    {
        name: 'totalSharesCompleted',
        type: 'function',
        stateMutability: 'view',
        inputs: [{ name: '', type: 'address' }],
        outputs: [{ name: '', type: 'uint32' }],
    },
    {
        name: 'canShareToday',
        type: 'function',
        stateMutability: 'view',
        inputs: [{ name: '_user', type: 'address' }],
        outputs: [{ name: '', type: 'bool' }],
    },
    {
        name: 'hasClaimed',
        type: 'function',
        stateMutability: 'view',
        inputs: [
            { name: '', type: 'address' },
            { name: '', type: 'uint8' }
        ],
        outputs: [{ name: '', type: 'bool' }],
    },
    {
        name: 'getDaysShared',
        type: 'function',
        stateMutability: 'view',
        inputs: [{ name: '_user', type: 'address' }],
        outputs: [{ name: '', type: 'bool[14]' }],
    },
] as const;

// Pre-determined compose casts for each day (14 total)
const DAILY_CASTS = [
    {
        day: 1,
        text: "🌊 Imagine an AI that thinks differently about markets\n\n@fathom is pulling me into the abyss\n\nDay 1 of exploring what lies beneath 🐙"
    },
    {
        day: 2,
        text: "📡 Day 2 in the @fathom abyss\n\nTwo AI agents. Two perspectives. One truth.\n\nThe deep sees what the surface cannot 🔮"
    },
    {
        day: 3,
        text: "🌀 Something's different about @fathom\n\nDay 3 - The agents aren't just predicting, they're debating\n\nWatching AI argue about markets hits different"
    },
    {
        day: 4,
        text: "💀 Day 4 with @fathom\n\nMost AI tells you what you want to hear\n\nThis one tells you what you need to know\n\nThe abyss doesn't lie 🐙"
    },
    {
        day: 5,
        text: "⚡ Halfway through the @fathom journey\n\nDay 5 - Free tokens, real insights, zero fluff\n\nWhy isn't every app like this?"
    },
    {
        day: 6,
        text: "🎭 Day 6 in the abyss with @fathom\n\nFATHOM sees the macro. ABYSS hunts the micro.\n\nTogether they map the chaos"
    },
    {
        day: 7,
        text: "🏆 Day 7 with @fathom - could claim my NFT now\n\nBut why stop? The abyss keeps revealing\n\n7 more days to go deeper 🌊"
    },
    {
        day: 8,
        text: "🔱 Day 8 - Still descending with @fathom\n\nMost quit at day 7. Legends keep diving.\n\nThe best signals are at the bottom 🐙"
    },
    {
        day: 9,
        text: "🌑 Day 9 in the @fathom abyss\n\nAt this depth, you start seeing patterns others miss\n\nThe AI down here thinks in centuries"
    },
    {
        day: 10,
        text: "💎 Day 10 with @fathom\n\nPressure creates diamonds. The abyss creates clarity.\n\nFour more days until I surface"
    },
    {
        day: 11,
        text: "🦑 Day 11 - @fathom has rewired how I think about markets\n\nNot predictions. Perspectives.\n\nThe abyss shows, it doesn't tell"
    },
    {
        day: 12,
        text: "⚓ Day 12 with @fathom\n\nThree days left. The bottom is near.\n\nWhat I've learned here stays with me forever 🌊"
    },
    {
        day: 13,
        text: "🗝️ Day 13 in the @fathom abyss\n\nTomorrow I complete the journey\n\nFrom tourist to native. From watcher to seer."
    },
    {
        day: 14,
        text: "🐙 Day 14 COMPLETE with @fathom\n\nFathomed the abyss. Earned my place.\n\nAbyss Pioneer unlocked ✅\n\nNow I see what others don't 🔮"
    }
];

export function AchievementView() {
    const { address, isConnected } = useAccount();
    const [nextDayToShare, setNextDayToShare] = useState(1);

    // Contract Reads - only when connected
    const { data: streak } = useReadContract({
        address: ACHIEVEMENT_NFT_ADDRESS as `0x${string}`,
        abi: achievementAbi,
        functionName: 'currentStreak',
        args: address ? [address] : undefined,
        query: { enabled: !!address }
    });

    const { data: totalShares } = useReadContract({
        address: ACHIEVEMENT_NFT_ADDRESS as `0x${string}`,
        abi: achievementAbi,
        functionName: 'totalSharesCompleted',
        args: address ? [address] : undefined,
        query: { enabled: !!address }
    });

    const { data: canShareNow, refetch: refetchCanShare } = useReadContract({
        address: ACHIEVEMENT_NFT_ADDRESS as `0x${string}`,
        abi: achievementAbi,
        functionName: 'canShareToday',
        args: address ? [address] : undefined,
        query: { enabled: !!address }
    });

    const { data: hasClaimedPioneer } = useReadContract({
        address: ACHIEVEMENT_NFT_ADDRESS as `0x${string}`,
        abi: achievementAbi,
        functionName: 'hasClaimed',
        args: address ? [address, 0] : undefined, // 0 = SOCIAL_PIONEER
        query: { enabled: !!address }
    });

    const { data: daysShared } = useReadContract({
        address: ACHIEVEMENT_NFT_ADDRESS as `0x${string}`,
        abi: achievementAbi,
        functionName: 'getDaysShared',
        args: address ? [address] : undefined,
        query: { enabled: !!address }
    });

    // Determine next day to share based on total shares completed
    useEffect(() => {
        if (totalShares !== undefined) {
            const nextDay = Math.min(Number(totalShares) + 1, 14);
            setNextDayToShare(nextDay);
        }
    }, [totalShares]);

    const currentStreakCount = Number(streak || 0);
    const totalShareCount = Number(totalShares || 0);
    const hasAchievement = Boolean(hasClaimedPioneer);

    // Calculate progress
    const streakProgress = Math.min(currentStreakCount / 7 * 100, 100);
    const totalProgress = Math.min(totalShareCount / 14 * 100, 100);

    const { context } = useFarcasterMiniApp();
    const [isVerifying, setIsVerifying] = useState(false);
    const [verifyError, setVerifyError] = useState<string | null>(null);
    const [pendingSignature, setPendingSignature] = useState<string | null>(null);

    // Contract write for verifyShare
    const { writeContract, data: verifyHash, isPending: isWritePending } = useWriteContract();
    const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
        hash: verifyHash
    });

    // Refetch data after successful verification
    useEffect(() => {
        if (isConfirmed) {
            setPendingSignature(null);
            refetchCanShare();
        }
    }, [isConfirmed, refetchCanShare]);

    const handleComposeCast = useCallback(async () => {
        if (!isConnected || !address || !context?.user?.fid) return;

        const castText = DAILY_CASTS[nextDayToShare - 1]?.text || DAILY_CASTS[0].text;
        setVerifyError(null);

        try {
            const { sdk } = await import('@farcaster/miniapp-sdk');
            const result = await sdk.actions.composeCast({
                text: castText
            });

            // composeCast returns the cast hash if successful
            const castHash = result?.cast?.hash;
            if (!castHash) {
                // User cancelled or didn't complete the cast
                return;
            }

            // Verify with our backend and get signature
            setIsVerifying(true);
            const response = await fetch('/api/achievement/sign', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    fid: context.user.fid,
                    castHash,
                    walletAddress: address,
                    dayNumber: nextDayToShare,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                setVerifyError(data.error || 'Failed to verify cast');
                setIsVerifying(false);
                return;
            }

            // Store signature and call on-chain verification
            setPendingSignature(data.signature);

            // Call contract to verify share on-chain
            writeContract({
                address: ACHIEVEMENT_NFT_ADDRESS as `0x${string}`,
                abi: achievementAbi,
                functionName: 'verifyShare',
                args: [nextDayToShare, data.signature as `0x${string}`],
            });

        } catch (error: any) {
            console.error('Failed to compose/verify cast:', error);
            setVerifyError(error.message || 'Failed to complete');
        } finally {
            setIsVerifying(false);
        }
    }, [isConnected, address, context?.user?.fid, nextDayToShare, writeContract]);

    return (
        <div className="flex flex-col gap-6 py-4">
            {/* Quest Header - Always Visible */}
            <div className="text-center mb-2">
                <h1 className="text-2xl font-black text-white uppercase italic tracking-wide">
                    Quests
                </h1>
                <p className="text-xs text-gray-500 font-mono mt-1">
                    Complete quests to unlock free NFTs
                </p>
            </div>

            {/* Social Pioneer Achievement Card */}
            <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-xl">
                <div className="flex justify-between items-start mb-4">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-electric-blue/20 flex items-center justify-center border border-electric-blue/30 shadow-[0_0_15px_rgba(0,240,255,0.2)]">
                            <span className="text-2xl">🚀</span>
                        </div>
                        <div>
                            <h2 className="text-lg font-black text-white uppercase">Social Pioneer</h2>
                            <p className="text-[10px] text-gray-500 font-mono uppercase">
                                {hasAchievement ? '✅ ACHIEVED' : 'Share daily casts to earn NFT'}
                            </p>
                        </div>
                    </div>
                    {hasAchievement && (
                        <div className="bg-green-500/20 px-3 py-1 rounded-full border border-green-500/30">
                            <span className="text-green-400 font-bold text-xs">CLAIMED</span>
                        </div>
                    )}
                </div>

                {/* Two paths to achievement */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                    {/* Path 1: 7-Day Streak */}
                    <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                        <div className="text-xs text-gray-400 uppercase font-mono mb-2">Path 1: Streak</div>
                        <div className="text-2xl font-black text-electric-blue">
                            {isConnected ? currentStreakCount : '?'}<span className="text-sm text-gray-500">/7</span>
                        </div>
                        <div className="text-[10px] text-gray-500 mt-1">consecutive days</div>
                        <div className="mt-2 h-1 bg-white/10 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-electric-blue transition-all duration-500"
                                style={{ width: isConnected ? `${streakProgress}%` : '0%' }}
                            />
                        </div>
                    </div>

                    {/* Path 2: 14 Total */}
                    <div className="bg-white/5 rounded-xl p-4 border border-white/10">
                        <div className="text-xs text-gray-400 uppercase font-mono mb-2">Path 2: Total</div>
                        <div className="text-2xl font-black text-purple-400">
                            {isConnected ? totalShareCount : '?'}<span className="text-sm text-gray-500">/14</span>
                        </div>
                        <div className="text-[10px] text-gray-500 mt-1">total shares</div>
                        <div className="mt-2 h-1 bg-white/10 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-purple-400 transition-all duration-500"
                                style={{ width: isConnected ? `${totalProgress}%` : '0%' }}
                            />
                        </div>
                    </div>
                </div>

                {/* Day Grid - 14 days in 2 rows */}
                <div className="mb-6">
                    <div className="text-xs text-gray-400 uppercase font-mono mb-3">Daily Cast Progress</div>
                    <div className="grid grid-cols-7 gap-2">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((day) => {
                            const isDone = day <= totalShareCount;
                            const isNext = !hasAchievement && day === nextDayToShare && canShareNow;
                            const isStreakMilestone = day === 7;
                            const isFinalMilestone = day === 14;

                            return (
                                <div key={day} className="flex flex-col items-center gap-1">
                                    <div className={`w-full aspect-square rounded-lg flex items-center justify-center border transition-all duration-500 ${isDone
                                        ? 'bg-electric-blue border-electric-blue shadow-[0_0_10px_rgba(0,240,255,0.4)]'
                                        : isNext
                                            ? 'bg-electric-blue/10 border-electric-blue/50 animate-pulse'
                                            : 'bg-white/5 border-white/10'
                                        }`}>
                                        {isDone && (
                                            <svg className="w-4 h-4 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                            </svg>
                                        )}
                                        {!isDone && isStreakMilestone && (
                                            <span className="text-xs text-gray-600">⭐</span>
                                        )}
                                        {!isDone && isFinalMilestone && (
                                            <span className="text-xs text-gray-600">🏆</span>
                                        )}
                                    </div>
                                    <span className={`text-[9px] font-mono ${isDone ? 'text-electric-blue' : 'text-gray-600'}`}>{day}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Action Button */}
                {!hasAchievement && (
                    <>
                        <button
                            onClick={handleComposeCast}
                            disabled={!isConnected || !canShareNow || isVerifying || isWritePending || isConfirming}
                            className={`w-full py-4 px-6 rounded-xl font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300 ${isConnected && canShareNow && !isVerifying && !isWritePending && !isConfirming
                                ? 'bg-electric-blue hover:bg-electric-blue/80 text-black shadow-[0_0_20px_rgba(0,240,255,0.3)]'
                                : 'bg-gray-800 text-gray-500 cursor-not-allowed border border-white/5'
                                }`}
                        >
                            {!isConnected
                                ? 'Connect wallet to share'
                                : isVerifying
                                    ? 'Verifying cast...'
                                    : isWritePending
                                        ? 'Confirm in wallet...'
                                        : isConfirming
                                            ? 'Confirming on-chain...'
                                            : canShareNow
                                                ? `Share Day ${nextDayToShare} Cast`
                                                : 'Come back tomorrow'}
                        </button>
                        {verifyError && (
                            <p className="text-xs text-red-400 text-center mt-2">{verifyError}</p>
                        )}
                        {isConfirmed && (
                            <p className="text-xs text-green-400 text-center mt-2">✅ Day {nextDayToShare - 1} completed!</p>
                        )}
                    </>
                )}

                {/* Info text */}
                <p className="text-[10px] text-gray-500 text-center mt-3 font-mono">
                    {hasAchievement
                        ? '✅ Quest complete! Go to Mint → Abyss Pioneer to see progress 🎉'
                        : 'Either 7 consecutive days OR 14 total shares = Progress toward Abyss Pioneer NFT'}
                </p>
            </div>

            {/* Staking Quest Card */}
            <StakingQuestCard address={address} isConnected={isConnected} />

            {/* Beta Tester Achievement Card */}
            <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-xl">
                <div className="flex items-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-full bg-purple-500/20 flex items-center justify-center border border-purple-500/30">
                        <span className="text-2xl">🧪</span>
                    </div>
                    <div>
                        <h3 className="text-lg font-black text-white uppercase">Beta Tester</h3>
                        <p className="text-[10px] text-gray-500 font-mono uppercase">Add app + enable notifications</p>
                    </div>
                </div>

                <div className="space-y-3">
                    <div className="flex items-center justify-between bg-white/5 rounded-lg p-3 border border-white/10">
                        <span className="text-sm text-gray-400">App Added</span>
                        <span className="text-gray-600 text-sm">Checking...</span>
                    </div>
                    <div className="flex items-center justify-between bg-white/5 rounded-lg p-3 border border-white/10">
                        <span className="text-sm text-gray-400">Notifications On</span>
                        <span className="text-gray-600 text-sm">Checking...</span>
                    </div>
                </div>

                <button
                    disabled
                    className="w-full mt-4 py-3 px-6 rounded-xl font-bold font-mono text-sm tracking-wider uppercase bg-gray-800 text-gray-500 cursor-not-allowed border border-white/5"
                >
                    Coming Soon
                </button>
            </div>

            {/* Future Achievements */}
            <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-xl">
                <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-4">More Coming Soon</h3>

                <div className="space-y-4">
                    <div className="flex items-center gap-4 group opacity-50">
                        <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-600">
                            💎
                        </div>
                        <div>
                            <div className="text-sm font-bold text-white">Abyss Dweller</div>
                            <div className="text-[10px] text-gray-500 uppercase">30-day streak reward</div>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 group opacity-50">
                        <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-600">
                            🎨
                        </div>
                        <div>
                            <div className="text-sm font-bold text-white">NFT Collector</div>
                            <div className="text-[10px] text-gray-500 uppercase">Mint a Fathom Collective NFT</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// Staking Quest Card Component
function StakingQuestCard({ address, isConnected }: { address?: `0x${string}`, isConnected: boolean }) {
    const router = useRouter();
    const { context } = useFarcasterMiniApp();
    const [stakingProgress, setStakingProgress] = useState<{
        hasStaked: boolean;
        hasClaimedRewards: boolean;
        totalStakes: number;
        totalClaims: number;
    } | null>(null);
    const [loading, setLoading] = useState(false);

    // Fetch staking quest progress
    useEffect(() => {
        if (!address || !isConnected) {
            setStakingProgress(null);
            return;
        }

        const fetchProgress = async () => {
            try {
                const response = await fetch(`/api/quests/staking/verify?walletAddress=${address}`);
                if (response.ok) {
                    const data = await response.json();
                    setStakingProgress({
                        hasStaked: data.hasStaked || false,
                        hasClaimedRewards: data.hasClaimedRewards || false,
                        totalStakes: data.totalStakes || 0,
                        totalClaims: data.totalClaims || 0,
                    });
                }
            } catch (error) {
                console.error('[Staking Quest] Failed to fetch progress:', error);
            }
        };

        fetchProgress();
        // Refresh every 30 seconds
        const interval = setInterval(fetchProgress, 30000);
        return () => clearInterval(interval);
    }, [address, isConnected]);

    const handleGoToStaking = () => {
        // Navigate to staking page
        router.push('/staking');
    };

    return (
        <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-xl">
            <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-full bg-green-500/20 flex items-center justify-center border border-green-500/30">
                    <span className="text-2xl">💰</span>
                </div>
                <div className="flex-1">
                    <h3 className="text-lg font-black text-white uppercase">Staking Quest</h3>
                    <p className="text-[10px] text-gray-500 font-mono uppercase">Stake tokens + claim rewards</p>
                </div>
                {(stakingProgress?.hasStaked && stakingProgress?.hasClaimedRewards) && (
                    <div className="bg-green-500/20 px-3 py-1 rounded-full border border-green-500/30">
                        <span className="text-green-400 font-bold text-xs">COMPLETE</span>
                    </div>
                )}
            </div>

            <div className="space-y-3 mb-4">
                {/* Stake Quest */}
                <div className={`rounded-lg p-3 border transition-all ${stakingProgress?.hasStaked ? 'bg-green-500/10 border-green-500/30' : 'bg-white/5 border-white/10'}`}>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            {stakingProgress?.hasStaked ? (
                                <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            ) : (
                                <div className="w-5 h-5 rounded-full border-2 border-gray-600"></div>
                            )}
                            <span className="text-sm text-gray-300">Stake Tokens</span>
                        </div>
                        {stakingProgress && (
                            <span className={`text-xs font-mono ${stakingProgress.hasStaked ? 'text-green-400' : 'text-gray-500'}`}>
                                {stakingProgress.hasStaked ? '✓' : '—'}
                            </span>
                        )}
                    </div>
                    {stakingProgress && stakingProgress.totalStakes > 0 && (
                        <div className="text-[10px] text-gray-500 mt-1 ml-7">
                            {stakingProgress.totalStakes} stake{stakingProgress.totalStakes !== 1 ? 's' : ''} completed
                        </div>
                    )}
                </div>

                {/* Claim Rewards Quest */}
                <div className={`rounded-lg p-3 border transition-all ${stakingProgress?.hasClaimedRewards ? 'bg-green-500/10 border-green-500/30' : 'bg-white/5 border-white/10'}`}>
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            {stakingProgress?.hasClaimedRewards ? (
                                <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                            ) : (
                                <div className="w-5 h-5 rounded-full border-2 border-gray-600"></div>
                            )}
                            <span className="text-sm text-gray-300">Claim Rewards</span>
                        </div>
                        {stakingProgress && (
                            <span className={`text-xs font-mono ${stakingProgress.hasClaimedRewards ? 'text-green-400' : 'text-gray-500'}`}>
                                {stakingProgress.hasClaimedRewards ? '✓' : '—'}
                            </span>
                        )}
                    </div>
                    {stakingProgress && stakingProgress.totalClaims > 0 && (
                        <div className="text-[10px] text-gray-500 mt-1 ml-7">
                            {stakingProgress.totalClaims} claim{stakingProgress.totalClaims !== 1 ? 's' : ''} completed
                        </div>
                    )}
                </div>
            </div>

            <button
                onClick={handleGoToStaking}
                disabled={!isConnected}
                className={`w-full py-3 px-6 rounded-xl font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300 ${
                    isConnected
                        ? 'bg-green-500 hover:bg-green-500/80 text-black shadow-[0_0_20px_rgba(34,197,94,0.3)]'
                        : 'bg-gray-800 text-gray-500 cursor-not-allowed border border-white/5'
                }`}
            >
                {!isConnected
                    ? 'Connect wallet to start'
                    : (stakingProgress?.hasStaked && stakingProgress?.hasClaimedRewards)
                        ? 'Quest Complete! 🎉'
                        : 'Go to Staking'}
            </button>

            <p className="text-[10px] text-gray-500 text-center mt-3 font-mono">
                {!isConnected
                    ? 'Connect wallet to track progress'
                    : (stakingProgress?.hasStaked && stakingProgress?.hasClaimedRewards)
                        ? '✅ Both quests complete! Great job!'
                        : 'Complete both quests to earn achievement'}
            </p>
        </div>
    );
}
