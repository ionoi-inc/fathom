
// scripts/debug-fetch.js

async function testFetch() {
    console.log("--- DEBUG: Testing Token List Connectivity ---");

    // 1. Test Key Jupiter URL
    const jupUrl = 'https://token.jup.ag/strict';
    console.log(`\n1. Fetching Primary: ${jupUrl}`);
    try {
        const start = Date.now();
        const res = await fetch(jupUrl);
        const time = Date.now() - start;
        if (res.ok) {
            const data = await res.json();
            console.log(`   [SUCCESS] Status: ${res.status}, Time: ${time}ms`);
            console.log(`   Items: ${data.length} tokens found.`);
        } else {
            console.log(`   [FAILED] Status: ${res.status}`);
        }
    } catch (e) {
        console.log(`   [ERROR] Connection failed: ${e.message}`);
        console.log(`   (This confirms why the UI was crashing/graying out if unhandled)`);
    }

    // 2. Test Fallback URL
    const cdnUrl = 'https://cdn.jsdelivr.net/gh/solana-labs/token-list@main/src/tokens/solana.tokenlist.json';
    console.log(`\n2. Fetching Fallback: ${cdnUrl}`);
    try {
        const start = Date.now();
        const res = await fetch(cdnUrl);
        const time = Date.now() - start;
        if (res.ok) {
            const data = await res.json();
            // Solana token list format is { tokens: [...] } usually, or just array depending on source
            const count = data.tokens ? data.tokens.length : data.length;
            console.log(`   [SUCCESS] Status: ${res.status}, Time: ${time}ms`);
            console.log(`   Items: ${count} tokens found.`);
        } else {
            console.log(`   [FAILED] Status: ${res.status}`);
        }
    } catch (e) {
        console.log(`   [ERROR] Connection failed: ${e.message}`);
    }

    console.log("\n--- Conclusion ---");
    console.log("If Primary failed and Fallback succeeded, the new usePortfolio.ts logic will FIX the issue.");
}

testFetch();
