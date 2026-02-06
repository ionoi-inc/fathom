"use client";

import { useState, useEffect } from "react";
import { API_BASE_URL } from "@/lib/constants";
import MetaPredictionPanel from "./MetaPredictionPanel";

interface ConvergencePrediction {
    tokenAddress: string;
    tokenSymbol: string;
    platforms: string[];
    currentAlignment: number;
    predictedAlignment: number;
    convergenceProbability: number;
    predictedConvergenceTime?: Date;
    confidence: number;
    reasoning: string;
}

interface NarrativeFormation {
    tokenAddress: string;
    tokenSymbol: string;
    narrative: string;
    platforms: string[];
    formationStrength: number;
    velocity: number;
    earlySignal: boolean;
    detectedAt: Date;
}

interface CrossPlatformCorrelation {
    tokenAddress: string;
    tokenSymbol: string;
    farcasterDiscord: number;
    farcasterTelegram: number;
    discordTelegram: number;
    overallAlignment: number;
    trends: {
        farcasterDiscord: 'INCREASING' | 'DECREASING' | 'STABLE';
        farcasterTelegram: 'INCREASING' | 'DECREASING' | 'STABLE';
        discordTelegram: 'INCREASING' | 'DECREASING' | 'STABLE';
    };
}

// Mock data - will be replaced with API calls
const mockConvergencePredictions: ConvergencePrediction[] = [
    {
        tokenAddress: "0x1234567890123456789012345678901234567890",
        tokenSymbol: "DEGEN",
        platforms: ["farcaster", "discord", "telegram"],
        currentAlignment: 0.45,
        predictedAlignment: 0.78,
        convergenceProbability: 0.72,
        predictedConvergenceTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
        confidence: 75,
        reasoning: "Discord sentiment rising, Telegram mentions increasing, Farcaster volume steady"
    },
    {
        tokenAddress: "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
        tokenSymbol: "BASE",
        platforms: ["farcaster", "discord"],
        currentAlignment: 0.62,
        predictedAlignment: 0.85,
        convergenceProbability: 0.68,
        predictedConvergenceTime: new Date(Date.now() + 12 * 60 * 60 * 1000),
        confidence: 68,
        reasoning: "Cross-platform narrative forming around Base ecosystem growth"
    },
    {
        tokenAddress: "0x9876543210987654321098765432109876543210",
        tokenSymbol: "ETH",
        platforms: ["farcaster", "telegram"],
        currentAlignment: 0.58,
        predictedAlignment: 0.82,
        convergenceProbability: 0.65,
        predictedConvergenceTime: new Date(Date.now() + 48 * 60 * 60 * 1000),
        confidence: 72,
        reasoning: "Early signals in Farcaster spreading to Telegram communities"
    }
];

const mockNarratives: NarrativeFormation[] = [
    {
        tokenAddress: "0x1234567890123456789012345678901234567890",
        tokenSymbol: "DEGEN",
        narrative: "Emerging narrative around DEGEN airdrop speculation gaining traction across platforms",
        platforms: ["farcaster", "discord"],
        formationStrength: 0.68,
        velocity: 0.45,
        earlySignal: true,
        detectedAt: new Date(Date.now() - 2 * 60 * 60 * 1000)
    },
    {
        tokenAddress: "0xabcdefabcdefabcdefabcdefabcdefabcdefabcd",
        tokenSymbol: "BASE",
        narrative: "Base ecosystem narrative forming with increasing cross-platform mentions",
        platforms: ["farcaster", "discord", "telegram"],
        formationStrength: 0.75,
        velocity: 0.52,
        earlySignal: true,
        detectedAt: new Date(Date.now() - 4 * 60 * 60 * 1000)
    }
];

export default function MetaPredictionTab() {
    const [loading, setLoading] = useState(true);
    const [selectedToken, setSelectedToken] = useState<string | null>(null);
    const [convergencePredictions, setConvergencePredictions] = useState<ConvergencePrediction[]>([]);
    const [narratives, setNarratives] = useState<NarrativeFormation[]>([]);

    useEffect(() => {
        fetchMetaPredictions();
        // Refresh every 5 minutes
        const interval = setInterval(fetchMetaPredictions, 5 * 60 * 1000);
        return () => clearInterval(interval);
    }, []);

    const fetchMetaPredictions = async () => {
        setLoading(true);
        try {
            // Fetch opportunities first to get tokens
            const opportunitiesRes = await fetch(
                `${API_BASE_URL}/api/intelligence/opportunities?minConfidence=60&maxRisk=HIGH&limit=10`
            );

            if (opportunitiesRes.ok) {
                const opportunitiesData = await opportunitiesRes.json();
                const opportunities = opportunitiesData.opportunities || [];

                // Fetch meta-predictions for top tokens
                const predictions: ConvergencePrediction[] = [];
                const narrativeList: NarrativeFormation[] = [];

                for (const opp of opportunities.slice(0, 5)) {
                    try {
                        // Get token intelligence with meta-prediction
                        const tokenIntelligenceRes = await fetch(
                            `${API_BASE_URL}/api/meta-prediction/token/${opp.tokenAddress}`
                        );

                        if (tokenIntelligenceRes.ok) {
                            const intelligence = await tokenIntelligenceRes.json();

                            // Extract convergence forecast
                            if (intelligence.metaPrediction?.convergenceForecast) {
                                // Convert date strings to Date objects
                                const forecast = intelligence.metaPrediction.convergenceForecast;
                                if (forecast.predictedConvergenceTime && typeof forecast.predictedConvergenceTime === 'string') {
                                    forecast.predictedConvergenceTime = new Date(forecast.predictedConvergenceTime);
                                }
                                predictions.push(forecast);
                            }

                            // Extract narrative formation
                            if (intelligence.metaPrediction?.narrativeFormation) {
                                // Convert date string to Date object
                                const narrative = intelligence.metaPrediction.narrativeFormation;
                                if (narrative.detectedAt && typeof narrative.detectedAt === 'string') {
                                    narrative.detectedAt = new Date(narrative.detectedAt);
                                }
                                narrativeList.push(narrative);
                            }
                        }
                    } catch (error) {
                        console.error(`Failed to fetch meta-prediction for ${opp.tokenAddress}:`, error);
                    }
                }

                setConvergencePredictions(predictions);
                setNarratives(narrativeList);
            }
        } catch (error) {
            console.error('Error fetching meta-predictions:', error);
        } finally {
            setLoading(false);
        }
    };

    const getConfidenceColor = (confidence: number) => {
        if (confidence >= 75) return 'text-green-400';
        if (confidence >= 60) return 'text-yellow-400';
        return 'text-orange-400';
    };

    if (loading) {
        return (
            <div className="text-center py-20 text-gray-500">
                Loading meta-predictions...
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-end gap-4 border-b border-white/10 pb-6">
                <div>
                    <h2 className="text-4xl md:text-5xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-electric-blue to-white mb-2">
                        META-PREDICTION
                    </h2>
                    <p className="text-gray-400 font-mono text-sm">
                        FORECASTING SIGNAL CONVERGENCE // CROSS-PLATFORM NARRATIVE DETECTION
                    </p>
                </div>
            </div>

            {/* Live Prediction Feed */}
            <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                <div className="flex items-center gap-2 mb-4">
                    <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                    <h3 className="text-xl font-bold text-white tracking-tight">LIVE PREDICTION FEED</h3>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {convergencePredictions.length === 0 && !loading ? (
                        <div className="col-span-2 text-center py-10 text-gray-500 text-sm">
                            No convergence predictions available. Meta-prediction engine may still be initializing.
                        </div>
                    ) : (
                        (convergencePredictions.length > 0 ? convergencePredictions : mockConvergencePredictions).map((pred, idx) => (
                            <div
                                key={idx}
                                className="bg-white/5 border border-white/10 rounded-lg p-4 hover:border-electric-blue/50 transition-all cursor-pointer"
                                onClick={() => setSelectedToken(selectedToken === pred.tokenAddress ? null : pred.tokenAddress)}
                            >
                                <div className="flex items-center justify-between mb-3">
                                    <div>
                                        <h4 className="text-lg font-bold text-white">{pred.tokenSymbol}</h4>
                                        <p className="text-xs font-mono text-gray-500">{pred.tokenAddress.slice(0, 10)}...{pred.tokenAddress.slice(-8)}</p>
                                    </div>
                                    <div className="text-right">
                                        <div className={`text-2xl font-bold ${getConfidenceColor(pred.confidence)}`}>
                                            {pred.confidence}%
                                        </div>
                                        <div className="text-xs font-mono text-gray-500">Confidence</div>
                                    </div>
                                </div>
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Convergence Probability:</span>
                                        <span className="text-electric-blue">{(pred.convergenceProbability * 100).toFixed(0)}%</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Current Alignment:</span>
                                        <span className="text-gray-400">{(pred.currentAlignment * 100).toFixed(0)}%</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Predicted Alignment:</span>
                                        <span className="text-green-400">{(pred.predictedAlignment * 100).toFixed(0)}%</span>
                                    </div>
                                    {pred.predictedConvergenceTime && (
                                        <div className="flex justify-between">
                                            <span className="text-gray-500">Estimated Convergence:</span>
                                            <span className="text-yellow-400 font-mono text-xs">
                                                {new Date(pred.predictedConvergenceTime).toLocaleString()}
                                            </span>
                                        </div>
                                    )}
                                    <div className="pt-2 mt-2 border-t border-white/10">
                                        <div className="flex gap-2 mb-1">
                                            {pred.platforms.map((platform) => (
                                                <span key={platform} className="text-[10px] px-2 py-1 bg-electric-blue/10 text-electric-blue rounded font-mono uppercase">
                                                    {platform}
                                                </span>
                                            ))}
                                        </div>
                                        <p className="text-xs text-gray-400 italic">{pred.reasoning}</p>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Narrative Formation Tracker */}
            <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                <div className="flex items-center gap-2 mb-4">
                    <div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse"></div>
                    <h3 className="text-xl font-bold text-white tracking-tight">NARRATIVE FORMATION TRACKER</h3>
                </div>
                <div className="space-y-3">
                    {narratives.length === 0 && !loading ? (
                        <div className="text-center py-10 text-gray-500 text-sm">
                            No emerging narratives detected. Narrative detection may require cross-platform data.
                        </div>
                    ) : (
                        (narratives.length > 0 ? narratives : mockNarratives).map((narrative, idx) => (
                            <div
                                key={idx}
                                className="bg-white/5 border border-white/10 rounded-lg p-4 hover:border-yellow-400/50 transition-all"
                            >
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-white">{narrative.tokenSymbol}</span>
                                        {narrative.earlySignal && (
                                            <span className="text-[10px] px-2 py-1 bg-green-500/20 text-green-400 rounded font-mono">
                                                EARLY SIGNAL
                                            </span>
                                        )}
                                    </div>
                                    <div className="text-right">
                                        <div className="text-sm font-bold text-yellow-400">
                                            {(narrative.formationStrength * 100).toFixed(0)}% Strength
                                        </div>
                                        <div className="text-xs text-gray-500">
                                            Velocity: {(narrative.velocity * 100).toFixed(0)}%
                                        </div>
                                    </div>
                                </div>
                                <p className="text-sm text-gray-300 mb-3">{narrative.narrative}</p>
                                <div className="flex items-center justify-between">
                                    <div className="flex gap-2">
                                        {narrative.platforms.map((platform) => (
                                            <span key={platform} className="text-[10px] px-2 py-1 bg-white/10 text-white rounded font-mono uppercase">
                                                {platform}
                                            </span>
                                        ))}
                                    </div>
                                    <span className="text-xs text-gray-500 font-mono">
                                        Detected: {new Date(narrative.detectedAt).toLocaleString()}
                                    </span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Meta-Prediction Panel (Compact View) */}
            <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6">
                <h3 className="text-xl font-bold text-white tracking-tight mb-4">CROSS-PLATFORM CORRELATION</h3>
                <MetaPredictionPanel />
            </div>
        </div>
    );
}
