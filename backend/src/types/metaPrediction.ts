export interface ConvergencePrediction {
    tokenAddress: string;
    tokenSymbol: string;
    platforms: string[];
    currentAlignment: number; // 0-1 current correlation
    predictedAlignment: number; // 0-1 predicted future correlation
    convergenceProbability: number; // 0-1 likelihood
    predictedConvergenceTime?: Date;
    confidence: number; // 0-100
    reasoning: string;
}

export interface NarrativeFormation {
    tokenAddress: string;
    tokenSymbol: string;
    narrative: string; // What story is emerging
    platforms: string[]; // Where it's forming
    formationStrength: number; // 0-1 how strong
    velocity: number; // How fast it's spreading
    earlySignal: boolean; // True if detected before mainstream
    detectedAt: Date;
}

export interface CrossPlatformCorrelation {
    tokenAddress: string;
    tokenSymbol: string;
    farcasterDiscord: number; // Correlation score 0-1
    farcasterTelegram: number;
    discordTelegram: number;
    overallAlignment: number;
    trends: {
        farcasterDiscord: 'INCREASING' | 'DECREASING' | 'STABLE';
        farcasterTelegram: 'INCREASING' | 'DECREASING' | 'STABLE';
        discordTelegram: 'INCREASING' | 'DECREASING' | 'STABLE';
    };
}

export interface MetaFormationForecast {
    tokenAddress: string;
    tokenSymbol: string;
    formationProbability: number; // 0-1
    predictedFormationTime?: Date;
    forecastHorizon: number; // hours ahead
    factors: {
        sentimentVelocity: number;
        tradingVelocity: number;
        marketVelocity: number;
        narrativeStrength: number;
    };
    confidence: number; // 0-100
}
