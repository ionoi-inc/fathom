#!/usr/bin/env node
/**
 * Fathom Token Tracker & Arbitrage Monitor
 * 
 * Tracks FATHOM token (0x945320509683cfc75190684a8d258e8711353b07)
 * When stream token launches, will track both and identify arbitrage opportunities
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const FATHOM_TOKEN = '0x945320509683cfc75190684a8d258e8711353b07';
const STATE_FILE = path.join(__dirname, '..', 'memory', 'token-state.json');

// Will be set when stream token launches
let STREAM_TOKEN = null;

function httpGet(url) {
    return new Promise((resolve, reject) => {
        https.get(url, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(data));
                } catch (e) {
                    resolve({ error: 'parse_error', raw: data });
                }
            });
        }).on('error', reject);
    });
}

async function getTokenData(address) {
    try {
        const data = await httpGet(`https://api.dexscreener.com/latest/dex/tokens/${address}`);
        if (!data.pairs || data.pairs.length === 0) {
            return { address, error: 'no_pairs' };
        }
        
        const pair = data.pairs[0];
        return {
            address,
            name: pair.baseToken?.name || 'Unknown',
            symbol: pair.baseToken?.symbol || '???',
            price: parseFloat(pair.priceUsd) || 0,
            priceChange24h: parseFloat(pair.priceChange?.h24) || 0,
            marketCap: parseFloat(pair.marketCap) || 0,
            liquidity: parseFloat(pair.liquidity?.usd) || 0,
            volume24h: parseFloat(pair.volume?.h24) || 0,
            txns24h: (pair.txns?.h24?.buys || 0) + (pair.txns?.h24?.sells || 0),
            pairAddress: pair.pairAddress,
            dexId: pair.dexId,
            url: pair.url
        };
    } catch (e) {
        return { address, error: e.message };
    }
}

function loadState() {
    try {
        if (fs.existsSync(STATE_FILE)) {
            return JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
        }
    } catch (e) {}
    return {
        fathom: { history: [] },
        stream: { history: [], address: null },
        arbitrage: { opportunities: [], alerts: [] },
        lastUpdate: null
    };
}

function saveState(state) {
    state.lastUpdate = new Date().toISOString();
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

function analyzeArbitrage(fathomData, streamData) {
    if (!streamData || streamData.error) {
        return { available: false, reason: 'Stream token not configured or no data' };
    }
    
    const fathomMcap = fathomData.marketCap;
    const streamMcap = streamData.marketCap;
    
    if (fathomMcap === 0 || streamMcap === 0) {
        return { available: false, reason: 'Missing market cap data' };
    }
    
    const ratio = fathomMcap / streamMcap;
    const deviation = Math.abs(1 - ratio) * 100;
    
    // If mcaps deviate by more than 20%, there's an arbitrage opportunity
    const threshold = 20;
    
    return {
        available: deviation > threshold,
        fathomMcap,
        streamMcap,
        ratio: ratio.toFixed(4),
        deviation: deviation.toFixed(2) + '%',
        direction: ratio > 1 ? 'FATHOM overvalued vs STREAM' : 'STREAM overvalued vs FATHOM',
        recommendation: ratio > 1 
            ? 'Consider buying STREAM, selling FATHOM' 
            : 'Consider buying FATHOM, selling STREAM',
        timestamp: new Date().toISOString()
    };
}

async function main() {
    console.log('╔════════════════════════════════════════════════════════════╗');
    console.log('║              FATHOM TOKEN TRACKER & ARBITRAGE              ║');
    console.log('╚════════════════════════════════════════════════════════════╝\n');
    
    const state = loadState();
    
    // Check for stream token in env or state
    if (process.env.FATHOM_STREAM_TOKEN) {
        STREAM_TOKEN = process.env.FATHOM_STREAM_TOKEN;
        state.stream.address = STREAM_TOKEN;
    } else if (state.stream.address) {
        STREAM_TOKEN = state.stream.address;
    }
    
    // Fetch FATHOM token data
    console.log('📊 Fetching FATHOM token data...');
    const fathomData = await getTokenData(FATHOM_TOKEN);
    
    if (fathomData.error) {
        console.log(`❌ Error: ${fathomData.error}`);
    } else {
        console.log(`\n💎 FATHOM TOKEN`);
        console.log(`   Price:      $${fathomData.price.toFixed(12)}`);
        console.log(`   MCap:       $${fathomData.marketCap.toLocaleString()}`);
        console.log(`   Liquidity:  $${fathomData.liquidity.toLocaleString()}`);
        console.log(`   24h Volume: $${fathomData.volume24h.toLocaleString()}`);
        console.log(`   24h Change: ${fathomData.priceChange24h > 0 ? '+' : ''}${fathomData.priceChange24h}%`);
        console.log(`   DEX:        ${fathomData.dexId}`);
        
        // Add to history (keep last 100 entries)
        state.fathom.history.push({
            timestamp: new Date().toISOString(),
            price: fathomData.price,
            marketCap: fathomData.marketCap,
            liquidity: fathomData.liquidity
        });
        if (state.fathom.history.length > 100) {
            state.fathom.history = state.fathom.history.slice(-100);
        }
        state.fathom.current = fathomData;
    }
    
    // Fetch stream token if configured
    let streamData = null;
    if (STREAM_TOKEN) {
        console.log('\n📊 Fetching STREAM token data...');
        streamData = await getTokenData(STREAM_TOKEN);
        
        if (streamData.error) {
            console.log(`❌ Stream token error: ${streamData.error}`);
        } else {
            console.log(`\n🌊 STREAM TOKEN`);
            console.log(`   Price:      $${streamData.price.toFixed(12)}`);
            console.log(`   MCap:       $${streamData.marketCap.toLocaleString()}`);
            console.log(`   Liquidity:  $${streamData.liquidity.toLocaleString()}`);
            
            state.stream.history.push({
                timestamp: new Date().toISOString(),
                price: streamData.price,
                marketCap: streamData.marketCap
            });
            if (state.stream.history.length > 100) {
                state.stream.history = state.stream.history.slice(-100);
            }
            state.stream.current = streamData;
        }
    } else {
        console.log('\n⏳ Stream token not yet configured');
        console.log('   Set FATHOM_STREAM_TOKEN env var when available');
    }
    
    // Analyze arbitrage opportunity
    console.log('\n📈 ARBITRAGE ANALYSIS');
    const arb = analyzeArbitrage(fathomData, streamData);
    
    if (!STREAM_TOKEN) {
        console.log('   Waiting for stream token launch...');
    } else if (arb.available) {
        console.log(`   ⚠️  OPPORTUNITY DETECTED!`);
        console.log(`   FATHOM MCap: $${arb.fathomMcap.toLocaleString()}`);
        console.log(`   STREAM MCap: $${arb.streamMcap.toLocaleString()}`);
        console.log(`   Ratio:       ${arb.ratio}`);
        console.log(`   Deviation:   ${arb.deviation}`);
        console.log(`   Direction:   ${arb.direction}`);
        console.log(`   📌 ${arb.recommendation}`);
        
        state.arbitrage.opportunities.push(arb);
        if (state.arbitrage.opportunities.length > 50) {
            state.arbitrage.opportunities = state.arbitrage.opportunities.slice(-50);
        }
    } else {
        console.log(`   ✅ Markets aligned (deviation: ${arb.deviation || 'N/A'})`);
    }
    
    saveState(state);
    console.log('\n✅ State saved to memory/token-state.json');
    
    // Return data for programmatic use
    return { fathom: fathomData, stream: streamData, arbitrage: arb };
}

main().catch(console.error);
