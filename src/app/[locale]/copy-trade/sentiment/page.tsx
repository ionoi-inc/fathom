"use client";

import AgentTabs from "@/components/agents/AgentTabs";
import FloatingHeader from "@/components/layout/FloatingHeader";
import { useCopyTrading } from "@/hooks/useCopyTrading";
import { useNFTOwnership } from "@/hooks/useNFTOwnership";
import { useStakingEVM } from "@/hooks/useStakingEVM";
import { API_BASE_URL, FATHOM_TOKEN_ADDRESS } from "@/lib/constants";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { erc20Abi, formatUnits } from 'viem';
import { useAccount, useReadContract } from 'wagmi';
import { base } from 'wagmi/chains';

interface TokenMention {
    tokenSymbol: string;
    tokenAddress?: string;
    count: number;
    contexts: string[];
    sentiment: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
    firstMentioned: string;
    lastMentioned: string;
    averageSentimentScore: number;
}

interface UserSentimentInsights {
    username: string;
    fid: number;
    pfpUrl?: string;
    label?: string;
    lastFetched: string;
    lastAnalyzed: string;
    tradingStyle: string;
    tokenPreferences: string[];
    tokenMentions?: Record<string, TokenMention>;
    sentimentTrend: {
        overall: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
        score: number;
        recentChange: number;
    };
    postingFrequency: {
        averagePerDay: number;
        mostActiveDays: string[];
        postingPattern: string;
    };
    riskTolerance: 'LOW' | 'MEDIUM' | 'HIGH';
    marketTiming: {
        pattern: string;
        typicalHoldTime: string;
    };
    communityEngagement: {
        style: string;
        interactionLevel: 'LOW' | 'MEDIUM' | 'HIGH';
    };
    keyThemes: string[];
    summary: string;
}

export default function SentimentAnalysisPage() {
    const { targets, walletCache, isLoading: targetsLoadingFromHook } = useCopyTrading(); // Use targets directly from hook, just like copy trade page
    const [insights, setInsights] = useState<Record<string, UserSentimentInsights>>({});
    const [analyzingUsers, setAnalyzingUsers] = useState<Set<string>>(new Set());
    const [expandedUsers, setExpandedUsers] = useState<Set<string>>(new Set());
    const [tokenGateError, setTokenGateError] = useState<string | null>(null);
    const fetchingInsightsRef = useRef<Set<string>>(new Set()); // Track ongoing insight fetches
    const fetchedInsightsRef = useRef<Set<string>>(new Set()); // Track which users we've already fetched for

    // Wallet Connection (Base/EVM)
    const { address: evmAddress, isConnected: evmConnected, chain } = useAccount();
    const isMainnet = chain?.id === 8453 || chain?.id === base.id;

    // Check NFT ownership
    const { ownsNFT } = useNFTOwnership();

    // Check FATHOM token balance (wallet)
    const { data: fthomBalance, isLoading: tokenBalanceLoading } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: evmAddress ? [evmAddress] : undefined,
        query: { enabled: !!evmAddress && isMainnet }
    });

    // Check FATHOM staked tokens
    const { totalStaked, isLoading: stakingLoading } = useStakingEVM();
    const stakedAmount = totalStaked ? Number(totalStaked) : 0;

    // Token gating: Require 50 Million FATHOM tokens (wallet + staked) AND NFT
    const REQUIRED_FTHM = 50_000_000; // 50 Million tokens
    const fthomWalletBalance = fthomBalance ? Number(formatUnits(fthomBalance as bigint, 18)) : 0;
    const fthomTotalBalance = fthomWalletBalance + stakedAmount; // Wallet + Staked
    const hasRequiredTokens = fthomTotalBalance >= REQUIRED_FTHM && ownsNFT;

    // Load sentiment insights ONLY - targets come directly from hook (just like copy trade page)
    useEffect(() => {
        if (!targets || targets.length === 0 || !isSupabaseConfigured()) {
            return;
        }

        const loadInsights = async () => {
            try {
                const supabase = getSupabaseClient();
                const usernames = targets.map(t => t.username).filter(Boolean);

                if (usernames.length === 0) {
                    return;
                }

                const { data, error } = await supabase
                    .from('user_sentiment_insights')
                    .select('*')
                    .in('username', usernames)
                    .order('username', { ascending: true });

                if (error) {
                    console.error('[Sentiment] Failed to load insights from Supabase:', error);
                    return;
                }

                if (data && data.length > 0) {
                    const newInsights: Record<string, UserSentimentInsights> = {};
                    for (const row of data) {
                        newInsights[row.username] = {
                            username: row.username,
                            fid: row.fid || 0,
                            pfpUrl: row.pfp_url || undefined,
                            label: row.label || row.username,
                            lastFetched: row.last_fetched || '',
                            lastAnalyzed: row.last_analyzed || '',
                            tradingStyle: row.trading_style || '',
                            tokenPreferences: row.token_preferences || [],
                            tokenMentions: row.token_mentions || {},
                            sentimentTrend: {
                                overall: row.sentiment_trend_overall || 'NEUTRAL',
                                score: Number(row.sentiment_trend_score || 0),
                                recentChange: Number(row.sentiment_trend_recent_change || 0)
                            },
                            postingFrequency: {
                                averagePerDay: Number(row.posting_frequency_avg_per_day || 0),
                                mostActiveDays: row.posting_frequency_most_active_days || [],
                                postingPattern: row.posting_frequency_pattern || ''
                            },
                            riskTolerance: (row.risk_tolerance || 'MEDIUM') as 'LOW' | 'MEDIUM' | 'HIGH',
                            marketTiming: {
                                pattern: row.market_timing_pattern || '',
                                typicalHoldTime: row.market_timing_typical_hold_time || ''
                            },
                            communityEngagement: {
                                style: row.community_engagement_style || '',
                                interactionLevel: (row.community_engagement_interaction_level || 'MEDIUM') as 'LOW' | 'MEDIUM' | 'HIGH'
                            },
                            keyThemes: row.key_themes || [],
                            summary: row.summary || ''
                        };
                    }
                    setInsights(newInsights);
                    console.log(`[Sentiment] Loaded ${Object.keys(newInsights).length} sentiment insights`);
                }
            } catch (error) {
                console.error('[Sentiment] Error loading insights:', error);
            }
        };

        loadInsights();
    }, [targets]); // Only load insights when targets change (from hook)

    const handleAnalyze = async (username: string) => {
        setTokenGateError(null);

        // Token gating for sentiment analysis - requires 50M FTHM tokens AND NFT
        if (!evmConnected || !isMainnet) {
            setTokenGateError('Please connect your Base wallet (EVM) to analyze sentiment');
            return;
        }

        if (tokenBalanceLoading || stakingLoading) {
            setTokenGateError('Checking token balance, staking, and NFT ownership...');
            return;
        }

        if (!hasRequiredTokens) {
            const requiredFTHM = (REQUIRED_FTHM / 1_000_000).toFixed(0);
            let errorMsg = '';

            if (!ownsNFT && fthomTotalBalance < REQUIRED_FTHM) {
                const needed = REQUIRED_FTHM - fthomTotalBalance;
                const neededM = (needed / 1_000_000).toFixed(2);
                const walletM = (fthomWalletBalance / 1_000_000).toFixed(2);
                const stakedM = (stakedAmount / 1_000_000).toFixed(2);
                const totalM = (fthomTotalBalance / 1_000_000).toFixed(2);
                errorMsg = `🔒 Access Locked: To analyze sentiment, you need:\n\n• Fathom NFT (you don't have one)\n• ${requiredFTHM}M FATHOM tokens (wallet: ${walletM}M + staked: ${stakedM}M = ${totalM}M total, need ${neededM}M more)\n\nVisit the MINT page to get your NFT and acquire tokens.`;
            } else if (!ownsNFT) {
                const totalM = (fthomTotalBalance / 1_000_000).toFixed(2);
                errorMsg = `🔒 Access Locked: You have ${totalM}M FATHOM tokens (wallet + staked) but need a Fathom NFT.\n\nVisit the MINT page to mint your NFT.`;
            } else if (fthomTotalBalance < REQUIRED_FTHM) {
                const needed = REQUIRED_FTHM - fthomTotalBalance;
                const neededM = (needed / 1_000_000).toFixed(2);
                const walletM = (fthomWalletBalance / 1_000_000).toFixed(2);
                const stakedM = (stakedAmount / 1_000_000).toFixed(2);
                const totalM = (fthomTotalBalance / 1_000_000).toFixed(2);
                errorMsg = `🔒 Access Locked: You have ${totalM}M FATHOM (wallet: ${walletM}M + staked: ${stakedM}M) but need ${requiredFTHM}M total.\n\nYou need ${neededM}M more FATHOM tokens to analyze sentiment.`;
            } else {
                errorMsg = `🔒 Access Locked: You must hold a Fathom NFT AND ${requiredFTHM}M FATHOM tokens to analyze sentiment.`;
            }

            setTokenGateError(errorMsg);
            return;
        }

        setAnalyzingUsers(prev => new Set(prev).add(username));

        try {
            // Normalize username (remove .eth suffix if present for API call)
            const normalizedUsername = username.replace(/\.eth$/i, '');
            const res = await fetch(`${API_BASE_URL}/api/sentiment/user/${encodeURIComponent(normalizedUsername)}/analyze`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ forceRefresh: true })
            });

            if (res.ok) {
                const data = await res.json();
                // Update insights for this user (also mark as fetched so it doesn't reload)
                fetchedInsightsRef.current.add(username);
                setInsights(prev => ({
                    ...prev,
                    [username]: data.insights
                }));
            } else {
                // Try to parse error, but handle HTML responses
                let errorMessage = 'Unknown error';
                try {
                    const error = await res.json();
                    errorMessage = error.error || errorMessage;
                } catch {
                    // If response is HTML (like 404 page), get status text
                    errorMessage = `${res.status} ${res.statusText}`;
                }
                alert(`Analysis failed: ${errorMessage}`);
            }
        } catch (error: unknown) {
            console.error(`Analysis error for ${username}:`, error);
            const errorMessage = error instanceof Error ? error.message : 'Network error';
            alert(`Failed to analyze: ${errorMessage}`);
        } finally {
            setAnalyzingUsers(prev => {
                const next = new Set(prev);
                next.delete(username);
                return next;
            });
        }
    };

    const toggleExpand = (username: string) => {
        setExpandedUsers(prev => {
            const next = new Set(prev);
            if (next.has(username)) {
                next.delete(username);
            } else {
                next.add(username);
            }
            return next;
        });
    };

    const getSentimentColor = (overall: string) => {
        switch (overall) {
            case 'BULLISH': return 'text-green-400';
            case 'BEARISH': return 'text-red-400';
            default: return 'text-gray-400';
        }
    };

    const getRiskColor = (risk: string) => {
        switch (risk) {
            case 'LOW': return 'text-blue-400';
            case 'MEDIUM': return 'text-yellow-400';
            case 'HIGH': return 'text-red-400';
            default: return 'text-gray-400';
        }
    };

    return (
        <main className="min-h-screen bg-void-black text-white selection:bg-electric-blue selection:text-black font-sans overflow-x-hidden relative">
            <div className="fixed inset-0 z-0 pointer-events-none">
                <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
                <div className="absolute top-0 right-0 w-[50%] h-[50%] bg-purple-900/10 rounded-full blur-[150px]" />
            </div>

            <FloatingHeader />

            <div className="relative z-10 pt-24 px-6 w-full max-w-[1800px] mx-auto flex flex-col gap-8 pb-20">
                {/* Tab Navigation */}
                <AgentTabs />

                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-end gap-4 border-b border-white/10 pb-6">
                    <div>
                        <h1 className="text-4xl md:text-5xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-electric-blue to-white mb-2">
                            SENTIMENT ANALYSIS
                        </h1>
                        <p className="text-gray-400 font-mono text-sm">
                            QUANTMUSE // LLM-POWERED USER SENTIMENT
                        </p>
                        <p className="text-gray-500 font-mono text-xs mt-2">
                            📊 Public sentiment data viewable by all. Connect wallet to run new analyses.
                        </p>
                    </div>
                    <Link
                        href="/copy-trade/intelligence"
                        className="px-4 py-2 bg-electric-blue/20 text-electric-blue border border-electric-blue/50 rounded-lg font-mono text-xs hover:bg-electric-blue/30 transition-colors"
                    >
                        VIEW INTELLIGENCE →
                    </Link>
                </div>

                {/* Content */}
                {targetsLoadingFromHook ? (
                    <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-12 text-center">
                        <p className="text-gray-400 font-mono">Loading sentiment data...</p>
                    </div>
                ) : targets.length === 0 ? (
                    <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-12 text-center">
                        <div className="text-6xl mb-4">📊</div>
                        <h2 className="text-2xl font-bold mb-2">No Copy Trade Targets Found</h2>
                        <p className="text-gray-400 font-mono text-sm mb-6">
                            Add users to copy trade targets first, then return here to analyze their sentiment.
                        </p>
                        <Link
                            href="/copy-trade"
                            className="inline-block px-4 py-2 bg-electric-blue/20 text-electric-blue border border-electric-blue/50 rounded-lg font-mono text-xs hover:bg-electric-blue/30 transition-colors"
                        >
                            GO TO COPY TRADE →
                        </Link>
                    </div>
                ) : (
                    <div className="flex flex-col gap-6">
                        {/* Token Gate Error */}
                        {tokenGateError && (
                            <div className="bg-red-500/10 border border-red-500/50 rounded-lg p-4">
                                <p className="text-red-400 text-sm font-mono whitespace-pre-line">{tokenGateError}</p>
                                <Link
                                    href="/mint"
                                    className="mt-3 inline-block px-4 py-2 bg-electric-blue/20 text-electric-blue border border-electric-blue/50 rounded-lg font-mono text-xs hover:bg-electric-blue/30 transition-colors"
                                >
                                    GO TO MINT PAGE →
                                </Link>
                            </div>
                        )}

                        {targets.map((target) => {
                            const userInsights = insights[target.username];
                            const isAnalyzing = analyzingUsers.has(target.username);
                            const isExpanded = expandedUsers.has(target.username);
                            // Use pfpUrl from insights if available, otherwise from target
                            const displayPfpUrl = userInsights?.pfpUrl || target.pfpUrl;
                            const displayLabel = userInsights?.label || target.label || target.username;

                            return (
                                <div key={target.id} className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6 relative overflow-hidden group hover:border-white/20 transition-all">
                                    {/* User Header */}
                                    <div className="flex items-center justify-between mb-6 relative z-10">
                                        <div className="flex items-center gap-4">
                                            {displayPfpUrl ? (
                                                <img src={displayPfpUrl} alt={displayLabel} className="w-14 h-14 rounded-full border-2 border-electric-blue/20 object-cover" onError={(e) => {
                                                    // Fallback to placeholder if image fails to load
                                                    const target = e.currentTarget as HTMLImageElement;
                                                    target.style.display = 'none';
                                                    const placeholder = target.nextElementSibling as HTMLElement;
                                                    if (placeholder) placeholder.style.display = 'flex';
                                                }} />
                                            ) : null}
                                            <div className={`w-14 h-14 rounded-full bg-electric-blue/10 border-2 border-electric-blue/20 flex items-center justify-center text-2xl ${displayPfpUrl ? 'hidden' : 'flex'}`}>
                                                👤
                                            </div>
                                            <div>
                                                <h3 className="text-xl font-bold text-white tracking-tight">{displayLabel}</h3>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <span className="text-xs font-mono text-gray-500 bg-white/5 px-2 py-0.5 rounded">
                                                        @{target.username}
                                                    </span>
                                                    {userInsights && (
                                                        <span className={`text-xs font-bold px-2 py-0.5 rounded ${getSentimentColor(userInsights.sentimentTrend.overall)} bg-white/5`}>
                                                            {userInsights.sentimentTrend.overall}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {userInsights && (
                                                <span className="text-xs font-mono text-gray-500">
                                                    Last analyzed: {new Date(userInsights.lastAnalyzed).toLocaleDateString()}
                                                </span>
                                            )}
                                            {walletCache[target.username]?.[0]?.address && (
                                                <Link
                                                    href={`/copy-trade/curators?wallet=${walletCache[target.username][0].address}`}
                                                    className="px-3 py-1.5 rounded text-[10px] font-bold tracking-wider uppercase bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-colors border border-white/10"
                                                >
                                                    View Profile
                                                </Link>
                                            )}
                                            <button
                                                onClick={() => handleAnalyze(target.username)}
                                                disabled={isAnalyzing || !hasRequiredTokens || tokenBalanceLoading}
                                                className={`px-4 py-2 rounded text-xs font-bold tracking-wider uppercase transition-colors ${isAnalyzing || !hasRequiredTokens || tokenBalanceLoading
                                                    ? 'bg-gray-500/20 text-gray-400 cursor-not-allowed'
                                                    : 'bg-electric-blue/20 text-electric-blue border border-electric-blue/50 hover:bg-electric-blue/30'
                                                    }`}
                                                title={!hasRequiredTokens ? 'Connect wallet and hold 50M FATHOM tokens + NFT to analyze' : ''}
                                            >
                                                {isAnalyzing ? 'ANALYZING...' : !hasRequiredTokens ? 'LOCKED' : userInsights ? 'RE-ANALYZE' : 'ANALYZE'}
                                            </button>
                                        </div>
                                    </div>

                                    {/* Insights Display */}
                                    {userInsights ? (
                                        <div className="relative z-10 space-y-4">
                                            {/* Summary Card */}
                                            <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                                <p className="text-sm text-gray-300">{userInsights.summary}</p>
                                            </div>

                                            {/* Key Metrics Grid */}
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                                    <div className="text-xs font-mono text-gray-500 mb-2">TRADING STYLE</div>
                                                    <div className="text-sm font-bold text-white">{userInsights.tradingStyle}</div>
                                                </div>
                                                <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                                    <div className="text-xs font-mono text-gray-500 mb-2">RISK TOLERANCE</div>
                                                    <div className={`text-sm font-bold ${getRiskColor(userInsights.riskTolerance)}`}>
                                                        {userInsights.riskTolerance}
                                                    </div>
                                                </div>
                                                <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                                    <div className="text-xs font-mono text-gray-500 mb-2">POSTING FREQUENCY</div>
                                                    <div className="text-sm font-bold text-white">
                                                        {userInsights.postingFrequency.averagePerDay.toFixed(1)}/day
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Expandable Details */}
                                            <button
                                                onClick={() => toggleExpand(target.username)}
                                                className="w-full text-left text-xs font-mono text-gray-500 hover:text-electric-blue transition-colors flex items-center justify-between"
                                            >
                                                <span>{isExpanded ? 'HIDE DETAILS' : 'SHOW DETAILS'}</span>
                                                <svg
                                                    className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                                </svg>
                                            </button>

                                            {isExpanded && (
                                                <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                                                    {/* Token Preferences */}
                                                    {userInsights.tokenPreferences.length > 0 && (
                                                        <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                                            <div className="text-xs font-mono text-gray-500 mb-2">TOKEN PREFERENCES</div>
                                                            <div className="flex flex-wrap gap-2">
                                                                {userInsights.tokenPreferences.map((token, idx) => (
                                                                    <span key={idx} className="text-xs font-bold text-electric-blue bg-electric-blue/10 px-2 py-1 rounded">
                                                                        {token}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Sentiment Trend */}
                                                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                                        <div className="text-xs font-mono text-gray-500 mb-2">SENTIMENT TREND</div>
                                                        <div className="space-y-2">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-sm text-gray-300">Overall</span>
                                                                <span className={`text-sm font-bold ${getSentimentColor(userInsights.sentimentTrend.overall)}`}>
                                                                    {userInsights.sentimentTrend.overall}
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-sm text-gray-300">Score</span>
                                                                <span className="text-sm font-bold text-white">
                                                                    {(userInsights.sentimentTrend.score * 100).toFixed(0)}%
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Market Timing */}
                                                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                                        <div className="text-xs font-mono text-gray-500 mb-2">MARKET TIMING</div>
                                                        <div className="text-sm text-gray-300">{userInsights.marketTiming.pattern}</div>
                                                        <div className="text-xs text-gray-500 mt-1">Typical Hold: {userInsights.marketTiming.typicalHoldTime}</div>
                                                    </div>

                                                    {/* Community Engagement */}
                                                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                                        <div className="text-xs font-mono text-gray-500 mb-2">COMMUNITY ENGAGEMENT</div>
                                                        <div className="text-sm text-gray-300">{userInsights.communityEngagement.style}</div>
                                                        <div className="text-xs text-gray-500 mt-1">Level: {userInsights.communityEngagement.interactionLevel}</div>
                                                    </div>

                                                    {/* Key Themes */}
                                                    {userInsights.keyThemes.length > 0 && (
                                                        <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                                            <div className="text-xs font-mono text-gray-500 mb-2">KEY THEMES</div>
                                                            <div className="flex flex-wrap gap-2">
                                                                {userInsights.keyThemes.map((theme, idx) => (
                                                                    <span key={idx} className="text-xs text-gray-400 bg-white/5 px-2 py-1 rounded">
                                                                        {theme}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Posting Pattern */}
                                                    <div className="bg-white/5 rounded-lg p-4 border border-white/10">
                                                        <div className="text-xs font-mono text-gray-500 mb-2">POSTING PATTERN</div>
                                                        <div className="text-sm text-gray-300">{userInsights.postingFrequency.postingPattern}</div>
                                                        {userInsights.postingFrequency.mostActiveDays.length > 0 && (
                                                            <div className="text-xs text-gray-500 mt-1">
                                                                Most active: {userInsights.postingFrequency.mostActiveDays.join(', ')}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="text-center py-8 text-gray-400 text-sm">
                                            <p className="mb-2">No sentiment data available yet.</p>
                                            {!evmConnected ? (
                                                <p className="text-xs text-gray-500">Connect your wallet and hold required tokens/NFT to run analysis.</p>
                                            ) : !hasRequiredTokens ? (
                                                <p className="text-xs text-gray-500">You need 50M FATHOM tokens and a Fathom NFT to analyze sentiment.</p>
                                            ) : (
                                                <p className="text-xs text-gray-500">Click &quot;ANALYZE&quot; to fetch and analyze this user&apos;s casts.</p>
                                            )}
                                        </div>
                                    )}

                                    {/* Background Decoration */}
                                    <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-white/5 to-transparent rounded-full blur-3xl -z-0 pointer-events-none opacity-20" />
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </main>
    );
}

