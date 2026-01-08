import { Router, Request, Response } from 'express';

const router = Router();

// This will be injected from index.ts
let paperTradingService: any = null;

export function setPaperTradingService(service: any) {
    paperTradingService = service;
}

/**
 * GET /api/paper-trading/portfolio
 * Get current paper trading portfolio for both agents
 */
router.get('/portfolio', async (req: Request, res: Response) => {
    try {
        if (!paperTradingService) {
            return res.status(503).json({ error: 'Paper trading service not initialized' });
        }

        const portfolio = paperTradingService.getPortfolio();

        if (!portfolio) {
            return res.status(404).json({ error: 'Portfolio not found' });
        }

        res.json(portfolio);
    } catch (error: any) {
        console.error('[API] Error fetching portfolio:', error.message);
        res.status(500).json({ error: 'Failed to fetch portfolio' });
    }
});

/**
 * GET /api/paper-trading/trades/:date
 * Get trades for a specific date (YYYY-MM-DD)
 */
router.get('/trades/:date', async (req: Request, res: Response) => {
    try {
        if (!paperTradingService) {
            return res.status(503).json({ error: 'Paper trading service not initialized' });
        }

        const { date } = req.params;

        // Validate date format
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD' });
        }

        const storage = paperTradingService.storage;
        const trades = await storage.loadTradesForDate(date);

        res.json({ date, trades });
    } catch (error: any) {
        console.error('[API] Error fetching trades:', error.message);
        res.status(500).json({ error: 'Failed to fetch trades' });
    }
});

/**
 * GET /api/paper-trading/summary/:date
 * Get daily trading summary
 */
router.get('/summary/:date', async (req: Request, res: Response) => {
    try {
        if (!paperTradingService) {
            return res.status(503).json({ error: 'Paper trading service not initialized' });
        }

        const { date } = req.params;

        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            return res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD' });
        }

        const storage = paperTradingService.storage;
        const summary = await storage.getDailySummary(date);

        res.json(summary);
    } catch (error: any) {
        console.error('[API] Error fetching summary:', error.message);
        res.status(500).json({ error: 'Failed to fetch summary' });
    }
});

/**
 * POST /api/paper-trading/execute/:agent
 * Manually trigger a trading cycle for an agent (ARCHITECT or HUNTER)
 */
router.post('/execute/:agent', async (req: Request, res: Response) => {
    try {
        if (!paperTradingService) {
            return res.status(503).json({ error: 'Paper trading service not initialized' });
        }

        const agent = req.params.agent.toUpperCase();

        if (agent !== 'ARCHITECT' && agent !== 'HUNTER') {
            return res.status(400).json({ error: 'Invalid agent. Use ARCHITECT or HUNTER' });
        }

        const result = await paperTradingService.executeTradingCycle(agent as any);

        res.json(result);
    } catch (error: any) {
        console.error('[API] Error executing trade:', error.message);
        res.status(500).json({ error: 'Failed to execute trade' });
    }
});

/**
 * GET /api/paper-trading/price
 * Get current FATHOM price
 */
router.get('/price', async (req: Request, res: Response) => {
    try {
        if (!paperTradingService) {
            return res.status(503).json({ error: 'Paper trading service not initialized' });
        }

        const price = await paperTradingService.getCurrentPrice();

        res.json({ price, timestamp: Date.now() });
    } catch (error: any) {
        console.error('[API] Error fetching price:', error.message);
        res.status(500).json({ error: 'Failed to fetch price' });
    }
});

/**
 * GET /api/paper-trading/status
 * Get paper trading system status
 */
router.get('/status', async (req: Request, res: Response) => {
    try {
        if (!paperTradingService) {
            return res.status(503).json({
                active: false,
                error: 'Paper trading service not initialized'
            });
        }

        const portfolio = paperTradingService.getPortfolio();

        res.json({
            active: true,
            portfolio: portfolio ? {
                architect: {
                    totalValue: portfolio.ARCHITECT.totalValue,
                    openTrades: portfolio.ARCHITECT.openTrades.length,
                    metrics: portfolio.ARCHITECT.metrics,
                },
                hunter: {
                    totalValue: portfolio.HUNTER.totalValue,
                    openTrades: portfolio.HUNTER.openTrades.length,
                    metrics: portfolio.HUNTER.metrics,
                },
            } : null,
        });
    } catch (error: any) {
        console.error('[API] Error fetching status:', error.message);
        res.status(500).json({ error: 'Failed to fetch status' });
    }
});

export default router;
