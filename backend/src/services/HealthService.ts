interface ServiceStatus {
    status: 'OK' | 'ERROR' | 'WARNING';
    lastHeartbeat: number;
    message?: string;
    metrics?: Record<string, any>;
}

interface ErrorRecord {
    id: string;
    timestamp: number;
    service: string;
    message: string;
    stack?: string;
    resolved: boolean;
}

export class HealthService {
    private static instance: HealthService;
    private serviceStatuses: Map<string, ServiceStatus> = new Map();
    private errors: ErrorRecord[] = [];
    private readonly MAX_ERRORS = 50; // Keep last 50 errors
    private readonly HEARTBEAT_TIMEOUT = 5 * 60 * 1000; // 5 minutes

    private constructor() {
        console.log('[HealthService] Initialized');
    }

    public static getInstance(): HealthService {
        if (!HealthService.instance) {
            HealthService.instance = new HealthService();
        }
        return HealthService.instance;
    }

    /**
     * Report a heartbeat from a service
     */
    public reportHeartbeat(serviceName: string, status: 'OK' | 'ERROR' | 'WARNING' = 'OK', message?: string, metrics?: Record<string, any>): void {
        this.serviceStatuses.set(serviceName, {
            status,
            lastHeartbeat: Date.now(),
            message,
            metrics
        });
    }

    /**
     * Report an error from a service or global handler
     */
    public reportError(serviceName: string, error: Error | string): void {
        const message = error instanceof Error ? error.message : String(error);
        const stack = error instanceof Error ? error.stack : undefined;

        console.error(`[HealthService] Error reported by ${serviceName}:`, message);

        const record: ErrorRecord = {
            id: Math.random().toString(36).substring(7),
            timestamp: Date.now(),
            service: serviceName,
            message,
            stack,
            resolved: false
        };

        // Add to front, trim end
        this.errors.unshift(record);
        if (this.errors.length > this.MAX_ERRORS) {
            this.errors.pop();
        }

        // Update service status to ERROR
        this.reportHeartbeat(serviceName, 'ERROR', message);
    }

    /**
     * Get full health report
     */
    public getHealthReport() {
        const now = Date.now();
        const services: Record<string, any> = {};
        let systemStatus: 'OK' | 'WARNING' | 'ERROR' = 'OK';

        // Check all registered services
        for (const [name, status] of this.serviceStatuses.entries()) {
            let currentStatus = status.status;

            // Check for stale heartbeats
            if (now - status.lastHeartbeat > this.HEARTBEAT_TIMEOUT) {
                currentStatus = 'WARNING';
                if (status.status === 'OK') {
                    // Only override if it was OK, don't override ERROR with WARNING
                }
            }

            services[name] = {
                status: currentStatus,
                lastHeartbeat: status.lastHeartbeat,
                ageSeconds: Math.floor((now - status.lastHeartbeat) / 1000),
                message: status.message,
                metrics: status.metrics
            };

            // Aggregate system status
            if (currentStatus === 'ERROR') systemStatus = 'ERROR';
            if (currentStatus === 'WARNING' && systemStatus !== 'ERROR') systemStatus = 'WARNING';
        }

        // Check recent unresolved errors (last 24 hours for better visibility)
        const recentErrors = this.errors.filter(e => !e.resolved && (now - e.timestamp) < 24 * 60 * 60 * 1000);
        if (recentErrors.length > 0) {
            systemStatus = 'ERROR';
        }

        return {
            systemStatus,
            timestamp: now,
            activeAlerts: recentErrors.length,
            services,
            recentErrors: this.errors.filter(e => !e.resolved).slice(0, 20) // Return last 20 unresolved errors for display
        };
    }

    /**
     * Clear/Resolve an error
     */
    public resolveError(errorId: string): boolean {
        const error = this.errors.find(e => e.id === errorId);
        if (error) {
            error.resolved = true;
            return true;
        }
        return false;
    }

    /**
     * Clear all errors
     */
    public clearErrors(): void {
        this.errors = [];
    }
}
