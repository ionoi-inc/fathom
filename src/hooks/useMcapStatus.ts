import { useState, useEffect } from 'react';

export interface McapStatus {
    currentMcap: number;
    currentTier: {
        label: string;
        threshold: number;
        share: number;
        color: string;
    };
    tiersConfig: Array<{
        label: string;
        threshold: number;
        share: number;
        color: string;
    }>;
}

export function useMcapStatus() {
    const [mcapStatus, setMcapStatus] = useState<McapStatus | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<Error | null>(null);

    useEffect(() => {
        const fetchMcapStatus = async () => {
            try {
                setIsLoading(true);
                const response = await fetch('/api/mcap/status');
                if (!response.ok) {
                    throw new Error(`Failed to fetch MCAP status: ${response.statusText}`);
                }
                const data = await response.json();
                setMcapStatus(data);
                setError(null);
            } catch (err: any) {
                console.error('[useMcapStatus] Error:', err);
                setError(err);
            } finally {
                setIsLoading(false);
            }
        };

        fetchMcapStatus();
        // Refresh every 15 seconds
        const interval = setInterval(fetchMcapStatus, 15000);

        return () => clearInterval(interval);
    }, []);

    return { mcapStatus, isLoading, error };
}
