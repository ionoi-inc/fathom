"use client";

import { useState, useEffect } from "react";
import { API_BASE_URL } from "@/lib/constants";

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

export default function MetaPredictionPanel() {
    // Mock data fallback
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
        }
    ];

    const mockNarratives: NarrativeFormation[] = [
        {
            tokenAddress: "0x1234567890123456789012345678901234567890",
            tokenSymbol: "DEGEN",
            narrative: "Emerging narrative around DEGEN airdrop speculation",
            platforms: ["farcaster", "discord"],
            formationStrength: 0.68,
            velocity: 0.45,
            earlySignal: true,
            detectedAt: new Date(Date.now() - 2 * 60 * 60 * 1000)
        }
    ];

    const mockCorrelations: CrossPlatformCorrelation[] = [
        {
            tokenAddress: "0x1234567890123456789012345678901234567890",
            tokenSymbol: "DEGEN",
            farcasterDiscord: 0.72,
            farcasterTelegram: 0.65,
            discordTelegram: 0.58,
            overallAlignment: 0.65,
            trends: {
                farcasterDiscord: 'INCREASING',
                farcasterTelegram: 'INCREASING',
                discordTelegram: 'STABLE'
            }
        }
    ];

    const [convergencePredictions, setConvergencePredictions] = useState<ConvergencePrediction[]>([]);
    const [narratives, setNarratives] = useState<NarrativeFormation[]>([]);
    const [correlations, setCorrelations] = useState<CrossPlatformCorrelation[]>([]);
    const [loading, setLoading] = useState(true);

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
                `${API_BASE_URL}/api/intelligence/opportunities?minConfidence=60&maxRisk=HIGH&limit=5`
            );

            if (opportunitiesRes.ok) {
                const opportunitiesData = await opportunitiesRes.json();
                const opportunities = opportunitiesData.opportunities || [];

                // Fetch meta-predictions for top tokens
                const predictions: ConvergencePrediction[] = [];
                const narrativeList: NarrativeFormation[] = [];
                const correlationList: CrossPlatformCorrelation[] = [];

                for (const opp of opportunities.slice(0, 3)) {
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

                            // Extract cross-platform correlation
                            if (intelligence.metaPrediction?.crossPlatformCorrelation) {
                                correlationList.push(intelligence.metaPrediction.crossPlatformCorrelation);
                            }
                        }
                    } catch (error) {
                        console.error(`Failed to fetch meta-prediction for ${opp.tokenAddress}:`, error);
                    }
                }

                setConvergencePredictions(predictions);
                setNarratives(narrativeList);
                setCorrelations(correlationList);
            }
        } catch (error) {
            console.error('Error fetching meta-predictions:', error);
        } finally {
            setLoading(false);
        }
    };

    // Use real data if available, otherwise fallback to mock
    const displayPredictions = convergencePredictions.length > 0 ? convergencePredictions : mockConvergencePredictions;
    const displayNarratives = narratives.length > 0 ? narratives : mockNarratives;
    const displayCorrelations = correlations.length > 0 ? correlations : mockCorrelations;

    const getTrendColor = (trend: string) => {
        switch (trend) {
            case 'INCREASING': return 'text-green-400';
            case 'DECREASING': return 'text-red-400';
            case 'STABLE': return 'text-gray-400';
            default: return 'text-gray-400';
        }
    };

    const getTrendIcon = (trend: string) => {
        switch (trend) {
            case 'INCREASING': return '↑';
            case 'DECREASING': return '↓';
            case 'STABLE': return '→';
            default: return '→';
        }
    };

    return (
        <div className="space-y-4">
            {/* Convergence Predictions */}
            <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-4">
                <h4 className="text-xs font-mono text-gray-500 mb-3 uppercase tracking-wider">Convergence Forecasts</h4>
                <div className="space-y-3">
                    {loading ? (
                        <div className="text-center py-4 text-gray-500 text-xs">Loading predictions...</div>
                    ) : displayPredictions.length === 0 ? (
                        <div className="text-center py-4 text-gray-500 text-xs">No convergence predictions available</div>
                    ) : (
                        displayPredictions.slice(0, 2).map((pred, idx) => (
                            <div key={idx} className="bg-white/5 p-3 rounded-lg border border-white/10">
                                <div className="flex items-center justify-between mb-2">
                                    <span className="font-bold text-white">{pred.tokenSymbol}</span>
                                    <span className="text-xs font-mono text-electric-blue">
                                        {(pred.convergenceProbability * 100).toFixed(0)}% Prob
                                    </span>
                                </div>
                                <div className="flex items-center gap-4 text-xs">
                                    <div>
                                        <span className="text-gray-500">Current: </span>
                                        <span className="text-gray-400">{(pred.currentAlignment * 100).toFixed(0)}%</span>
                                    </div>
                                    <div>
                                        <span className="text-gray-500">Predicted: </span>
                                        <span className="text-green-400">{(pred.predictedAlignment * 100).toFixed(0)}%</span>
                                    </div>
                                </div>
                                {pred.predictedConvergenceTime && (
                                    <div className="mt-2 text-xs text-gray-500 font-mono">
                                        Est: {new Date(pred.predictedConvergenceTime).toLocaleTimeString()}
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Cross-Platform Correlation */}
            {displayCorrelations.length > 0 && (
                <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-4">
                    <h4 className="text-xs font-mono text-gray-500 mb-3 uppercase tracking-wider">Cross-Platform Correlation</h4>
                    <div className="space-y-2">
                        {displayCorrelations[0] && (
                            <>
                                <div className="grid grid-cols-2 gap-2 text-xs">
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">FC ↔ DC:</span>
                                        <span className={`${getTrendColor(displayCorrelations[0].trends.farcasterDiscord)}`}>
                                            {(displayCorrelations[0].farcasterDiscord * 100).toFixed(0)}% {getTrendIcon(displayCorrelations[0].trends.farcasterDiscord)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">FC ↔ TG:</span>
                                        <span className={`${getTrendColor(displayCorrelations[0].trends.farcasterTelegram)}`}>
                                            {(displayCorrelations[0].farcasterTelegram * 100).toFixed(0)}% {getTrendIcon(displayCorrelations[0].trends.farcasterTelegram)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">DC ↔ TG:</span>
                                        <span className={`${getTrendColor(displayCorrelations[0].trends.discordTelegram)}`}>
                                            {(displayCorrelations[0].discordTelegram * 100).toFixed(0)}% {getTrendIcon(displayCorrelations[0].trends.discordTelegram)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-gray-500">Overall:</span>
                                        <span className="text-electric-blue">
                                            {(displayCorrelations[0].overallAlignment * 100).toFixed(0)}%
                                        </span>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* Narrative Formations */}
            {displayNarratives.length > 0 && (
                <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-4">
                    <h4 className="text-xs font-mono text-gray-500 mb-3 uppercase tracking-wider">Formation Alerts</h4>
                    <div className="space-y-2">
                        {displayNarratives.map((narrative, idx) => (
                            <div key={idx} className="bg-white/5 p-3 rounded-lg border border-white/10">
                                <div className="flex items-center justify-between mb-1">
                                    <span className="font-bold text-white text-xs">{narrative.tokenSymbol}</span>
                                    {narrative.earlySignal && (
                                        <span className="text-[10px] px-2 py-0.5 bg-green-500/20 text-green-400 rounded font-mono">
                                            EARLY
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-gray-400 mb-2">{narrative.narrative}</p>
                                <div className="flex items-center gap-2 text-xs text-gray-500">
                                    <span>Strength: {(narrative.formationStrength * 100).toFixed(0)}%</span>
                                    <span>•</span>
                                    <span>Velocity: {(narrative.velocity * 100).toFixed(0)}%</span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
