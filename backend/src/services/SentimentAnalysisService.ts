import { FarcasterService, Cast } from './FarcasterService';
import { IdentityService } from './IdentityService';
import { PersonalityService } from './PersonalityService';
import axios from 'axios';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const SENTIMENT_DIR = path.join(DATA_DIR, 'sentiment');
const CASTS_DIR = path.join(SENTIMENT_DIR, 'casts');
const INSIGHTS_DIR = path.join(SENTIMENT_DIR, 'insights');

// Ensure directories exist
[CASTS_DIR, INSIGHTS_DIR].forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

export interface TokenMention {
    tokenSymbol: string;
    tokenAddress?: string;
    count: number;
    contexts: string[]; // What they said about it
    sentiment: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
    firstMentioned: string;
    lastMentioned: string;
    averageSentimentScore: number; // 0-1
}

export interface UserSentimentInsights {
    username: string;
    fid: number;
    lastFetched: string;
    lastAnalyzed: string;
    tradingStyle: string;
    tokenPreferences: string[];
    tokenMentions?: Record<string, TokenMention>; // Token symbol -> TokenMention
    sentimentTrend: {
        overall: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
        score: number; // -1 to 1
        recentChange: number; // -1 to 1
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

export class SentimentAnalysisService {
    private farcasterService: FarcasterService;
    private personalityService: PersonalityService;
    private cacheExpiryMs: number = 3600000; // 1 hour

    constructor() {
        this.farcasterService = new FarcasterService();
        this.personalityService = new PersonalityService();
    }

    /**
     * Normalize username (remove .eth suffix if present)
     */
    private normalizeUsername(username: string): string {
        return username.replace(/\.eth$/i, '');
    }

    /**
     * Resolve username to FID
     */
    private async resolveUsernameToFid(username: string): Promise<number | null> {
        try {
            const apiKey = process.env.NEYNAR_API_KEY;
            if (!apiKey) {
                console.error('[SentimentAnalysis] NEYNAR_API_KEY not configured');
                return null;
            }

            // Normalize username (remove .eth suffix)
            const normalizedUsername = this.normalizeUsername(username);

            const searchResult = await fetch(
                `https://api.neynar.com/v2/farcaster/user/search?q=${encodeURIComponent(normalizedUsername)}&viewer_fid=3`,
                {
                    headers: {
                        'api_key': apiKey,
                        'accept': 'application/json'
                    }
                }
            );

            if (searchResult.ok) {
                const data = await searchResult.json();
                const users = data.result?.users || data.users || [];
                if (users.length > 0) {
                    return users[0].fid;
                }
            }
            return null;
        } catch (error: any) {
            console.error(`[SentimentAnalysis] Failed to resolve username ${username}:`, error.message);
            return null;
        }
    }

    /**
     * Get cached casts or fetch fresh if expired
     */
    private getCastsFilePath(username: string): string {
        const normalized = this.normalizeUsername(username).toLowerCase();
        return path.join(CASTS_DIR, `${normalized}.json`);
    }

    private getInsightsFilePath(username: string): string {
        const normalized = this.normalizeUsername(username).toLowerCase();
        return path.join(INSIGHTS_DIR, `${normalized}.json`);
    }

    /**
     * Load cached casts if available and not expired
     */
    private loadCachedCasts(username: string): { casts: Cast[]; lastFetched: string } | null {
        const filePath = this.getCastsFilePath(username);
        if (!fs.existsSync(filePath)) {
            return null;
        }

        try {
            const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
            const lastFetched = new Date(data.lastFetched);
            const now = new Date();
            const ageMs = now.getTime() - lastFetched.getTime();

            // Return cached data if not expired
            if (ageMs < this.cacheExpiryMs) {
                return {
                    casts: data.casts || [],
                    lastFetched: data.lastFetched
                };
            }
        } catch (error: any) {
            console.error(`[SentimentAnalysis] Failed to load cached casts for ${username}:`, error.message);
        }

        return null;
    }

    /**
     * Save casts to cache
     */
    private saveCasts(username: string, fid: number, casts: Cast[]): void {
        const filePath = this.getCastsFilePath(username);
        const data = {
            username,
            fid,
            lastFetched: new Date().toISOString(),
            casts
        };
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    }

    /**
     * Save insights to cache
     */
    private saveInsights(username: string, fid: number, insights: UserSentimentInsights): void {
        const filePath = this.getInsightsFilePath(username);
        fs.writeFileSync(filePath, JSON.stringify(insights, null, 2));
    }

    /**
     * Load cached insights
     */
    private loadCachedInsights(username: string): UserSentimentInsights | null {
        const filePath = this.getInsightsFilePath(username);
        if (!fs.existsSync(filePath)) {
            return null;
        }

        try {
            return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        } catch (error: any) {
            console.error(`[SentimentAnalysis] Failed to load cached insights for ${username}:`, error.message);
            return null;
        }
    }

    /**
     * Fetch user casts (with caching)
     */
    async fetchUserCasts(username: string, forceRefresh: boolean = false): Promise<Cast[]> {
        // Check cache first
        if (!forceRefresh) {
            const cached = this.loadCachedCasts(username);
            if (cached) {
                console.log(`[SentimentAnalysis] Using cached casts for ${username}`);
                return cached.casts;
            }
        }

        // Resolve username to FID
        const fid = await this.resolveUsernameToFid(username);
        if (!fid) {
            throw new Error(`Could not resolve username ${username} to FID`);
        }

        // Fetch fresh casts
        console.log(`[SentimentAnalysis] Fetching casts for ${username} (FID: ${fid})`);
        const casts = await this.farcasterService.fetchUserCasts(fid, 100);

        // Save to cache
        this.saveCasts(username, fid, casts);

        return casts;
    }

    /**
     * Analyze user casts with LLM
     */
    async analyzeUserCasts(username: string, casts: Cast[]): Promise<UserSentimentInsights> {
        if (casts.length === 0) {
            throw new Error(`No casts available for ${username}`);
        }

        // Resolve FID
        const fid = await this.resolveUsernameToFid(username);
        if (!fid) {
            throw new Error(`Could not resolve username ${username} to FID`);
        }

        // Prepare cast content for analysis
        const castTexts = casts
            .slice(0, 50) // Limit to most recent 50 for token efficiency
            .map(cast => `[${new Date(cast.timestamp).toLocaleDateString()}] ${cast.text}`)
            .join('\n\n');

        // Create analysis prompt - emphasize comprehensive token extraction
        const analysisPrompt = `Analyze these Farcaster casts from @${username}. Extract ALL token mentions with sentiment. Be thorough - include every cryptocurrency token mentioned, even if mentioned briefly or in passing. Return ONLY valid JSON, no other text.

CASTS:
${castTexts}

Required JSON format:
{
  "tradingStyle": "brief description",
  "tokenPreferences": ["token1", "token2"],
  "tokenMentions": {
    "TOKEN_SYMBOL": {
      "count": 5,
      "contexts": ["what they said about it"],
      "sentiment": "BULLISH|BEARISH|NEUTRAL",
      "firstMentioned": "2024-01-01T00:00:00Z",
      "lastMentioned": "2024-01-15T00:00:00Z",
      "averageSentimentScore": 0.75
    }
  },
  "sentimentTrend": {"overall": "BULLISH|BEARISH|NEUTRAL", "score": 0.5, "recentChange": 0.1},
  "postingFrequency": {"averagePerDay": 5.0, "mostActiveDays": ["Monday"], "postingPattern": "brief pattern"},
  "riskTolerance": "LOW|MEDIUM|HIGH",
  "marketTiming": {"pattern": "brief description", "typicalHoldTime": "brief description"},
  "communityEngagement": {"style": "brief description", "interactionLevel": "LOW|MEDIUM|HIGH"},
  "keyThemes": ["theme1", "theme2"],
  "summary": "brief summary"
}

CRITICAL: For tokenMentions, extract EVERY cryptocurrency token mentioned in the casts. This includes:
- Common tokens (ETH, BTC, SOL, BASE, DEGEN, WETH, USDC, USDT, etc.)
- Less common tokens mentioned by symbol (any 2-6 letter uppercase symbols)
- Tokens mentioned with $ prefix ($SYMBOL format)
- Tokens mentioned by full name (ethereum, bitcoin, solana, etc.)
- Include tokens even if mentioned only once or in passing
- Extract sentiment for each token based on context

Return ONLY the JSON object, nothing else.`;

        try {
            // Call OpenAI directly with higher token limit for JSON responses
            const openaiKey = process.env.OPENAI_API_KEY;
            if (!openaiKey) {
                console.error('[SentimentAnalysis] OPENAI_API_KEY not configured');
                throw new Error('OPENAI_API_KEY not configured');
            }

            console.log(`[SentimentAnalysis] Calling OpenAI API for ${username}...`);
            console.log(`[SentimentAnalysis] Cast text length: ${castTexts.length} chars`);

            const llmResponse = await axios.post(
                'https://api.openai.com/v1/chat/completions',
                {
                    model: "gpt-4o-mini",
                    messages: [
                        {
                            role: "system",
                            content: "You are a data analyst. Always respond with valid JSON only, no explanations or markdown."
                        },
                        {
                            role: "user",
                            content: analysisPrompt
                        }
                    ],
                    max_tokens: 1500, // Much higher for comprehensive JSON
                    temperature: 0.3 // Lower temperature for more consistent JSON
                },
                {
                    headers: { 'Authorization': `Bearer ${openaiKey}` },
                    timeout: 60000 // 60 second timeout for longer analysis
                }
            );

            console.log(`[SentimentAnalysis] OpenAI API call successful`);
            const response = llmResponse.data?.choices?.[0]?.message?.content || '';
            console.log(`[SentimentAnalysis] LLM response length: ${response.length} chars`);
            console.log(`[SentimentAnalysis] LLM response preview: ${response.substring(0, 200)}...`);

            // Parse JSON response (may need cleanup)
            let insightsData: any;
            try {
                // Try to extract JSON from response - handle markdown code blocks
                let jsonText = response.trim();

                // Remove markdown code blocks if present
                jsonText = jsonText.replace(/```json\s*/g, '').replace(/```\s*/g, '');

                // Try to find JSON object
                const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                    insightsData = JSON.parse(jsonMatch[0]);
                    console.log(`[SentimentAnalysis] Successfully parsed LLM JSON response`);
                } else {
                    throw new Error('No JSON found in response');
                }
            } catch (parseError: any) {
                // Fallback: create basic insights from keyword analysis
                console.warn(`[SentimentAnalysis] Failed to parse LLM response: ${parseError.message}`);
                console.warn(`[SentimentAnalysis] Response was: ${response.substring(0, 500)}`);
                insightsData = this.fallbackAnalysis(casts);
            }

            // Calculate posting frequency
            const postingFrequency = this.calculatePostingFrequency(casts);

            // Extract tokens from ALL casts using regex (not just first 50)
            const regexExtractedTokens = this.extractTokensFromCasts(casts);
            console.log(`[SentimentAnalysis] Regex extracted ${regexExtractedTokens.size} unique tokens from all casts`);

            // Process token mentions from LLM
            const tokenMentions: Record<string, TokenMention> = {};
            if (insightsData.tokenMentions && typeof insightsData.tokenMentions === 'object') {
                for (const [symbol, mentionData] of Object.entries(insightsData.tokenMentions)) {
                    const mention = mentionData as any;
                    if (mention && typeof mention === 'object') {
                        tokenMentions[symbol.toUpperCase()] = {
                            tokenSymbol: symbol.toUpperCase(),
                            tokenAddress: mention.tokenAddress,
                            count: mention.count || 0,
                            contexts: Array.isArray(mention.contexts) ? mention.contexts : [],
                            sentiment: mention.sentiment || 'NEUTRAL',
                            firstMentioned: mention.firstMentioned || new Date().toISOString(),
                            lastMentioned: mention.lastMentioned || new Date().toISOString(),
                            averageSentimentScore: typeof mention.averageSentimentScore === 'number'
                                ? Math.max(0, Math.min(1, mention.averageSentimentScore))
                                : 0.5
                        };
                    }
                }
            }

            // Merge regex-extracted tokens with LLM-extracted tokens
            // Add any tokens found by regex that weren't found by LLM
            regexExtractedTokens.forEach(tokenSymbol => {
                if (!tokenMentions[tokenSymbol]) {
                    // Find first and last mention timestamps for this token
                    let firstMentioned = new Date().toISOString();
                    let lastMentioned = new Date().toISOString();
                    let count = 0;
                    const contexts: string[] = [];

                    casts.forEach(cast => {
                        const text = cast.text.toUpperCase();
                        if (text.includes(tokenSymbol) || text.includes(`$${tokenSymbol}`)) {
                            count++;
                            const castDate = new Date(cast.timestamp).toISOString();
                            if (castDate < firstMentioned) {
                                firstMentioned = castDate;
                            }
                            if (castDate > lastMentioned) {
                                lastMentioned = castDate;
                            }
                            // Extract context (surrounding text)
                            const index = text.indexOf(tokenSymbol);
                            if (index !== -1) {
                                const start = Math.max(0, index - 30);
                                const end = Math.min(text.length, index + tokenSymbol.length + 30);
                                const context = cast.text.substring(start, end).trim();
                                if (context && !contexts.includes(context)) {
                                    contexts.push(context);
                                }
                            }
                        }
                    });

                    // Add token mention with basic sentiment (NEUTRAL by default, can be improved)
                    tokenMentions[tokenSymbol] = {
                        tokenSymbol: tokenSymbol,
                        tokenAddress: undefined,
                        count: count,
                        contexts: contexts.slice(0, 5), // Limit to 5 contexts
                        sentiment: 'NEUTRAL', // Default, could be enhanced with sentiment analysis
                        firstMentioned: firstMentioned,
                        lastMentioned: lastMentioned,
                        averageSentimentScore: 0.5 // Neutral default
                    };
                }
            });

            console.log(`[SentimentAnalysis] Total unique tokens after merging: ${Object.keys(tokenMentions).length}`);

            // Build insights object
            const insights: UserSentimentInsights = {
                username,
                fid,
                lastFetched: new Date().toISOString(),
                lastAnalyzed: new Date().toISOString(),
                tradingStyle: insightsData.tradingStyle || 'Unknown',
                tokenPreferences: insightsData.tokenPreferences || [],
                tokenMentions: Object.keys(tokenMentions).length > 0 ? tokenMentions : undefined,
                sentimentTrend: {
                    overall: insightsData.sentimentTrend?.overall || 'NEUTRAL',
                    score: insightsData.sentimentTrend?.score || 0,
                    recentChange: insightsData.sentimentTrend?.recentChange || 0
                },
                postingFrequency: {
                    averagePerDay: postingFrequency.averagePerDay,
                    mostActiveDays: postingFrequency.mostActiveDays,
                    postingPattern: insightsData.postingFrequency?.postingPattern || postingFrequency.pattern
                },
                riskTolerance: insightsData.riskTolerance || 'MEDIUM',
                marketTiming: {
                    pattern: insightsData.marketTiming?.pattern || 'Unknown',
                    typicalHoldTime: insightsData.marketTiming?.typicalHoldTime || 'Unknown'
                },
                communityEngagement: {
                    style: insightsData.communityEngagement?.style || 'Unknown',
                    interactionLevel: insightsData.communityEngagement?.interactionLevel || 'MEDIUM'
                },
                keyThemes: insightsData.keyThemes || [],
                summary: insightsData.summary || 'Analysis completed'
            };

            // Save insights
            this.saveInsights(username, fid, insights);

            return insights;
        } catch (error: any) {
            console.error(`[SentimentAnalysis] Failed to analyze casts for ${username}:`, error.message);
            // Return fallback insights
            return this.createFallbackInsights(username, fid, casts);
        }
    }

    /**
     * Fallback analysis using keyword matching
     */
    private fallbackAnalysis(casts: Cast[]): any {
        const allText = casts.map(c => c.text.toLowerCase()).join(' ');

        const bullishKeywords = ['moon', 'bullish', 'buy', 'long', 'pump', 'rocket', 'gem', 'alpha'];
        const bearishKeywords = ['dump', 'bearish', 'sell', 'short', 'crash', 'rug', 'scam', 'warning'];

        let bullishCount = 0;
        let bearishCount = 0;

        bullishKeywords.forEach(kw => {
            if (allText.includes(kw)) bullishCount++;
        });

        bearishKeywords.forEach(kw => {
            if (allText.includes(kw)) bearishCount++;
        });

        const sentimentScore = bullishCount > bearishCount ? 0.5 : bearishCount > bullishCount ? -0.5 : 0;

        return {
            tradingStyle: 'Analysis pending',
            tokenPreferences: [],
            sentimentTrend: {
                overall: sentimentScore > 0 ? 'BULLISH' : sentimentScore < 0 ? 'BEARISH' : 'NEUTRAL',
                score: sentimentScore,
                recentChange: 0
            },
            riskTolerance: 'MEDIUM',
            marketTiming: {
                pattern: 'Unknown',
                typicalHoldTime: 'Unknown'
            },
            communityEngagement: {
                style: 'Unknown',
                interactionLevel: 'MEDIUM'
            },
            keyThemes: [],
            summary: 'Basic keyword analysis completed. Full LLM analysis pending.'
        };
    }

    /**
     * Extract tokens from casts using regex patterns
     */
    private extractTokensFromCasts(casts: Cast[]): Set<string> {
        const tokenPatterns = [
            /\b([A-Z]{2,6})\b/g, // 2-6 letter uppercase (ETH, BTC, DEGEN, etc.)
            /\$([A-Z]{2,6})\b/g,  // $SYMBOL format
            /\b(ethereum|bitcoin|solana|base|degen|weth|usdc|usdt|dai|matic|avax|arb|op|polygon|arbitrum|optimism)\b/gi // Common names
        ];

        const foundTokens = new Set<string>();
        const commonTokens = new Set(['ETH', 'BTC', 'SOL', 'BASE', 'DEGEN', 'WETH', 'USDC', 'USDT', 'DAI', 'MATIC', 'AVAX', 'ARB', 'OP', 'POLYGON', 'ARBITRUM', 'OPTIMISM']);

        casts.forEach(cast => {
            const text = cast.text.toUpperCase();
            tokenPatterns.forEach(pattern => {
                try {
                    const matches = text.matchAll(pattern);
                    for (const match of matches) {
                        const token = match[1] || match[0];
                        if (token && token.length >= 2 && token.length <= 6) {
                            const normalized = token.replace('$', '').toUpperCase();
                            // Filter out common words that aren't tokens
                            if (commonTokens.has(normalized) || this.isLikelyToken(normalized)) {
                                foundTokens.add(normalized);
                            }
                        }
                    }
                } catch (error) {
                    // Skip if pattern matching fails
                    console.warn(`[SentimentAnalysis] Token pattern matching failed for cast:`, error);
                }
            });
        });

        return foundTokens;
    }

    /**
     * Check if a symbol is likely a token (not a common English word)
     */
    private isLikelyToken(symbol: string): boolean {
        // Filter out common English words that match token patterns
        const excludeWords = new Set([
            'THE', 'AND', 'FOR', 'ARE', 'BUT', 'NOT', 'YOU', 'ALL', 'CAN', 'HER', 'WAS', 'ONE', 'OUR', 'OUT',
            'DAY', 'GET', 'HAS', 'HIM', 'HIS', 'HOW', 'ITS', 'MAY', 'NEW', 'NOW', 'OLD', 'SEE', 'TWO', 'WAY',
            'WHO', 'BOY', 'DID', 'LET', 'PUT', 'SAY', 'SHE', 'TOO', 'USE', 'YOUR', 'THIS', 'THAT', 'WITH',
            'FROM', 'HAVE', 'WILL', 'WHAT', 'WHEN', 'WHERE', 'WHICH', 'THERE', 'THEIR', 'THESE', 'THOSE'
        ]);
        return !excludeWords.has(symbol) && /^[A-Z]{2,6}$/.test(symbol);
    }

    /**
     * Calculate posting frequency from casts
     */
    private calculatePostingFrequency(casts: Cast[]): { averagePerDay: number; mostActiveDays: string[]; pattern: string } {
        if (casts.length === 0) {
            return { averagePerDay: 0, mostActiveDays: [], pattern: 'No activity' };
        }

        // Group by day
        const dayCounts: Record<string, number> = {};
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

        casts.forEach(cast => {
            const date = new Date(cast.timestamp);
            const dayName = dayNames[date.getDay()];
            dayCounts[dayName] = (dayCounts[dayName] || 0) + 1;
        });

        // Calculate average per day - fix date range calculation
        // Casts are ordered newest-first, so casts[0] is newest and casts[length-1] is oldest
        const newestDate = new Date(casts[0].timestamp);
        const oldestDate = new Date(casts[casts.length - 1].timestamp);
        const timeDiffMs = Math.abs(newestDate.getTime() - oldestDate.getTime());
        const timeDiffDays = timeDiffMs / (1000 * 60 * 60 * 24);
        // Use actual calendar days, minimum 1 (for same-day posts)
        const totalDays = Math.max(1, Math.ceil(timeDiffDays));
        const averagePerDay = casts.length / totalDays;

        // Find most active days
        const sortedDays = Object.entries(dayCounts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([day]) => day);

        return {
            averagePerDay: Math.round(averagePerDay * 10) / 10,
            mostActiveDays: sortedDays,
            pattern: sortedDays.length > 0 ? `Most active on ${sortedDays.join(', ')}` : 'No clear pattern'
        };
    }

    /**
     * Create fallback insights when analysis fails
     */
    private createFallbackInsights(username: string, fid: number, casts: Cast[]): UserSentimentInsights {
        const postingFrequency = this.calculatePostingFrequency(casts);
        const fallback = this.fallbackAnalysis(casts);

        return {
            username,
            fid,
            lastFetched: new Date().toISOString(),
            lastAnalyzed: new Date().toISOString(),
            tradingStyle: fallback.tradingStyle,
            tokenPreferences: fallback.tokenPreferences,
            tokenMentions: undefined, // No token mentions in fallback
            sentimentTrend: fallback.sentimentTrend,
            postingFrequency: {
                averagePerDay: postingFrequency.averagePerDay,
                mostActiveDays: postingFrequency.mostActiveDays,
                postingPattern: postingFrequency.pattern
            },
            riskTolerance: fallback.riskTolerance,
            marketTiming: fallback.marketTiming,
            communityEngagement: fallback.communityEngagement,
            keyThemes: fallback.keyThemes,
            summary: fallback.summary
        };
    }

    /**
     * Fetch and analyze user (complete flow)
     */
    async fetchAndAnalyzeUser(username: string, forceRefresh: boolean = false): Promise<UserSentimentInsights> {
        // Check for cached insights first
        if (!forceRefresh) {
            const cached = this.loadCachedInsights(username);
            if (cached) {
                // Check if casts are fresh enough
                const cachedCasts = this.loadCachedCasts(username);
                if (cachedCasts) {
                    console.log(`[SentimentAnalysis] Using cached insights for ${username}`);
                    return cached;
                }
            }
        }

        // Fetch casts
        const casts = await this.fetchUserCasts(username, forceRefresh);

        // Analyze
        return await this.analyzeUserCasts(username, casts);
    }

    /**
     * Get insights for a user (cached or fresh)
     */
    async getUserInsights(username: string): Promise<UserSentimentInsights | null> {
        return this.loadCachedInsights(username);
    }

    /**
     * List all users with sentiment data
     */
    listUsersWithData(): string[] {
        if (!fs.existsSync(INSIGHTS_DIR)) {
            return [];
        }

        return fs.readdirSync(INSIGHTS_DIR)
            .filter(file => file.endsWith('.json'))
            .map(file => file.replace('.json', ''));
    }
}

