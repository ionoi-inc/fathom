import axios, { AxiosInstance } from 'axios';
import {
    DFlowEvent,
    DFlowEventsResponse,
    DFlowMarket,
    DFlowMarketDetails,
    MarketStatus,
} from '../../types/predictionMarket';

/**
 * DFlow Prediction Market API Client
 *
 * Integrates with DFlow's prediction market metadata API
 * to discover, analyze, and track prediction markets on Solana.
 *
 * API Docs: https://pond.dflow.net/prediction-market-metadata-api-reference
 */
export class DFlowPredictionService {
    private client: AxiosInstance;
    private cache: Map<string, { data: any; timestamp: number }> = new Map();
    private CACHE_TTL_MS = 30000; // 30 seconds

    constructor(apiKey?: string) {
        const key = apiKey || process.env.DFLOW_API_KEY;

        if (!key) {
            console.warn('[DFlowPredictionService] No API key provided. Service will not work.');
        }

        this.client = axios.create({
            baseURL: process.env.DFLOW_BASE_URL || 'https://prediction-markets-api.dflow.net/api/v1',
            headers: {
                'x-api-key': key || '',
                'Content-Type': 'application/json',
            },
            timeout: 10000,
        });

        console.log('[DFlowPredictionService] Initialized');
    }

    /**
     * Check if service is properly configured
     */
    isConfigured(): boolean {
        return !!process.env.DFLOW_API_KEY;
    }

    // ========================================
    // MARKET DISCOVERY
    // ========================================

    /**
     * Get active prediction market events
     *
     * @param options Query options
     * @returns List of active events
     */
    async getActiveMarkets(options?: {
        limit?: number;
        withNestedMarkets?: boolean;
        seriesTickers?: string[];
        status?: MarketStatus;
        sort?: 'volume' | 'volume24h' | 'liquidity' | 'openInterest' | 'startDate';
        cursor?: number;
    }): Promise<DFlowEvent[]> {
        try {
            const cacheKey = `markets:${JSON.stringify(options)}`;
            const cached = this.getFromCache(cacheKey);
            if (cached) return cached;

            const params: any = {
                limit: options?.limit || 50,
                withNestedMarkets: options?.withNestedMarkets !== false, // Default true
                isInitialized: true,
            };

            if (options?.seriesTickers && options.seriesTickers.length > 0) {
                params.seriesTickers = options.seriesTickers.join(',');
            }

            if (options?.status) {
                params.status = options.status;
            }

            if (options?.sort) {
                params.sort = options.sort;
            }

            if (options?.cursor) {
                params.cursor = options.cursor;
            }

            const response = await this.client.get<DFlowEventsResponse>('/events', { params });
            const events = response.data.events || [];

            this.setCache(cacheKey, events);

            console.log(`[DFlowPredictionService] Fetched ${events.length} markets`);
            return events;
        } catch (error: any) {
            console.error('[DFlowPredictionService] Error fetching markets:', error.message);
            throw new Error(`Failed to fetch markets: ${error.message}`);
        }
    }

    /**
     * Search for markets by query string
     *
     * @param query Search query (title or ticker)
     * @returns Matching events
     */
    async searchMarkets(query: string): Promise<DFlowEvent[]> {
        try {
            const response = await this.client.get<DFlowEventsResponse>('/search', {
                params: {
                    query,
                    withNestedMarkets: true,
                },
            });

            const events = response.data.events || [];
            console.log(`[DFlowPredictionService] Search "${query}" found ${events.length} results`);
            return events;
        } catch (error: any) {
            console.error('[DFlowPredictionService] Error searching markets:', error.message);
            throw new Error(`Failed to search markets: ${error.message}`);
        }
    }

    /**
     * Get detailed information about a specific event
     *
     * @param eventTicker Event ticker (e.g., "KXBTC-26JAN25-101K")
     * @returns Event details with nested markets
     */
    async getEventDetails(eventTicker: string): Promise<DFlowEvent> {
        try {
            const cacheKey = `event:${eventTicker}`;
            const cached = this.getFromCache(cacheKey);
            if (cached) return cached;

            const response = await this.client.get<DFlowEvent>(`/event/${eventTicker}`, {
                params: { withNestedMarkets: true },
            });

            const event = response.data;
            this.setCache(cacheKey, event);

            return event;
        } catch (error: any) {
            console.error(`[DFlowPredictionService] Error fetching event ${eventTicker}:`, error.message);
            throw new Error(`Failed to fetch event: ${error.message}`);
        }
    }

    /**
     * Get specific market details
     *
     * @param marketTicker Market ticker
     * @returns Market details
     */
    async getMarketDetails(marketTicker: string): Promise<DFlowMarketDetails> {
        try {
            const cacheKey = `market:${marketTicker}`;
            const cached = this.getFromCache(cacheKey);
            if (cached) return cached;

            const response = await this.client.get<DFlowMarketDetails>(`/market/${marketTicker}`);
            const market = response.data;

            this.setCache(cacheKey, market);
            return market;
        } catch (error: any) {
            console.error(`[DFlowPredictionService] Error fetching market ${marketTicker}:`, error.message);
            throw new Error(`Failed to fetch market: ${error.message}`);
        }
    }

    /**
     * Get markets by category/series
     *
     * @param seriesTickers List of series (e.g., ["crypto", "sports"])
     * @returns Filtered events
     */
    async getMarketsByCategory(seriesTickers: string[]): Promise<DFlowEvent[]> {
        return this.getActiveMarkets({
            seriesTickers,
            sort: 'volume24h',
            limit: 100,
        });
    }

    /**
     * Get high-volume markets
     *
     * @param minVolume24h Minimum 24h volume
     * @returns High-volume events
     */
    async getHighVolumeMarkets(minVolume24h: number = 10000): Promise<DFlowEvent[]> {
        const markets = await this.getActiveMarkets({
            sort: 'volume24h',
            limit: 100,
        });

        return markets.filter(m => (m.volume24h || 0) >= minVolume24h);
    }

    /**
     * Get markets closing soon
     *
     * @param hoursUntilClose Maximum hours until close
     * @returns Events closing soon
     */
    async getMarketsClosingSoon(hoursUntilClose: number = 24): Promise<DFlowEvent[]> {
        const markets = await this.getActiveMarkets({
            status: 'active',
            sort: 'startDate',
            limit: 100,
        });

        const nowMs = Date.now();
        const thresholdMs = nowMs + (hoursUntilClose * 60 * 60 * 1000);

        return markets.filter(m => {
            if (!m.strikeDate) return false;
            return m.strikeDate <= thresholdMs;
        });
    }

    // ========================================
    // MARKET DATA
    // ========================================

    /**
     * Get current odds for a market
     *
     * @param marketTicker Market ticker
     * @returns YES/NO odds and implied probabilities
     */
    async getCurrentOdds(marketTicker: string): Promise<{
        yesPrice: number;
        noPrice: number;
        yesImplied: number;
        noImplied: number;
    }> {
        const market = await this.getMarketDetails(marketTicker);

        return {
            yesPrice: market.yesPrice || 0,
            noPrice: market.noPrice || 0,
            yesImplied: market.yesImplied || 0,
            noImplied: market.noImplied || 0,
        };
    }

    /**
     * Get market liquidity and volume metrics
     *
     * @param marketTicker Market ticker
     * @returns Liquidity metrics
     */
    async getMarketMetrics(marketTicker: string): Promise<{
        liquidity: number;
        volume: number;
        volume24h: number;
        openInterest?: number;
    }> {
        const market = await this.getMarketDetails(marketTicker);

        return {
            liquidity: market.liquidity || 0,
            volume: market.volume || 0,
            volume24h: market.volume24h || 0,
            openInterest: 0, // Not available in current API
        };
    }

    /**
     * Check if market is still active for betting
     *
     * @param marketTicker Market ticker
     * @returns True if active
     */
    async isMarketActive(marketTicker: string): Promise<boolean> {
        try {
            const market = await this.getMarketDetails(marketTicker);
            return market.status === 'active' && !market.resolved;
        } catch {
            return false;
        }
    }

    /**
     * Check if market is resolved
     *
     * @param marketTicker Market ticker
     * @returns Resolution status and outcome
     */
    async getMarketResolution(marketTicker: string): Promise<{
        resolved: boolean;
        outcome?: boolean; // true = YES, false = NO
    }> {
        try {
            const market = await this.getMarketDetails(marketTicker);
            return {
                resolved: market.resolved || false,
                outcome: market.outcome,
            };
        } catch {
            return { resolved: false };
        }
    }

    // ========================================
    // UTILITY METHODS
    // ========================================

    /**
     * Format market for display
     */
    formatMarketForDisplay(event: DFlowEvent, market?: DFlowMarket): string {
        const firstMarket = market || event.markets?.[0];

        let text = `📊 **${event.title}**\n`;

        if (event.subtitle) {
            text += `${event.subtitle}\n`;
        }

        if (firstMarket) {
            const yesPercent = ((firstMarket.yesImplied || 0) * 100).toFixed(1);
            const noPercent = ((firstMarket.noImplied || 0) * 100).toFixed(1);
            text += `\nOdds: YES ${yesPercent}% | NO ${noPercent}%\n`;
        }

        if (event.volume24h) {
            text += `Volume (24h): $${this.formatNumber(event.volume24h)}\n`;
        }

        if (event.liquidity) {
            text += `Liquidity: $${this.formatNumber(event.liquidity)}\n`;
        }

        if (event.strikeDate) {
            const hoursUntil = (event.strikeDate - Date.now()) / (1000 * 60 * 60);
            if (hoursUntil > 0) {
                text += `Closes in: ${this.formatTimeUntil(hoursUntil)}\n`;
            }
        }

        text += `\nTicker: \`${event.ticker}\``;

        return text;
    }

    /**
     * Format number with commas
     */
    private formatNumber(num: number): string {
        if (num >= 1000000) {
            return `${(num / 1000000).toFixed(2)}M`;
        } else if (num >= 1000) {
            return `${(num / 1000).toFixed(1)}K`;
        }
        return num.toFixed(0);
    }

    /**
     * Format time until close
     */
    private formatTimeUntil(hours: number): string {
        if (hours < 1) {
            return `${Math.round(hours * 60)} minutes`;
        } else if (hours < 24) {
            return `${Math.round(hours)} hours`;
        } else {
            return `${Math.round(hours / 24)} days`;
        }
    }

    // ========================================
    // CACHE MANAGEMENT
    // ========================================

    private getFromCache(key: string): any {
        const cached = this.cache.get(key);
        if (!cached) return null;

        const age = Date.now() - cached.timestamp;
        if (age > this.CACHE_TTL_MS) {
            this.cache.delete(key);
            return null;
        }

        return cached.data;
    }

    private setCache(key: string, data: any): void {
        this.cache.set(key, {
            data,
            timestamp: Date.now(),
        });
    }

    clearCache(): void {
        this.cache.clear();
    }

    // ========================================
    // HEALTH CHECK
    // ========================================

    /**
     * Test API connection
     */
    async healthCheck(): Promise<{ healthy: boolean; message: string }> {
        try {
            if (!this.isConfigured()) {
                return {
                    healthy: false,
                    message: 'API key not configured',
                };
            }

            await this.getActiveMarkets({ limit: 1 });

            return {
                healthy: true,
                message: 'Connected to DFlow API',
            };
        } catch (error: any) {
            return {
                healthy: false,
                message: `API error: ${error.message}`,
            };
        }
    }
}

// Singleton instance
let instance: DFlowPredictionService | null = null;

export function getDFlowPredictionService(): DFlowPredictionService | null {
    if (!process.env.DFLOW_API_KEY) {
        console.warn('[DFlowPredictionService] DFLOW_API_KEY not set, service disabled');
        return null;
    }

    if (!instance) {
        instance = new DFlowPredictionService();
    }

    return instance;
}
