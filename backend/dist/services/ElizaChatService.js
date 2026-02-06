"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.elizaChatService = exports.ElizaChatService = void 0;
const ElizaRuntimeManager_1 = require("./ElizaRuntimeManager");
const uuid_1 = require("uuid");
/**
 * ElizaChatService - Unified chat interface for ElizaOS
 *
 * Provides a simple interface for all platforms (Discord, Telegram, Farcaster, API)
 * to interact with ElizaOS agents while handling room/account management automatically.
 */
class ElizaChatService {
    /**
     * Chat with a specific persona
     *
     * @param persona - FATHOM or ABYSS
     * @param message - User message
     * @param userId - Platform-specific user ID (will be converted to UUID)
     * @param roomId - Platform-specific room ID (e.g., discord-123456, telegram-789012)
     * @param userName - Optional username for account creation
     * @param source - Platform source ('discord', 'telegram', 'farcaster', 'api')
     * @returns Agent response text
     */
    async chat(persona, message, userId, roomId, userName, source = 'api') {
        try {
            // Wait for ElizaRuntime to initialize (with timeout)
            const maxWaitTime = 30000; // 30 seconds
            const checkInterval = 500; // Check every 500ms
            const startTime = Date.now();
            while (Date.now() - startTime < maxWaitTime) {
                const status = ElizaRuntimeManager_1.ElizaRuntimeManager.getStatus();
                if (status.initialized && status.fathom.agentId && status.abyss.agentId) {
                    break; // Ready!
                }
                // Wait a bit before checking again
                await new Promise(resolve => setTimeout(resolve, checkInterval));
            }
            // Final check
            const status = ElizaRuntimeManager_1.ElizaRuntimeManager.getStatus();
            if (!status.initialized || !status.fathom.agentId || !status.abyss.agentId) {
                const errorMsg = `ElizaRuntime not initialized after waiting. Status: ${JSON.stringify(status)}. Please check server logs.`;
                console.warn('[ElizaChatService]', errorMsg);
                throw new Error(errorMsg);
            }
            // Normalize user ID to UUID format (use deterministic UUID or generate)
            const normalizedUserId = this.normalizeUserId(userId, source);
            const normalizedRoomId = this.normalizeRoomId(roomId, source);
            // Ensure account and room exist
            await ElizaRuntimeManager_1.ElizaRuntimeManager.getOrCreateAccount(normalizedUserId, userName || null, userName || null, source);
            await ElizaRuntimeManager_1.ElizaRuntimeManager.getOrCreateRoom(normalizedRoomId, source);
            // Process message with selected persona
            const response = await ElizaRuntimeManager_1.ElizaRuntimeManager.processWithPersona(persona, message, normalizedUserId, normalizedRoomId, userName);
            return response;
        }
        catch (error) {
            console.error(`[ElizaChatService] Error in chat (${persona}):`, error.message);
            console.error(`[ElizaChatService] Error stack:`, error.stack);
            // Report error to health service
            const { HealthService } = await Promise.resolve().then(() => __importStar(require('./HealthService')));
            HealthService.getInstance().reportError('ElizaChatService', `Chat failed (${persona}): ${error.message}`);
            // Return more informative error message
            if (error.message.includes('not initialized')) {
                return '⚠️ System is still initializing. Please wait a moment and try again.';
            }
            // Return fallback response instead of throwing
            if (persona === 'FATHOM') {
                return 'System processing. Please try again.';
            }
            else {
                return 'Analyzing... Stand by.';
            }
        }
    }
    /**
     * Chat with both personas and return dual perspective
     *
     * @param message - User message
     * @param userId - Platform-specific user ID
     * @param roomId - Platform-specific room ID
     * @param userName - Optional username
     * @param source - Platform source
     * @returns Object with fathom and abyss responses
     */
    async chatDual(message, userId, roomId, userName, source = 'api') {
        try {
            const normalizedUserId = this.normalizeUserId(userId, source);
            const normalizedRoomId = this.normalizeRoomId(roomId, source);
            // Ensure account and room exist
            await ElizaRuntimeManager_1.ElizaRuntimeManager.getOrCreateAccount(normalizedUserId, userName || null, userName || null, source);
            await ElizaRuntimeManager_1.ElizaRuntimeManager.getOrCreateRoom(normalizedRoomId, source);
            // Process with both agents
            return await ElizaRuntimeManager_1.ElizaRuntimeManager.processDualPerspective(message, normalizedUserId, normalizedRoomId, userName);
        }
        catch (error) {
            console.error('[ElizaChatService] Error in dual chat:', error.message);
            console.error('[ElizaChatService] Error stack:', error.stack);
            // Report error to health service
            const { HealthService } = await Promise.resolve().then(() => __importStar(require('./HealthService')));
            HealthService.getInstance().reportError('ElizaChatService', `Dual chat failed: ${error.message}`);
            return {
                fathom: 'Fathom: System processing...',
                abyss: 'Abyss: Analyzing...'
            };
        }
    }
    // Namespace for Fathom deterministic UUIDs (randomly generated constant)
    UUID_NAMESPACE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8'; // Standard OID namespace
    /**
     * Normalize platform-specific user ID to UUID format
     * Uses uuidv5 (deterministic namespace-based) for consistency
     */
    normalizeUserId(userId, source) {
        // If already a UUID format, return as-is
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (uuidRegex.test(userId)) {
            return userId;
        }
        // Generate deterministic UUID v5 from source + userId
        const seed = `${source}-${userId}`;
        return (0, uuid_1.v5)(seed, this.UUID_NAMESPACE);
    }
    /**
     * Normalize platform-specific room ID to UUID format
     * Uses uuidv5 (deterministic namespace-based) for consistency
     */
    normalizeRoomId(roomId, source) {
        // If already a UUID format, return as-is
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (uuidRegex.test(roomId)) {
            return roomId;
        }
        // Generate deterministic UUID v5 from source + roomId
        const seed = `${source}-room-${roomId}`;
        return (0, uuid_1.v5)(seed, this.UUID_NAMESPACE);
    }
}
exports.ElizaChatService = ElizaChatService;
// Export singleton instance
exports.elizaChatService = new ElizaChatService();
