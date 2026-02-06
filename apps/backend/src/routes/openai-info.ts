import express from 'express';
import OpenAI from 'openai';

const router = express.Router();

// Cache for OpenAI info to avoid rate limits
let cachedInfo: {
    credits: { total_granted?: number; total_used?: number; total_available?: number } | null;
    usage: unknown[] | null;
    error?: string;
    lastFetched: number;
} | null = null;

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

// Get OpenAI usage and credit info
router.get('/', async (req, res) => {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
        return res.json({
            credits: null,
            usage: null,
            error: 'OPENAI_API_KEY not configured'
        });
    }

    // Return cached data if still valid
    if (cachedInfo && Date.now() - cachedInfo.lastFetched < CACHE_TTL_MS) {
        return res.json(cachedInfo);
    }

    const openai = new OpenAI({ apiKey });

    let credits = null;
    let usage = null;
    let error: string | undefined;

    // Try to fetch credit grants (may require session auth)
    try {
        // Note: This endpoint may not work with API keys alone
        const creditResponse = await fetch('https://api.openai.com/v1/dashboard/billing/credit_grants', {
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json'
            }
        });

        if (creditResponse.ok) {
            const creditData = await creditResponse.json();
            credits = {
                total_granted: creditData.total_granted,
                total_used: creditData.total_used,
                total_available: creditData.total_available
            };
        } else {
            error = `Credit API returned ${creditResponse.status}`;
        }
    } catch (err: any) {
        error = err.message || 'Failed to fetch credit info';
    }

    // Try to fetch usage data
    try {
        const today = new Date();
        const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        const startDate = startOfMonth.toISOString().split('T')[0];
        const endDate = today.toISOString().split('T')[0];

        const usageResponse = await fetch(
            `https://api.openai.com/v1/dashboard/billing/usage?start_date=${startDate}&end_date=${endDate}`,
            {
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        if (usageResponse.ok) {
            const usageData = await usageResponse.json();
            usage = usageData.daily_costs || [];
        }
    } catch (err: any) {
        // Usage fetch failed, continue with what we have
    }

    cachedInfo = {
        credits,
        usage,
        error,
        lastFetched: Date.now()
    };

    res.json(cachedInfo);
});

export default router;
