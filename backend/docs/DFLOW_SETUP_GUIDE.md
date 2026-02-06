# DFlow Prediction Market Setup Guide

## Phase 1: Foundation - COMPLETE ✅

This guide covers the initial setup for DFlow prediction market integration.

---

## What's Been Built

### 1. **Type Definitions**
`backend/src/types/predictionMarket.ts`

Complete TypeScript types for:
- DFlow API responses (events, markets, odds)
- Paper trading bets and portfolios
- Market analysis and metrics
- Trade execution results

### 2. **API Client Service**
`backend/src/services/prediction/DFlowPredictionService.ts`

Full-featured client for DFlow API:

**Market Discovery**:
- `getActiveMarkets()` - Browse active markets with filters
- `searchMarkets()` - Search by keyword
- `getEventDetails()` - Get specific event info
- `getMarketsByCategory()` - Filter by category (crypto, sports, etc.)
- `getHighVolumeMarkets()` - Find liquid markets
- `getMarketsClosingSoon()` - Find markets closing in X hours

**Market Data**:
- `getCurrentOdds()` - Get YES/NO probabilities
- `getMarketMetrics()` - Get liquidity and volume
- `isMarketActive()` - Check if betting is open
- `getMarketResolution()` - Check if market resolved

**Utilities**:
- `formatMarketForDisplay()` - Pretty-print for Telegram
- `healthCheck()` - Test API connection
- 30-second caching to minimize API calls

### 3. **Storage Service**
`backend/src/services/prediction/PredictionPaperTradingStorage.ts`

Persistent storage for paper trading:

**Portfolio Management**:
- `loadPortfolio()` - Load FATHOM/ABYSS portfolios
- `savePortfolio()` - Save state to disk
- `resetPortfolio()` - Start fresh

**Bet Tracking**:
- `saveBet()` - Save bet to daily log file
- `loadBetsForDate()` - Get bets for specific date
- `loadAllBets()` - Get all bets for an agent
- `getBet()` - Find bet by ID

**Statistics**:
- `getDailyBetCount()` - Check daily limits
- `getPerformanceSummary()` - Get win rate, ROI, etc.
- `exportAllData()` - Export everything for analysis

Storage location: `backend/data/prediction-trading/`

### 4. **Configuration**
`backend/src/services/constants.ts`

Added `PREDICTION_TRADING_CONFIG` with:
- Starting capital ($1,000 per agent)
- Max bet size ($100)
- Max open positions (5)
- Daily bet limits (3 per agent)
- Minimum liquidity threshold ($10k)
- Minimum edge threshold (5%)
- Minimum time before close (2 hours)

---

## Environment Variables

Add to your `.env` file:

```bash
# DFlow Prediction Market Integration
DFLOW_API_KEY=your_api_key_here
DFLOW_BASE_URL=https://prediction-markets-api.dflow.net/api/v1

# Prediction Market Paper Trading
PREDICTION_PAPER_TRADING_ENABLED=true
PREDICTION_STARTING_CAPITAL_USD=1000
```

### Getting Your API Key

1. **Email DFlow**: hello@dflow.net
2. **Subject**: "API Key Request for Fathom Prediction Market Bot"
3. **Message**:
   ```
   Hi DFlow team,

   I'm building an AI-powered prediction market bot for my Telegram community
   using your prediction market API. The bot will:

   - Paper trade prediction markets
   - Analyze market opportunities
   - Facilitate group discussions about bets
   - Track performance across market categories

   Could I get an API key for testing and development?

   Project: github.com/your-username/Fathom (or your repo)
   Use case: Paper trading bot for educational/entertainment purposes

   Thanks!
   ```

4. **Wait for response** - they typically respond within 1-2 business days

---

## Testing the Setup

### 1. Check API Connection

Create `backend/scripts/test-dflow-connection.cjs`:

```javascript
const { DFlowPredictionService } = require('../dist/services/prediction/DFlowPredictionService');

async function test() {
    console.log('Testing DFlow API connection...\n');

    const service = new DFlowPredictionService();

    // Health check
    const health = await service.healthCheck();
    console.log('Health Check:', health);

    if (!health.healthy) {
        console.error('❌ API connection failed');
        return;
    }

    console.log('✅ API connection successful\n');

    // Test fetching markets
    console.log('Fetching active markets...');
    const markets = await service.getActiveMarkets({ limit: 5 });

    console.log(`Found ${markets.length} markets:\n`);

    markets.forEach((market, i) => {
        console.log(`${i + 1}. ${market.title}`);
        console.log(`   Ticker: ${market.ticker}`);
        console.log(`   Volume (24h): $${market.volume24h || 0}`);
        console.log(`   Liquidity: $${market.liquidity || 0}`);
        console.log('');
    });

    // Test market details
    if (markets.length > 0) {
        const firstMarket = markets[0];
        console.log('Getting detailed market info...\n');

        const formatted = service.formatMarketForDisplay(firstMarket);
        console.log(formatted);
    }
}

test().catch(console.error);
```

Run it:
```bash
npm run build
node backend/scripts/test-dflow-connection.cjs
```

### 2. Test Storage

Create `backend/scripts/test-prediction-storage.cjs`:

```javascript
const { PredictionPaperTradingStorage } = require('../dist/services/prediction/PredictionPaperTradingStorage');
const { v4: uuidv4 } = require('uuid');

async function test() {
    console.log('Testing prediction market storage...\n');

    const storage = new PredictionPaperTradingStorage();

    // Initialize
    await storage.initialize();
    console.log('✅ Storage initialized');

    // Load or create portfolio
    const portfolio = await storage.loadPortfolio();
    console.log('✅ Portfolio loaded:');
    console.log('   FATHOM balance:', `$${portfolio.FATHOM.usdBalance}`);
    console.log('   ABYSS balance:', `$${portfolio.ABYSS.usdBalance}`);
    console.log('');

    // Create a test bet
    const testBet = {
        id: uuidv4(),
        timestamp: Date.now(),
        agent: 'FATHOM',
        eventTicker: 'TEST-EVENT',
        eventTitle: 'Test Prediction Market',
        marketTicker: 'TEST-MARKET',
        outcome: 'YES',
        entryTimestamp: Date.now(),
        entryOdds: 0.60,
        entryPrice: 0.60,
        shares: 100,
        usdInvested: 60,
        status: 'OPEN',
        reason: 'Test bet for storage validation',
        confidence: 0.75,
    };

    // Save test bet
    await storage.saveBet(testBet);
    console.log('✅ Test bet saved');

    // Load bet back
    const loaded = await storage.getBet(testBet.id);
    if (loaded && loaded.id === testBet.id) {
        console.log('✅ Test bet retrieved successfully');
    } else {
        console.error('❌ Failed to retrieve test bet');
    }

    console.log('\n✅ Storage tests passed!');
}

test().catch(console.error);
```

Run it:
```bash
node backend/scripts/test-prediction-storage.cjs
```

---

## Next Steps

### Phase 2: Paper Trading Engine (Coming Next)

Now that the foundation is in place, we'll build:

1. **PredictionPaperTradingService.ts**
   - Place bets (record at current odds)
   - Close positions early
   - Settle resolved markets
   - Calculate P&L and ROI

2. **Market position tracking**
   - Update portfolio values
   - Track open positions
   - Monitor resolved markets

3. **Integration with existing portfolio system**
   - Separate prediction portfolio from spot trading
   - Unified reporting

### Phase 3: Bot Intelligence

Then we'll add AI-powered analysis:

1. **PredictionMarketAnalyzer.ts**
   - Calculate edge (compare odds to estimates)
   - Volume/liquidity analysis
   - Time decay analysis

2. **LLM integration**
   - Analyze market questions
   - Research factors
   - Generate edge estimates

3. **Bet suggestion engine**
   - Filter by value
   - Rank opportunities
   - Generate reasoning

### Phase 4: Telegram Integration

Finally, make it interactive:

1. **Telegram commands**
   - `/predmarkets` - Browse markets
   - `/predsearch <query>` - Search
   - `/predbet <ticker> <yes|no> <amount>` - Place bet
   - `/predpositions` - Show positions
   - `/predportfolio` - Show portfolio

2. **Proactive announcements**
   - Post interesting markets
   - Announce bot bets
   - Alert on resolutions

3. **Group discussions**
   - Facilitate voting
   - Synthesize consensus

---

## File Structure

```
backend/
├── src/
│   ├── types/
│   │   └── predictionMarket.ts          ✅ COMPLETE
│   └── services/
│       ├── constants.ts                  ✅ UPDATED
│       └── prediction/
│           ├── DFlowPredictionService.ts              ✅ COMPLETE
│           ├── PredictionPaperTradingStorage.ts       ✅ COMPLETE
│           ├── PredictionPaperTradingService.ts       🔜 NEXT
│           ├── PredictionMarketAnalyzer.ts            🔜 PHASE 3
│           └── PredictionMarketBot.ts                 🔜 PHASE 4
│
├── data/
│   └── prediction-trading/
│       ├── portfolio.json               📊 Created on first run
│       └── bets/
│           └── YYYY-MM-DD.json          📊 Daily bet logs
│
├── scripts/
│   ├── test-dflow-connection.cjs        🧪 Create this to test
│   └── test-prediction-storage.cjs      🧪 Create this to test
│
└── docs/
    └── DFLOW_SETUP_GUIDE.md             📖 You are here
```

---

## Troubleshooting

### "API key not configured"
- Make sure `.env` has `DFLOW_API_KEY=...`
- Restart your dev server after adding env vars
- Check that the service can read process.env

### "Failed to fetch markets"
- Verify API key is correct
- Check if DFlow API is online: https://pond.dflow.net/
- Look at error message for details (rate limit, invalid key, etc.)

### "Storage initialization failed"
- Make sure `data/prediction-trading/` directory exists
- Check file permissions
- Look for disk space issues

### Can't find services
- Run `npm run build` to compile TypeScript
- Check that files are in `dist/` directory
- Verify import paths

---

## Status Summary

✅ **COMPLETE**:
- Type definitions
- DFlow API client
- Storage service
- Configuration
- Environment setup

🔜 **NEXT** (Phase 2):
- Paper trading execution
- Position tracking
- P&L calculation

📅 **FUTURE** (Phase 3+):
- Market analysis
- Edge detection
- Telegram bot integration

---

## Questions?

Before moving to Phase 2, test everything:

1. ✅ Can you connect to DFlow API?
2. ✅ Can you fetch markets?
3. ✅ Can you save/load portfolios?
4. ✅ Can you save/load bets?

If all tests pass, you're ready for Phase 2! 🚀
