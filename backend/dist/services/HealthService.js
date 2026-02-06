"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HealthService = void 0;
class HealthService {
    static instance;
    serviceStatuses = new Map();
    errors = [];
    MAX_ERRORS = 50; // Keep last 50 errors
    HEARTBEAT_TIMEOUT = 5 * 60 * 1000; // 5 minutes
    constructor() {
        console.log('[HealthService] Initialized');
    }
    static getInstance() {
        if (!HealthService.instance) {
            HealthService.instance = new HealthService();
        }
        return HealthService.instance;
    }
    /**
     * Report a heartbeat from a service
     */
    reportHeartbeat(serviceName, status = 'OK', message, metrics) {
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
    reportError(serviceName, error) {
        const message = error instanceof Error ? error.message : String(error);
        const stack = error instanceof Error ? error.stack : undefined;
        console.error(`[HealthService] Error reported by ${serviceName}:`, message);
        const record = {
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
    getHealthReport() {
        const now = Date.now();
        const services = {};
        let systemStatus = 'OK';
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
            if (currentStatus === 'ERROR')
                systemStatus = 'ERROR';
            if (currentStatus === 'WARNING' && systemStatus !== 'ERROR')
                systemStatus = 'WARNING';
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
    resolveError(errorId) {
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
    clearErrors() {
        this.errors = [];
    }
}
exports.HealthService = HealthService;
