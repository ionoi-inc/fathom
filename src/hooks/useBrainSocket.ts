
import { useEffect, useState, useRef } from 'react';

export interface BrainEvent {
    type: 'THOUGHT' | 'ACTION' | 'SYSTEM' | 'ERROR' | 'ANALYSIS' | 'DECISION' | 'EXECUTION' | 'USER' | 'FATHOM_SIGNAL';
    message?: string;
    action?: string;
    details?: string;
    timestamp: number;
    signal?: any;
    metadata?: any;
}

export function useBrainSocket() {
    const [isConnected, setIsConnected] = useState(false);
    const [realtimeEvents, setRealtimeEvents] = useState<BrainEvent[]>([]);
    const socketRef = useRef<WebSocket | null>(null);

    useEffect(() => {
        const wsUrl = process.env.NEXT_PUBLIC_WS_ENDPOINT || 'ws://localhost:5101';
        let ws: WebSocket | null = null;
        let retryTimeout: NodeJS.Timeout;
        let isActive = true;

        const connect = () => {
            if (!isActive) return;

            console.log("Connecting to Brain:", wsUrl);
            ws = new WebSocket(wsUrl);
            socketRef.current = ws;

            ws.onopen = () => {
                if (isActive) setIsConnected(true);
            };

            ws.onclose = () => {
                if (isActive) {
                    setIsConnected(false);
                    // Retry after 3 seconds to prevent loops
                    retryTimeout = setTimeout(connect, 3000);
                }
            };

            ws.onmessage = (event) => {
                if (!isActive) return;
                try {
                    const data = JSON.parse(event.data);
                    const newEvent: BrainEvent = {
                        type: data.type || 'SYSTEM',
                        message: data.message,
                        action: data.action,
                        details: data.details,
                        timestamp: data.timestamp || Date.now(),
                        signal: data.signal,
                        metadata: data.metadata
                    };
                    setRealtimeEvents(prev => [newEvent, ...prev].slice(0, 50));
                } catch (e) {
                    // Ignore non-json
                }
            };
        };

        connect();

        return () => {
            isActive = false;
            if (ws) ws.close();
            clearTimeout(retryTimeout);
        };
    }, []);

    return { isConnected, realtimeEvents };
}
