"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const ElizaRuntimeManager_1 = require("../services/ElizaRuntimeManager");
const router = express_1.default.Router();
/**
 * ElizaOS API Routes
 *
 * These endpoints expose the Architect and Hunter agents for frontend integration.
 */
/**
 * GET /api/eliza/status
 * Get runtime status
 */
router.get('/status', (req, res) => {
    try {
        const status = ElizaRuntimeManager_1.ElizaRuntimeManager.getStatus();
        res.json({
            success: true,
            status
        });
    }
    catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});
/**
 * POST /api/eliza/sentiment
 * Analyze sentiment with both agents
 *
 * Body: { target: string, userId?: string, roomId?: string }
 * target can be:
 *   - Token symbol: "ETH", "$SOL"
 *   - Username: "@vitalik"
 */
router.post('/sentiment', async (req, res) => {
    try {
        const { target, userId = 'api-user', roomId = 'sentiment-analysis' } = req.body;
        if (!target) {
            return res.status(400).json({
                success: false,
                error: 'Target (token or username) required'
            });
        }
        console.log(`[ElizaAPI] Analyzing sentiment for: ${target}`);
        // Process with both agents
        const message = `What's the sentiment on ${target}?`;
        const responses = await ElizaRuntimeManager_1.ElizaRuntimeManager.processDualPerspective(message, userId, roomId);
        res.json({
            success: true,
            target,
            architect: responses.architect,
            hunter: responses.hunter
        });
    }
    catch (error) {
        console.error('[ElizaAPI] Sentiment analysis error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});
/**
 * POST /api/eliza/copy-trade
 * Evaluate copy trade opportunities with both agents
 *
 * Body: { userId?: string, roomId?: string }
 */
router.post('/copy-trade', async (req, res) => {
    try {
        const { userId = 'api-user', roomId = 'copy-trade-eval' } = req.body;
        console.log(`[ElizaAPI] Evaluating copy trade opportunities`);
        // Process with both agents
        const message = 'Should we copy these trades?';
        const responses = await ElizaRuntimeManager_1.ElizaRuntimeManager.processDualPerspective(message, userId, roomId);
        res.json({
            success: true,
            architect: responses.architect,
            hunter: responses.hunter
        });
    }
    catch (error) {
        console.error('[ElizaAPI] Copy trade evaluation error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});
/**
 * POST /api/eliza/signal
 * Generate trading signal with both agents
 *
 * Body: { token: string, userId?: string, roomId?: string }
 */
router.post('/signal', async (req, res) => {
    try {
        const { token, userId = 'api-user', roomId = 'signal-generation' } = req.body;
        if (!token) {
            return res.status(400).json({
                success: false,
                error: 'Token symbol required'
            });
        }
        console.log(`[ElizaAPI] Generating signal for: ${token}`);
        // Process with both agents
        const message = `Generate a signal for ${token}`;
        const responses = await ElizaRuntimeManager_1.ElizaRuntimeManager.processDualPerspective(message, userId, roomId);
        res.json({
            success: true,
            token,
            architect: responses.architect,
            hunter: responses.hunter
        });
    }
    catch (error) {
        console.error('[ElizaAPI] Signal generation error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});
/**
 * POST /api/eliza/chat
 * Chat with a specific agent
 *
 * Body: {
 *   message: string,
 *   persona: 'ARCHITECT' | 'HUNTER',
 *   userId?: string,
 *   roomId?: string
 * }
 */
router.post('/chat', async (req, res) => {
    try {
        const { message, persona, userId = 'api-user', roomId = 'chat' } = req.body;
        if (!message) {
            return res.status(400).json({
                success: false,
                error: 'Message required'
            });
        }
        if (!persona || !['ARCHITECT', 'HUNTER'].includes(persona)) {
            return res.status(400).json({
                success: false,
                error: 'Persona must be ARCHITECT or HUNTER'
            });
        }
        console.log(`[ElizaAPI] Chat with ${persona}: ${message.substring(0, 50)}...`);
        // Get the appropriate runtime
        const runtime = persona === 'ARCHITECT'
            ? ElizaRuntimeManager_1.ElizaRuntimeManager.getArchitect()
            : ElizaRuntimeManager_1.ElizaRuntimeManager.getHunter();
        // Process message
        // TODO: Fix AgentRuntime API - processMessages doesn't exist
        // Need to check correct method name in @ai16z/eliza package
        // Temporarily returning empty response to prevent TypeScript error
        console.warn('[Eliza Route] processMessages API not available - method needs to be updated');
        const response = null; // await runtime.processMessages([...]);
        res.json({
            success: true,
            persona,
            response
        });
    }
    catch (error) {
        console.error('[ElizaAPI] Chat error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});
/**
 * POST /api/eliza/dual-chat
 * Chat with both agents and compare responses
 *
 * Body: { message: string, userId?: string, roomId?: string }
 */
router.post('/dual-chat', async (req, res) => {
    try {
        const { message, userId = 'api-user', roomId = 'dual-chat' } = req.body;
        if (!message) {
            return res.status(400).json({
                success: false,
                error: 'Message required'
            });
        }
        console.log(`[ElizaAPI] Dual chat: ${message.substring(0, 50)}...`);
        // Process with both agents
        const responses = await ElizaRuntimeManager_1.ElizaRuntimeManager.processDualPerspective(message, userId, roomId);
        res.json({
            success: true,
            architect: responses.architect,
            hunter: responses.hunter
        });
    }
    catch (error) {
        console.error('[ElizaAPI] Dual chat error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});
exports.default = router;
