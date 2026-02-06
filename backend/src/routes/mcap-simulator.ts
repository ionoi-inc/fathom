/**
 * Market Cap Simulator API Routes
 * 
 * GET  /api/mcap-simulator/:token - Get current pool state for a token
 * POST /api/mcap-simulator/simulate - Run simulation with target MCAP
 */

import express from 'express';
import { MarketCapService } from '../services/MarketCapService';

const router = express.Router();

// Default token: FATHOM on Base
const DEFAULT_TOKEN = '0x945320509683cfc75190684a8d258e8711353b07';

// Initialize service
const mcapService = new MarketCapService();

/**
 * GET /api/mcap-simulator/:token
 * Get current pool data for a token
 */
router.get('/:token', async (req, res) => {
    const tokenAddress = req.params.token || DEFAULT_TOKEN;

    // Validate address format
    if (!/^0x[a-fA-F0-9]{40}$/.test(tokenAddress)) {
        return res.status(400).json({
            error: 'Invalid token address format',
            example: DEFAULT_TOKEN
        });
    }

    try {
        const poolData = await mcapService.getPoolData(tokenAddress);
        res.json(poolData);
    } catch (error: any) {
        console.error('[mcap-simulator] Error:', error.message);
        res.status(500).json({
            error: 'Failed to fetch pool data',
            message: error.message
        });
    }
});

/**
 * POST /api/mcap-simulator/simulate
 * Run a simulation to calculate ETH required for target MCAP
 * 
 * Body: { tokenAddress: string, targetMcapETH: number }
 */
router.post('/simulate', async (req, res) => {
    const { tokenAddress = DEFAULT_TOKEN, targetMcapETH } = req.body;

    // Validate inputs
    if (!/^0x[a-fA-F0-9]{40}$/.test(tokenAddress)) {
        return res.status(400).json({
            error: 'Invalid token address format',
            example: DEFAULT_TOKEN
        });
    }

    if (typeof targetMcapETH !== 'number' || targetMcapETH <= 0) {
        return res.status(400).json({
            error: 'targetMcapETH must be a positive number (in ETH units)'
        });
    }

    try {
        // First get pool data (uses cache)
        const poolData = await mcapService.getPoolData(tokenAddress);

        // Run simulation (pure math, no RPC)
        const result = mcapService.simulate(poolData, targetMcapETH);

        res.json({
            token: {
                address: tokenAddress,
                name: poolData.tokenName,
                symbol: poolData.tokenSymbol,
            },
            simulation: result,
            poolData: {
                reserveToken: poolData.reserveToken,
                reserveETH: poolData.reserveETH,
                cached: poolData.cached,
                lastUpdated: poolData.lastUpdated,
            }
        });
    } catch (error: any) {
        console.error('[mcap-simulator] Simulation error:', error.message);
        res.status(500).json({
            error: 'Simulation failed',
            message: error.message
        });
    }
});

/**
 * GET /api/mcap-simulator/default/info
 * Get default token info
 */
router.get('/default/info', async (req, res) => {
    try {
        const poolData = await mcapService.getPoolData(DEFAULT_TOKEN);
        res.json({
            defaultToken: DEFAULT_TOKEN,
            ...poolData
        });
    } catch (error: any) {
        res.status(500).json({
            error: 'Failed to fetch default token',
            message: error.message
        });
    }
});

export default router;
