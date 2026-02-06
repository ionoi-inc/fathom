import { ElizaRuntimeManager } from './ElizaRuntimeManager';
import { v4 as uuidv4, v5 as uuidv5 } from 'uuid';

type Persona = 'FATHOM' | 'ABYSS';

/**
 * ElizaChatService - Unified chat interface for ElizaOS
 *
 * Provides a simple interface for all platforms (Discord, Telegram, Farcaster, API)
 * to interact with ElizaOS agents while handling room/account management automatically.
 */
export class ElizaChatService {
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
    async chat(
        persona: Persona,
        message: string,
        userId: string,
        roomId: string,
        userName?: string,
        source: string = 'api'
    ): Promise<string> {
        try {
            // Wait for ElizaRuntime to initialize (with timeout)
            const maxWaitTime = 30000; // 30 seconds
            const checkInterval = 500; // Check every 500ms
            const startTime = Date.now();

            while (Date.now() - startTime < maxWaitTime) {
                const status = ElizaRuntimeManager.getStatus();
                if (status.initialized && status.fathom.agentId && status.abyss.agentId) {
                    break; // Ready!
                }
                // Wait a bit before checking again
                await new Promise(resolve => setTimeout(resolve, checkInterval));
            }

            // Final check
            const status = ElizaRuntimeManager.getStatus();
            if (!status.initialized || !status.fathom.agentId || !status.abyss.agentId) {
                const errorMsg = `ElizaRuntime not initialized after waiting. Status: ${JSON.stringify(status)}. Please check server logs.`;
                console.warn('[ElizaChatService]', errorMsg);
                throw new Error(errorMsg);
            }

            // Normalize user ID to UUID format (use deterministic UUID or generate)
            const normalizedUserId = this.normalizeUserId(userId, source);
            const normalizedRoomId = this.normalizeRoomId(roomId, source);

            // Ensure account and room exist
            await ElizaRuntimeManager.getOrCreateAccount(
                normalizedUserId,
                userName || null,
                userName || null,
                source
            );
            await ElizaRuntimeManager.getOrCreateRoom(normalizedRoomId, source);

            // Process message with selected persona (using dual perspective)
            // Call processDualPerspective directly (v1.7.2 API)
            const dualResponse = await ElizaRuntimeManager.processDualPerspective(
                message,
                normalizedUserId,
                normalizedRoomId,
                userName
            );

            // Extract response for the requested persona
            // Handle raw response (now string | null)
            const rawResponse = persona === 'FATHOM' ? dualResponse.fathom : dualResponse.abyss;

            if (!rawResponse) {
                // If response is null/undefined, it might be just initialized with no message processing yet
                return `[${persona}] (Fallback) Agent logic returned no response. This usually means the 'Bootstrap' plugin (Generic Chat) is missing/unloaded.`;
            }

            // Return the string response
            return rawResponse;
        } catch (error: any) {
            console.error(`[ElizaChatService] Error in chat (${persona}):`, error.message);
            console.error(`[ElizaChatService] Error stack:`, error.stack);

            // Report error to health service
            const { HealthService } = await import('./HealthService');
            HealthService.getInstance().reportError('ElizaChatService', `Chat failed (${persona}): ${error.message}`);

            // Return more informative error message
            if (error.message.includes('not initialized')) {
                return '⚠️ System is still initializing. Please wait a moment and try again.';
            }

            // Return fallback response instead of throwing
            if (persona === 'FATHOM') {
                return 'System processing. Please try again.';
            } else {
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
    async chatDual(
        message: string,
        userId: string,
        roomId: string,
        userName?: string,
        source: string = 'api'
    ): Promise<{ fathom: any; abyss: any }> {
        try {
            const normalizedUserId = this.normalizeUserId(userId, source);
            const normalizedRoomId = this.normalizeRoomId(roomId, source);

            // Ensure account and room exist
            await ElizaRuntimeManager.getOrCreateAccount(
                normalizedUserId,
                userName || null,
                userName || null,
                source
            );
            await ElizaRuntimeManager.getOrCreateRoom(normalizedRoomId, source);

            // Process with both agents
            return await ElizaRuntimeManager.processDualPerspective(
                message,
                normalizedUserId,
                normalizedRoomId,
                userName
            );
        } catch (error: any) {
            console.error('[ElizaChatService] Error in dual chat:', error.message);
            console.error('[ElizaChatService] Error stack:', error.stack);

            // Report error to health service
            const { HealthService } = await import('./HealthService');
            HealthService.getInstance().reportError('ElizaChatService', `Dual chat failed: ${error.message}`);

            return {
                fathom: 'Fathom: System processing...',
                abyss: 'Abyss: Analyzing...'
            };
        }
    }

    // Namespace for Fathom deterministic UUIDs (randomly generated constant)
    private readonly UUID_NAMESPACE = '6ba7b810-9dad-11d1-80b4-00c04fd430c8'; // Standard OID namespace

    /**
     * Normalize platform-specific user ID to UUID format
     * Uses uuidv5 (deterministic namespace-based) for consistency
     */
    private normalizeUserId(userId: string, source: string): string {
        // If already a UUID format, return as-is
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (uuidRegex.test(userId)) {
            return userId;
        }

        // Generate deterministic UUID v5 from source + userId
        const seed = `${source}-${userId}`;
        return uuidv5(seed, this.UUID_NAMESPACE);
    }

    /**
     * Normalize platform-specific room ID to UUID format
     * Uses uuidv5 (deterministic namespace-based) for consistency
     */
    private normalizeRoomId(roomId: string, source: string): string {
        // If already a UUID format, return as-is
        const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        if (uuidRegex.test(roomId)) {
            return roomId;
        }

        // Generate deterministic UUID v5 from source + roomId
        const seed = `${source}-room-${roomId}`;
        return uuidv5(seed, this.UUID_NAMESPACE);
    }
}

// Export singleton instance
export const elizaChatService = new ElizaChatService();
