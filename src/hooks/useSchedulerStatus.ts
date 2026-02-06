import { useState, useEffect } from 'react';

interface SchedulerStatus {
    isRunning: boolean;
    initialized: boolean;
    intervalHours: number;
    timeUntilNextRun: number | null; // seconds
    nextRunTimeISO: string | null;
    lastExecutionTimeISO: string | null;
    mcap?: {
        currentMcap: number;
        burnEnabled: boolean;
        stakingEnabled: boolean;
    };
    thresholds?: {
        burnEnabled: boolean;
        stakingEnabled: boolean;
    };
}

export function useSchedulerStatus() {
    const [status, setStatus] = useState<SchedulerStatus | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [timeRemaining, setTimeRemaining] = useState<number | null>(null);

    useEffect(() => {
        const fetchStatus = async () => {
            try {
                const response = await fetch('/api/fees/claim/status', { cache: 'no-store' });
                if (response.ok) {
                    const data = await response.json();
                    setStatus(data);
                    setTimeRemaining(data.timeUntilNextRun);
                }
            } catch (error) {
                console.error('Failed to fetch scheduler status:', error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchStatus();
        // Refresh every 30 seconds to update countdown
        const interval = setInterval(fetchStatus, 30000);
        return () => clearInterval(interval);
    }, []);

    // Update countdown every second
    useEffect(() => {
        if (timeRemaining === null || timeRemaining <= 0) return;

        const timer = setInterval(() => {
            setTimeRemaining(prev => {
                if (prev === null || prev <= 0) return 0;
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [timeRemaining]);

    // Format time remaining as HH:MM:SS
    const formatTimeRemaining = (seconds: number | null): string => {
        if (seconds === null || seconds <= 0) return 'Checking...';

        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;

        return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    };

    return {
        status,
        isLoading,
        timeRemaining,
        formattedTimeRemaining: formatTimeRemaining(timeRemaining),
        nextRunTime: status?.nextRunTimeISO ? new Date(status.nextRunTimeISO) : null,
        lastExecutionTime: status?.lastExecutionTimeISO ? new Date(status.lastExecutionTimeISO) : null
    };
}
