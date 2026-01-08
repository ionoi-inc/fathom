import { API_BASE_URL } from '@/lib/constants';
import { useEffect, useState } from 'react';
import type {
    AgentType,
    DailyTradingSummary,
    PaperTrade,
    PaperTradingPortfolio,
} from '../../backend/src/types/paperTrading';

/**
 * Hook for accessing paper trading data
 */
export function usePaperTrading() {
    const [portfolio, setPortfolio] = useState<PaperTradingPortfolio | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [currentPrice, setCurrentPrice] = useState<number>(0);

    /**
     * Fetch portfolio data
     */
    const fetchPortfolio = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/paper-trading/portfolio`);

            if (!response.ok) {
                // Silently handle 404/500 - API might not be implemented yet
                if (response.status === 404 || response.status === 500) {
                    setPortfolio(null);
                    setError(null);
                    setLoading(false);
                    return;
                }
                throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();
            setPortfolio(data);
            setError(null);
        } catch (err: any) {
            // Only log errors, don't set error state for missing API
            if (err.message?.includes('404') || err.message?.includes('500')) {
                setPortfolio(null);
                setError(null);
            } else {
                console.error('[usePaperTrading] Failed to fetch portfolio:', err.message);
                setError(err.message);
            }
        } finally {
            setLoading(false);
        }
    };

    /**
     * Fetch current FATHOM price
     */
    const fetchPrice = async () => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/paper-trading/price`);

            if (response.ok) {
                const data = await response.json();
                setCurrentPrice(data.price || 0);
            } else {
                // Silently handle 404/500 - API might not be implemented yet
                setCurrentPrice(0);
            }
        } catch (err) {
            // Silently handle errors - API might not be implemented yet
            setCurrentPrice(0);
        }
    };

    /**
     * Manually execute a trade for an agent
     */
    const executeTrade = async (agent: AgentType) => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/paper-trading/execute/${agent}`, {
                method: 'POST',
            });

            const result = await response.json();

            // Refresh portfolio after trade
            await fetchPortfolio();

            return result;
        } catch (err: any) {
            console.error(`[usePaperTrading] Failed to execute trade for ${agent}:`, err.message);
            return { success: false, error: err.message };
        }
    };

    /**
     * Fetch trades for a specific date
     */
    const fetchTradesForDate = async (date: string): Promise<PaperTrade[]> => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/paper-trading/trades/${date}`);

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();
            return data.trades;
        } catch (err: any) {
            console.error('[usePaperTrading] Failed to fetch trades:', err.message);
            return [];
        }
    };

    /**
     * Fetch daily summary
     */
    const fetchDailySummary = async (date: string): Promise<DailyTradingSummary | null> => {
        try {
            const response = await fetch(`${API_BASE_URL}/api/paper-trading/summary/${date}`);

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            return await response.json();
        } catch (err: any) {
            console.error('[usePaperTrading] Failed to fetch summary:', err.message);
            return null;
        }
    };

    // Initial load
    useEffect(() => {
        fetchPortfolio();
        fetchPrice();

        // Poll every 30 seconds
        const interval = setInterval(() => {
            fetchPortfolio();
            fetchPrice();
        }, 30000);

        return () => clearInterval(interval);
    }, []);

    return {
        portfolio,
        currentPrice,
        loading,
        error,
        executeTrade,
        fetchTradesForDate,
        fetchDailySummary,
        refresh: fetchPortfolio,
    };
}
