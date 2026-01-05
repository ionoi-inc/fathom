
// Logic to test:
// 1. Try Jupiter (simulated failure)
// 2. Fallback to CDN (simulated success/failure)
// 3. Graceful return (empty map)

// Mock global variables since we are outside the hook
let globalTokenMap: Map<string, any> | null = null;
let globalTokenListPromise: Promise<Map<string, any>> | null = null;

// Mock Fetch Function
const mockFetch = async (url: string) => {
    console.log(`[MockFetch] Fetching: ${url}`);

    // SIMULATION 1: Blocked Jupiter URL (DNS error or 403)
    if (url.includes('token.jup.ag')) {
        console.log(`[MockFetch] X Failed to resolve (simulated)`);
        throw new Error("net::ERR_NAME_NOT_RESOLVED");
    }

    // SIMULATION 2: Successful CDN
    if (url.includes('cdn.jsdelivr.net')) {
        console.log(`[MockFetch] √ CDN Success`);
        return {
            ok: true,
            status: 200,
            json: async () => ({
                tokens: [
                    { address: 'So11111111111111111111111111111111111111112', symbol: 'SOL', name: 'Solana' },
                    { address: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', symbol: 'RAY', name: 'Raydium' }
                ]
            })
        };
    }

    throw new Error("Unknown URL");
};


// The Proposed Robust Logic
async function getTokenMapTest(): Promise<Map<string, any>> {
    if (globalTokenMap) return globalTokenMap;
    // Don't reuse a failed promise (simplified for test)
    if (globalTokenListPromise) return globalTokenListPromise;

    // Use our mock fetch
    const fetchList = async (url: string) => {
        // @ts-ignore
        const res = await mockFetch(url);
        if (!res.ok) throw new Error(`Status ${res.status}`);
        return res.json();
    };

    globalTokenListPromise = (async () => {
        try {
            // Try Jupiter Strict List first
            console.log("Attempt 1: Jupiter API");
            const data = await fetchList('https://token.jup.ag/strict');
            const map = new Map();
            data.forEach((token: any) => map.set(token.address, token));
            globalTokenMap = map;
            return map;
        } catch (err: any) {
            console.warn(`[Warning] Primary fetch failed: ${err.message}`);
            try {
                // Fallback to a stable CDN
                console.log("Attempt 2: Fallback CDN");
                const data = await fetchList('https://cdn.jsdelivr.net/gh/solana-labs/token-list@main/src/tokens/solana.tokenlist.json');
                const map = new Map();
                data.tokens.forEach((token: any) => map.set(token.address, token));
                globalTokenMap = map;
                console.log(`[Success] Loaded ${map.size} tokens from fallback.`);
                return map;
            } catch (fallbackErr) {
                console.error("All token list fetches failed:", fallbackErr);
                return new Map();
            }
        }
    })();

    return globalTokenListPromise;
}

// Execution
(async () => {
    console.log("--- Starting Token Map Test ---");
    const result = await getTokenMapTest();
    console.log("--- Test Complete ---");
    if (result.size > 0 && result.has('So11111111111111111111111111111111111111112')) {
        console.log("PASS: Tokens loaded via fallback.");
        process.exit(0);
    } else {
        console.error("FAIL: Map is empty or missing data.");
        process.exit(1);
    }
})();
