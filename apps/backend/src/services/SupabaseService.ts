import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase Service for persistent data storage
 * Replaces file-based storage with cloud database
 */
export class SupabaseService {
    private supabase: SupabaseClient;

    constructor() {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
        // Use secret key for backend operations, fallback to publishable key
        const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '';

        if (!supabaseUrl || !supabaseKey) {
            throw new Error('Supabase credentials not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY');
        }

        this.supabase = createClient(supabaseUrl, supabaseKey);
    }

    /**
     * Cache token price data
     */
    async cacheTokenPriceData(
        tokenAddress: string,
        timeframe: string,
        data: any[]
    ): Promise<void> {
        try {
            // Upsert each candle
            const records = data.map(candle => ({
                token_address: tokenAddress,
                timeframe,
                timestamp: candle.time,
                open: candle.open,
                high: candle.high,
                low: candle.low,
                close: candle.close,
                volume: candle.volume,
                updated_at: new Date().toISOString()
            }));

            const { error } = await this.supabase
                .from('token_price_cache')
                .upsert(records, {
                    onConflict: 'token_address,timeframe,timestamp',
                    ignoreDuplicates: false
                });

            if (error) {
                console.error('Error caching price data:', error);
            }
        } catch (error) {
            console.error('Failed to cache token price data:', error);
        }
    }

    /**
     * Get cached token price data
     * Returns latest cached data and the last timestamp
     */
    async getCachedTokenPriceData(
        tokenAddress: string,
        timeframe: string,
        fromTimestamp?: number
    ): Promise<{
        data: any[];
        lastTimestamp: number | null;
    }> {
        try {
            let query = this.supabase
                .from('token_price_cache')
                .select('*')
                .eq('token_address', tokenAddress)
                .eq('timeframe', timeframe)
                .order('timestamp', { ascending: true });

            if (fromTimestamp) {
                query = query.gte('timestamp', fromTimestamp);
            }

            const { data, error } = await query;

            if (error) {
                console.error('Error fetching cached data:', error);
                return { data: [], lastTimestamp: null };
            }

            const lastTimestamp = data && data.length > 0
                ? data[data.length - 1].timestamp
                : null;

            return {
                data: data || [],
                lastTimestamp
            };
        } catch (error) {
            console.error('Failed to get cached token price data:', error);
            return { data: [], lastTimestamp: null };
        }
    }

    /**
     * Cache wallet trading data
     */
    async cacheWalletData(
        walletAddress: string,
        tokenAddress: string,
        trades: any[]
    ): Promise<void> {
        try {
            const records = trades.map(trade => ({
                wallet_address: walletAddress,
                token_address: tokenAddress,
                signature: trade.signature,
                type: trade.type,
                amount: trade.amount,
                price: trade.price,
                timestamp: trade.timestamp,
                pnl: trade.pnl || 0,
                updated_at: new Date().toISOString()
            }));

            const { error } = await this.supabase
                .from('wallet_trades_cache')
                .upsert(records, {
                    onConflict: 'wallet_address,token_address,signature',
                    ignoreDuplicates: true
                });

            if (error) {
                console.error('Error caching wallet data:', error);
            }
        } catch (error) {
            console.error('Failed to cache wallet data:', error);
        }
    }

    /**
     * Get cached wallet trading data
     */
    async getCachedWalletData(
        walletAddress: string,
        tokenAddress: string,
        fromTimestamp?: number
    ): Promise<any[]> {
        try {
            let query = this.supabase
                .from('wallet_trades_cache')
                .select('*')
                .eq('wallet_address', walletAddress)
                .eq('token_address', tokenAddress)
                .order('timestamp', { ascending: false });

            if (fromTimestamp) {
                query = query.gte('timestamp', fromTimestamp);
            }

            const { data, error } = await query;

            if (error) {
                console.error('Error fetching cached wallet data:', error);
                return [];
            }

            return data || [];
        } catch (error) {
            console.error('Failed to get cached wallet data:', error);
            return [];
        }
    }

    /**
     * Save copy trading targets (legacy wallet-based)
     */
    async saveCopyTradingTargets(targets: any[]): Promise<void> {
        try {
            const { error } = await this.supabase
                .from('copy_trading_targets')
                .upsert(targets, {
                    onConflict: 'wallet_address',
                    ignoreDuplicates: false
                });

            if (error) {
                console.error('Error saving copy trading targets:', error);
            }
        } catch (error) {
            console.error('Failed to save copy trading targets:', error);
        }
    }

    /**
     * Get copy trading targets (legacy wallet-based)
     */
    async getCopyTradingTargets(): Promise<any[]> {
        try {
            const { data, error } = await this.supabase
                .from('copy_trading_targets')
                .select('*')
                .eq('active', true)
                .order('score', { ascending: false });

            if (error) {
                console.error('Error fetching copy trading targets:', error);
                return [];
            }

            return data || [];
        } catch (error) {
            console.error('Failed to get copy trading targets:', error);
            return [];
        }
    }

    /**
     * Save username-based copy trading target
     */
    async saveUsernameTarget(target: {
        username: string;
        fid?: number;
        label?: string;
        pfpUrl?: string;
        maxAllocation?: number;
        active?: boolean;
        walletAddress?: string;
        network?: string;
    }): Promise<void> {
        try {
            const record: any = {
                username: target.username,
                label: target.label || target.username,
                active: target.active !== false,
                updated_at: new Date().toISOString()
            };

            if (target.fid) record.fid = target.fid;
            if (target.pfpUrl) record.pfp_url = target.pfpUrl;
            if (target.maxAllocation) record.max_allocation = target.maxAllocation;
            if (target.walletAddress) record.wallet_address = target.walletAddress;
            if (target.network) record.network = target.network;

            const { error } = await this.supabase
                .from('copy_trading_targets')
                .upsert(record, {
                    onConflict: 'username',
                    ignoreDuplicates: false
                });

            if (error) {
                console.error('Error saving username target:', error);
                throw error;
            }
        } catch (error) {
            console.error('Failed to save username target:', error);
            throw error;
        }
    }

    /**
     * Get all username-based targets
     */
    async getUsernameTargets(): Promise<any[]> {
        try {
            const { data, error } = await this.supabase
                .from('copy_trading_targets')
                .select('*')
                .not('username', 'is', null)
                .order('created_at', { ascending: false });

            if (error) {
                console.error('Error fetching username targets:', error);
                return [];
            }

            return data || [];
        } catch (error) {
            console.error('Failed to get username targets:', error);
            return [];
        }
    }

    /**
     * Get active username-based targets
     */
    async getActiveUsernameTargets(): Promise<any[]> {
        try {
            const { data, error } = await this.supabase
                .from('copy_trading_targets')
                .select('*')
                .not('username', 'is', null)
                .eq('active', true)
                .order('created_at', { ascending: false });

            if (error) {
                console.error('Error fetching active username targets:', error);
                return [];
            }

            return data || [];
        } catch (error) {
            console.error('Failed to get active username targets:', error);
            return [];
        }
    }

    /**
     * Delete username target
     */
    async deleteUsernameTarget(username: string): Promise<void> {
        try {
            const { error } = await this.supabase
                .from('copy_trading_targets')
                .delete()
                .eq('username', username);

            if (error) {
                console.error('Error deleting username target:', error);
                throw error;
            }
        } catch (error) {
            console.error('Failed to delete username target:', error);
            throw error;
        }
    }

    /**
     * Update username target active status
     */
    async updateUsernameTargetActive(username: string, active: boolean): Promise<void> {
        try {
            const { error } = await this.supabase
                .from('copy_trading_targets')
                .update({ active, updated_at: new Date().toISOString() })
                .eq('username', username);

            if (error) {
                console.error('Error updating username target active status:', error);
                throw error;
            }
        } catch (error) {
            console.error('Failed to update username target active status:', error);
            throw error;
        }
    }

    /**
     * Save backtest results
     */
    async saveBacktestResult(
        tokenAddress: string,
        walletAddress: string | null,
        strategy: string,
        results: any
    ): Promise<void> {
        try {
            const { error } = await this.supabase
                .from('backtest_results')
                .insert({
                    token_address: tokenAddress,
                    wallet_address: walletAddress,
                    strategy,
                    total_trades: results.totalTrades,
                    win_rate: results.winRate,
                    profit: results.profit,
                    max_drawdown: results.maxDrawdown,
                    sharpe_ratio: results.sharpeRatio,
                    created_at: new Date().toISOString()
                });

            if (error) {
                console.error('Error saving backtest result:', error);
            }
        } catch (error) {
            console.error('Failed to save backtest result:', error);
        }
    }

    /**
     * Get backtest history for a token
     */
    async getBacktestHistory(
        tokenAddress: string,
        limit: number = 10
    ): Promise<any[]> {
        try {
            const { data, error } = await this.supabase
                .from('backtest_results')
                .select('*')
                .eq('token_address', tokenAddress)
                .order('created_at', { ascending: false })
                .limit(limit);

            if (error) {
                console.error('Error fetching backtest history:', error);
                return [];
            }

            return data || [];
        } catch (error) {
            console.error('Failed to get backtest history:', error);
            return [];
        }
    }

    /**
     * Health check
     */
    async isHealthy(): Promise<boolean> {
        try {
            const { error } = await this.supabase.from('token_price_cache').select('count').limit(1);
            return !error;
        } catch (error) {
            return false;
        }
    }
}
