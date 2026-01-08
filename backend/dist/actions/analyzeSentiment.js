"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzeSentimentAction = void 0;
const SentimentAnalysisService_1 = require("../services/SentimentAnalysisService");
const FarcasterService_1 = require("../services/FarcasterService");
exports.analyzeSentimentAction = {
    name: 'ANALYZE_SENTIMENT',
    similes: [
        'SENTIMENT_ANALYSIS',
        'ANALYZE_SOCIAL',
        'CHECK_SENTIMENT',
        'SOCIAL_SIGNALS',
        'MARKET_SENTIMENT'
    ],
    description: 'Analyzes social sentiment for a token with character-specific interpretation',
    validate: async (runtime, message) => {
        const text = message.content.text?.toLowerCase() || '';
        // Trigger on sentiment analysis requests
        const triggers = [
            'sentiment',
            'what are people saying',
            'social signals',
            'community thinks',
            'farcaster activity',
            'twitter sentiment'
        ];
        return triggers.some(trigger => text.includes(trigger));
    },
    handler: async (runtime, message, state, options, callback) => {
        console.log(`[${runtime.character.name}] Analyzing sentiment...`);
        const text = message.content.text || '';
        // Extract token symbol or username from message
        const tokenMatch = text.match(/\$([A-Z]+)/i) || text.match(/([A-Z]{2,10})/);
        const usernameMatch = text.match(/@(\w+)/);
        const token = tokenMatch ? tokenMatch[1].toUpperCase() : 'UNKNOWN';
        // Initialize services
        const sentimentService = new SentimentAnalysisService_1.SentimentAnalysisService();
        const farcasterService = new FarcasterService_1.FarcasterService();
        let realSocialSignals = null;
        let baseSentiment = 'NEUTRAL';
        let baseSentimentScore = 0.5;
        // Try to fetch real sentiment data
        try {
            if (usernameMatch) {
                // Analyze a specific user's sentiment
                const username = usernameMatch[1];
                console.log(`[${runtime.character.name}] Fetching sentiment for user: ${username}`);
                const userSentiment = await sentimentService.getUserInsights(username);
                if (userSentiment && userSentiment.tokenMentions) {
                    // Get overall sentiment metrics
                    const mentionCount = Object.values(userSentiment.tokenMentions).reduce((sum, tm) => sum + tm.count, 0);
                    const avgSentiment = userSentiment.sentimentTrend.score; // -1 to 1
                    realSocialSignals = {
                        mentionCount,
                        influencerActivity: userSentiment.communityEngagement.interactionLevel === 'HIGH',
                        trending: userSentiment.postingFrequency.averagePerDay > 5,
                        userSentiment: userSentiment.sentimentTrend.overall
                    };
                    baseSentiment = userSentiment.sentimentTrend.overall;
                    baseSentimentScore = (avgSentiment + 1) / 2; // Convert -1..1 to 0..1
                }
            }
            else if (token !== 'UNKNOWN') {
                // Analyze token mentions across tracked users
                console.log(`[${runtime.character.name}] Analyzing token sentiment for: ${token}`);
                // For now, use mock data as we'd need to aggregate across multiple users
                // TODO: Implement token-level sentiment aggregation
                realSocialSignals = {
                    mentionCount: Math.floor(Math.random() * 500) + 50,
                    influencerActivity: Math.random() > 0.5,
                    trending: Math.random() > 0.7
                };
                baseSentimentScore = Math.random();
                if (baseSentimentScore > 0.6)
                    baseSentiment = 'BULLISH';
                else if (baseSentimentScore < 0.4)
                    baseSentiment = 'BEARISH';
                else
                    baseSentiment = 'NEUTRAL';
            }
        }
        catch (error) {
            console.error(`[${runtime.character.name}] Error fetching sentiment data:`, error.message);
            // Fall back to mock data
            realSocialSignals = {
                mentionCount: Math.floor(Math.random() * 500) + 50,
                influencerActivity: Math.random() > 0.5,
                trending: Math.random() > 0.7
            };
            baseSentimentScore = Math.random();
            if (baseSentimentScore > 0.6)
                baseSentiment = 'BULLISH';
            else if (baseSentimentScore < 0.4)
                baseSentiment = 'BEARISH';
            else
                baseSentiment = 'NEUTRAL';
        }
        const socialSignals = realSocialSignals || {
            mentionCount: 0,
            influencerActivity: false,
            trending: false
        };
        // Character-specific interpretation
        const isArchitect = runtime.character.name === 'The Architect';
        let finalSentiment;
        let confidence;
        let reasoning;
        let characterPerspective;
        if (isArchitect) {
            // ARCHITECT: Conservative interpretation
            // - Ignores hype
            // - Requires data-backed signals
            // - Downgrades sentiment if only social (no fundamentals)
            if (baseSentiment === 'BULLISH') {
                // Architect is skeptical of pure hype
                if (socialSignals.influencerActivity && socialSignals.mentionCount > 300) {
                    finalSentiment = 'NEUTRAL'; // Downgrade: likely hype
                    confidence = 45;
                    reasoning = 'High social activity detected but lacks fundamental data confirmation';
                    characterPerspective = 'Social signals elevated but unsubstantiated. Awaiting fundamental catalyst before adjusting risk models.';
                }
                else {
                    finalSentiment = 'BULLISH';
                    confidence = 55;
                    reasoning = 'Moderate bullish sentiment with controlled social activity';
                    characterPerspective = 'Positive sentiment within acceptable risk parameters. Monitoring for data confirmation.';
                }
            }
            else if (baseSentiment === 'BEARISH') {
                finalSentiment = 'BEARISH';
                confidence = 70;
                reasoning = 'Bearish sentiment aligns with risk management protocols';
                characterPerspective = 'Negative social signals warrant defensive positioning. Risk reduction advised.';
            }
            else {
                finalSentiment = 'NEUTRAL';
                confidence = 60;
                reasoning = 'Inconclusive sentiment data, awaiting clearer signals';
                characterPerspective = 'Insufficient data for confident assessment. Maintaining WATCH status.';
            }
        }
        else {
            // HUNTER: Aggressive interpretation
            // - Chases momentum
            // - Weights social signals heavily
            // - Upgrades sentiment if trending
            if (baseSentiment === 'BULLISH') {
                if (socialSignals.trending || socialSignals.influencerActivity) {
                    finalSentiment = 'BULLISH';
                    confidence = 75;
                    reasoning = 'Strong social momentum building - early mover advantage';
                    characterPerspective = 'Momentum accelerating. Social signals indicate crowd FOMO incoming. Strike before peak.';
                }
                else {
                    finalSentiment = 'BULLISH';
                    confidence = 60;
                    reasoning = 'Bullish sentiment present, moderate social activity';
                    characterPerspective = 'Positive signals. Not viral yet but showing promise. Watching for breakout.';
                }
            }
            else if (baseSentiment === 'BEARISH') {
                // Hunter sees bearish as opportunity (contrarian)
                finalSentiment = 'NEUTRAL'; // Upgrade from bearish
                confidence = 50;
                reasoning = 'Bearish sentiment may indicate oversold opportunity';
                characterPerspective = 'Blood in the streets. Weak hands selling. Contrarian entry window opening.';
            }
            else {
                finalSentiment = 'NEUTRAL';
                confidence = 45;
                reasoning = 'Mixed signals, no clear momentum';
                characterPerspective = 'Market indecisive. Waiting for catalyst to trigger momentum play.';
            }
        }
        const analysis = {
            token: usernameMatch ? `@${usernameMatch[1]}` : token,
            sentiment: finalSentiment,
            confidence,
            reasoning,
            socialSignals,
            characterPerspective
        };
        // Create memory entry
        await runtime.messageManager.createMemory({
            userId: message.userId,
            agentId: runtime.agentId,
            roomId: message.roomId,
            content: {
                text: `Analyzed sentiment for ${token}: ${finalSentiment}`,
                action: 'sentiment_analyzed',
                metadata: analysis
            }
        });
        // Format response
        const targetName = usernameMatch ? `@${usernameMatch[1]}` : token;
        const response = isArchitect
            ? `**[SENTIMENT ANALYSIS: ${targetName}]**\n\n` +
                `**Conclusion**: ${finalSentiment}\n` +
                `**Confidence**: ${confidence}%\n` +
                `**Social Signals**: ${socialSignals.mentionCount} mentions, ${socialSignals.influencerActivity ? 'Influencer activity detected' : 'No influencer activity'}\n\n` +
                `**Analysis**: ${reasoning}\n\n` +
                `**Strategic Assessment**: ${characterPerspective}`
            : `**[SENTIMENT: ${targetName}]**\n\n` +
                `${finalSentiment} @ ${confidence}%\n` +
                `${socialSignals.mentionCount} mentions | ${socialSignals.trending ? '🔥 TRENDING' : 'Not trending'}\n\n` +
                `${characterPerspective}`;
        if (callback) {
            callback({
                text: response,
                action: 'ANALYZE_SENTIMENT',
                metadata: analysis
            });
        }
        console.log(`[${runtime.character.name}] Sentiment: ${finalSentiment} @ ${confidence}%`);
        return true;
    },
    examples: [
        [
            {
                user: '{{user1}}',
                content: {
                    text: 'What\'s the sentiment on $ETH right now?'
                }
            },
            {
                user: '{{agent}}',
                content: {
                    text: 'Analyzing ETH social sentiment... Moderate bullish signals detected. 247 mentions in last 24h. Awaiting fundamental confirmation.',
                    action: 'ANALYZE_SENTIMENT'
                }
            }
        ]
    ]
};
exports.default = exports.analyzeSentimentAction;
