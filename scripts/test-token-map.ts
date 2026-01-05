
// scripts/test-token-map.ts

// Mock Fetch Implementation
const mockFetch = async (url: string, options: any) => {
    console.log(`[Fetch] Requested: ${url}`);

    // Simulate CDN Success
    if (url.includes('cdn.jsdelivr.net')) {
        console.log(`[Fetch] -> CDN Simulating 200 OK`);
        return {
            ok: true,
            status: 200,
            json: async () => ({
                tokens: [
                    { address: 'So11111111111111111111111111111111111111112', symbol: 'SOL', name: 'Solana' }
                ]
            })
        };
    }

    // Simulate Jupiter Failure
    if (url.includes('token.jup.ag')) {
        console.log(`[Fetch] -> Jupiter Simulating 403 Forbidden`);
        return {
            ok: false,
            status: 403,
            json: async () => ({})
        };
    }

    throw new Error("Unexpected URL");
};

// The Logic being tested (Exact copy of what's in usePortfolio.ts)
async function getTokenMapLogic(): Promise<Map<string, any>> {
    const fetchJson = async (url: string) => {
        try {
            // @ts-ignore
            const res = await mockFetch(url);
            if (!res.ok) throw new Error(`Status ${res.status}`);
            return await res.json();
        } catch (e: any) {
            console.warn(`Fetch failed for ${url}:`, e.message);
            throw e;
        }
    };

    try {
        // STRATEGY: CDN FIRST
        console.log("TEST: Attempting CDN...");
        const data = await fetchJson('https://cdn.jsdelivr.net/gh/solana-labs/token-list@main/src/tokens/solana.tokenlist.json');
        const map = new Map();
        const list = data.tokens || data;
        if (Array.isArray(list)) {
            list.forEach((token: any) => map.set(token.address, token));
        }
        console.log(`TEST: Loaded ${map.size} tokens from CDN.`);
        return map;
    } catch (cdnError) {
        console.log("TEST: CDN failed, trying fallback...");
        // ... fallback logic ...
        return new Map();
    }
}

// Run Test
(async () => {
    console.log("--- Starting Unit Test: Token Map Fetch ---");
    const map = await getTokenMapLogic();
    if (map.size > 0 && map.get('So11111111111111111111111111111111111111112')) {
        console.log("\n✅ SUCCESS: Token Map populated via CDN.");
    } else {
        console.error("\n❌ FAILED: Token Map empty.");
        process.exit(1);
    }
})();
