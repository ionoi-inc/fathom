import { useState, useEffect, useCallback } from 'react';
import { API_BASE_URL } from '@/lib/constants';

export interface CuratorProfile {
    wallet: string;
    username?: string;
    signalsGenerated: number;
    signalsProfitable: number;
    totalAlphaGenerated: number;
    followers: number;
    reputationScore: number;
    fathomBalance: number;
    accessTier: 'BASIC' | 'PREMIUM' | 'ELITE';
    lastUpdated: string;
}

export interface CuratorSignal {
    id: string;
    type: string;
    token: string;
    action: 'BUY' | 'SELL';
    price: number;
    timestamp: number;
    confidence: number;
    status: 'OPEN' | 'CLOSED';
    outcome?: {
        pnl: number;
        roi: number;
    };
}

export function useCurators() {
    const [curators, setCurators] = useState<CuratorProfile[]>([]);
    const [leaderboard, setLeaderboard] = useState<CuratorProfile[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchCurators = useCallback(async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/curators`);
            if (res.ok) {
                const data = await res.json();
                setCurators(data.curators || []);
            }
        } catch (error) {
            console.error('Failed to fetch curators:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchLeaderboard = useCallback(async (limit = 20) => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/curators/leaderboard?limit=${limit}`);
            if (res.ok) {
                const data = await res.json();
                setLeaderboard(data.leaderboard || []);
            }
        } catch (error) {
            console.error('Failed to fetch leaderboard:', error);
        }
    }, []);

    const fetchCuratorProfile = useCallback(async (wallet: string) => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/curators/${wallet}`);
            if (res.ok) {
                const data = await res.json();
                return data.curator as CuratorProfile;
            }
        } catch (error) {
            console.error('Failed to fetch curator profile:', error);
        }
        return null;
    }, []);

    const fetchCuratorSignals = useCallback(async (wallet: string, limit = 50) => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/curators/${wallet}/signals?limit=${limit}`);
            if (res.ok) {
                const data = await res.json();
                return data.signals as CuratorSignal[];
            }
        } catch (error) {
            console.error('Failed to fetch curator signals:', error);
        }
        return [];
    }, []);

    useEffect(() => {
        fetchCurators();
        fetchLeaderboard();
    }, [fetchCurators, fetchLeaderboard]);

    return {
        curators,
        leaderboard,
        loading,
        fetchCuratorProfile,
        fetchCuratorSignals,
        refetch: fetchCurators
    };
}
