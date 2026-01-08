"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const FarcasterService_1 = require("../services/FarcasterService");
const router = (0, express_1.Router)();
const farcasterService = new FarcasterService_1.FarcasterService();
/**
 * POST /api/farcaster/test-cast
 * Test endpoint to publish a cast to Farcaster
 */
router.post('/test-cast', async (req, res) => {
    try {
        const { text, signerUuid } = req.body;
        if (!text) {
            return res.status(400).json({
                success: false,
                error: 'Text content is required'
            });
        }
        // Validate text length (Farcaster has a 320 character limit)
        if (text.length > 320) {
            return res.status(400).json({
                success: false,
                error: 'Text exceeds 320 character limit'
            });
        }
        console.log(`[FarcasterRoute] Publishing test cast: "${text.substring(0, 50)}..."`);
        const hash = await farcasterService.publishCast(text, signerUuid);
        return res.json({
            success: true,
            hash,
            url: `https://warpcast.com/~/conversations/${hash}`
        });
    }
    catch (error) {
        console.error('[FarcasterRoute] Failed to publish test cast:', error.message);
        return res.status(500).json({
            success: false,
            error: error.message || 'Failed to publish cast'
        });
    }
});
/**
 * GET /api/farcaster/casts/:fid
 * Fetch casts for a specific Farcaster user
 */
router.get('/casts/:fid', async (req, res) => {
    try {
        const fid = parseInt(req.params.fid, 10);
        const limit = parseInt(req.query.limit || '100', 10);
        if (isNaN(fid)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid FID'
            });
        }
        const casts = await farcasterService.fetchUserCasts(fid, limit);
        return res.json({
            success: true,
            fid,
            count: casts.length,
            casts
        });
    }
    catch (error) {
        console.error('[FarcasterRoute] Failed to fetch casts:', error.message);
        return res.status(500).json({
            success: false,
            error: error.message || 'Failed to fetch casts'
        });
    }
});
/**
 * POST /api/farcaster/signer
 * Create a new managed signer
 */
router.post('/signer', async (req, res) => {
    try {
        const signer = await farcasterService.createSigner();
        return res.json({
            success: true,
            signer
        });
    }
    catch (error) {
        console.error('[FarcasterRoute] Failed to create signer:', error.message);
        return res.status(500).json({
            success: false,
            error: error.message || 'Failed to create signer'
        });
    }
});
exports.default = router;
