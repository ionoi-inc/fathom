"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.setClankerService = setClankerService;
const express_1 = require("express");
const router = (0, express_1.Router)();
// This will be injected from index.ts
let clankerService = null;
function setClankerService(service) {
    clankerService = service;
}
/**
 * GET /api/clanker/top-founders
 * Get ranked founder tokens with developer profiles
 * Query params: limit (optional, default 50)
 */
router.get('/top-founders', async (req, res) => {
    try {
        if (!clankerService) {
            return res.status(503).json({ error: "Clanker service not initialized" });
        }
        const limit = parseInt(req.query.limit) || 50;
        const tokens = await clankerService.getTopFounderTokens(limit);
        res.json({
            success: true,
            tokens,
            count: tokens.length,
            cached: clankerService.isCacheValid()
        });
    }
    catch (error) {
        console.error("[Clanker Route] Error fetching top founders:", error);
        res.status(500).json({
            error: "Failed to fetch founder tokens",
            message: error.message
        });
    }
});
/**
 * POST /api/clanker/scan
 * Manually trigger a scan for founder tokens
 * Body: { maxTokens?: number }
 */
router.post('/scan', async (req, res) => {
    try {
        if (!clankerService) {
            return res.status(503).json({ error: "Clanker service not initialized" });
        }
        const maxTokens = parseInt(req.body.maxTokens) || 200;
        const tokens = await clankerService.scanForFounderTokens(maxTokens);
        // Sort by score
        tokens.sort((a, b) => b.score - a.score);
        res.json({
            success: true,
            tokens,
            count: tokens.length
        });
    }
    catch (error) {
        console.error("[Clanker Route] Error scanning tokens:", error);
        res.status(500).json({
            error: "Failed to scan tokens",
            message: error.message
        });
    }
});
exports.default = router;
