import { Router, Request, Response } from 'express';
import { FarcasterService } from '../services/FarcasterService';

const router = Router();
const farcasterService = new FarcasterService();

/**
 * POST /api/farcaster/test-cast
 * Test endpoint to publish a cast to Farcaster
 */
router.post('/test-cast', async (req: Request, res: Response) => {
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

    } catch (error: any) {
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
router.get('/casts/:fid', async (req: Request, res: Response) => {
    try {
        const fid = parseInt(req.params.fid, 10);
        const limit = parseInt(req.query.limit as string || '100', 10);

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

    } catch (error: any) {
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
router.post('/signer', async (req: Request, res: Response) => {
    try {
        const signer = await farcasterService.createSigner();

        return res.json({
            success: true,
            signer
        });

    } catch (error: any) {
        console.error('[FarcasterRoute] Failed to create signer:', error.message);
        return res.status(500).json({
            success: false,
            error: error.message || 'Failed to create signer'
        });
    }
});

export default router;
