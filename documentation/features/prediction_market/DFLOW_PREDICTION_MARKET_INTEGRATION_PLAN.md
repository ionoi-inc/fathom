# DFlow Prediction Market Integration Plan

## Overview
Integrate DFlow's prediction market API to enable AI-powered paper trading of prediction markets via Telegram group chat discussions.

---

## What DFlow Provides

### API Endpoints
**Base URL**: `https://prediction-markets-api.dflow.net/api/v1/`
**Authentication**: `x-api-key` header (contact hello@dflow.net)

### Available Data
1. **Events API** - Browse prediction markets by category
   - Sports, politics, entertainment, crypto, etc.
   - Filterable by status (active, closed, determined)
   - Sortable by volume, liquidity, start date

2. **Markets API** - Get specific market details & odds
   - YES/NO outcome probabilities
   - Current liquidity and open interest
   - Volume (24h and total)

3. **Trades API** - Historical trade data
   - See what others are betting
   - Volume trends

4. **Orderbook API** - Real-time pricing
   - Current bid/ask spreads
   - Depth of market

5. **WebSocket API** - Live updates
   - Price changes
   - New trades
   - Orderbook updates

### Trading Capabilities
- Place YES/NO bets on outcomes
- Close positions early
- Settle determined markets
- Track positions across markets

---

## Architecture Design

### 1. New Service: `DFlowPredictionService.ts`

```typescript
/**
 * DFlow Prediction Market Integration Service
 * Manages prediction market discovery, analysis, and paper trading
 */
export class DFlowPredictionService {
    private apiKey: string;
    private baseUrl = 'https://prediction-markets-api.dflow.net/api/v1';

    // Core features:

    // 1. Market Discovery
    async getActiveMarkets(filters?: {
        seriesTickers?: string[];  // e.g., ["sports", "crypto"]
        sort?: 'volume' | 'volume24h' | 'liquidity' | 'openInterest';
        limit?: number;
    }): Promise<PredictionEvent[]>

    async searchMarkets(query: string): Promise<PredictionEvent[]>

    async getMarketDetails(eventTicker: string): Promise<PredictionMarket>

    // 2. Market Analysis
    async analyzeMarketOpportunity(
        eventTicker: string
    ): Promise<MarketAnalysis>
    // Returns: edge analysis, value bets, risk assessment

    // 3. Paper Trading
    async placePaperBet(
        agent: AgentType,
        eventTicker: string,
        outcome: 'YES' | 'NO',
        usdAmount: number,
        reason: string
    ): Promise<PaperPredictionBet>

    async closePaperBet(
        agent: AgentType,
        betId: string,
        exitReason: string
    ): Promise<void>

    async settleResolvedMarkets(agent: AgentType): Promise<void>

    // 4. Position Tracking
    async getOpenPositions(agent: AgentType): Promise<PaperPredictionBet[]>

    async getPortfolioValue(agent: AgentType): Promise<number>
}
```

### 2. New Service: `PredictionMarketBot.ts`

```typescript
/**
 * Telegram Bot Integration for Prediction Markets
 * Facilitates group chat discussions about betting opportunities
 */
export class PredictionMarketBot {
    private dflowService: DFlowPredictionService;
    private telegramService: TelegramService;

    // Bot Capabilities:

    // 1. Proactive Market Discovery
    async announceInterestingMarkets(): Promise<void>
    // Periodic: Every 4 hours, find high-volume/interesting markets
    // Post to Telegram with analysis

    // 2. Answer Questions
    async handleMarketQuestion(message: string): Promise<string>
    // "What are good crypto bets right now?"
    // "Show me sports markets closing soon"
    // "What's the edge on <market>?"

    // 3. Bet Suggestions
    async suggestBet(eventTicker: string): Promise<BetSuggestion>
    // LLM-powered analysis of market opportunity
    // Considers: odds, volume, time to close, historical accuracy

    // 4. Group Discussion
    async facilitateDiscussion(topic: string): Promise<void>
    // Bot posts question, collects responses, synthesizes consensus
    // "Should we bet YES on <market>? React with 👍/👎"

    // 5. Trade Execution
    async executePaperBet(
        agent: AgentType,
        marketId: string,
        outcome: 'YES' | 'NO',
        amount: number
    ): Promise<void>
    // After group discussion, execute paper trade
    // Announce to group with reasoning
}
```

### 3. Extended Storage: `PredictionPaperTradingStorage.ts`

```typescript
/**
 * Storage for prediction market paper trades
 * Separate from spot trading (FATHOM token trades)
 */
interface PaperPredictionBet {
    id: string;
    timestamp: number;
    agent: AgentType;

    // Market details
    eventTicker: string;
    eventTitle: string;
    outcome: 'YES' | 'NO';

    // Entry
    entryOdds: number;          // e.g., 0.65 (65% implied probability)
    entryPrice: number;         // Cost per share
    shares: number;             // Number of outcome tokens
    usdInvested: number;

    // Position
    status: 'OPEN' | 'CLOSED' | 'SETTLED';

    // Exit (if closed early)
    exitOdds?: number;
    exitPrice?: number;
    exitTimestamp?: number;
    exitReason?: string;

    // Settlement (if market resolved)
    marketResolved?: boolean;
    marketOutcome?: 'YES' | 'NO';
    payout?: number;

    // Metadata
    reason: string;             // Why this bet was made
    confidence: number;         // Bot confidence (0-1)
    discussionSummary?: string; // Group chat consensus
}

interface PredictionPortfolio {
    FATHOM: AgentPredictionPortfolio;
    ABYSS: AgentPredictionPortfolio;
}

interface AgentPredictionPortfolio {
    usdBalance: number;
    openBets: PaperPredictionBet[];
    closedBets: PaperPredictionBet[];
    settledBets: PaperPredictionBet[];

    totalValue: number;         // USD + open position value
    totalPnl: number;           // All-time P&L

    metrics: {
        totalBets: number;
        winningBets: number;
        losingBets: number;
        winRate: number;
        avgEdge: number;        // Avg difference between entry odds and outcome
        roiPercent: number;
    };
}
```

### 4. New Telegram Commands

Add to `TelegramService.ts`:

```typescript
// Market Discovery
/predmarkets [category] - List active prediction markets
/predsearch <query> - Search for markets
/preddetails <ticker> - Get detailed market info

// Analysis
/predanalyze <ticker> - Bot analysis of market opportunity
/prededge <ticker> - Calculate edge and value

// Paper Trading
/predbet <ticker> <yes|no> <amount> - Place paper bet
/predclose <betId> - Close position early
/predpositions - Show open prediction bets
/predportfolio - Show prediction portfolio value

// Group Discussion
/preddiscuss <ticker> - Start group discussion about market
/predsuggest - Bot suggests interesting markets
/predpoll <ticker> - Quick poll: Should we bet on this?
```

### 5. Bot Personality Integration

Extend existing character files:

**Fathom Character** (`characters/fathom.character.json`):
```json
{
  "predictionMarket": {
    "style": "analytical, evidence-based",
    "approach": "Looks for statistical edges and market inefficiencies",
    "riskTolerance": "moderate",
    "preferredCategories": ["crypto", "finance", "tech"],
    "bettingStrategy": "Value betting - only bet when perceived edge > 5%"
  }
}
```

**Abyss Character** (`characters/abyss.character.json`):
```json
{
  "predictionMarket": {
    "style": "contrarian, bold",
    "approach": "Fades consensus, looks for mispriced longshots",
    "riskTolerance": "high",
    "preferredCategories": ["entertainment", "memes", "wildcard"],
    "bettingStrategy": "Momentum + contrarian - bet against overconfident crowds"
  }
}
```

---

## Implementation Phases

### Phase 1: Foundation (Week 1)
**Goal**: Get DFlow API connected and basic data flowing

**Tasks**:
1. Create `DFlowPredictionService.ts`
   - API client with authentication
   - `getActiveMarkets()`, `getMarketDetails()`
   - Response parsing & type definitions

2. Create `PredictionPaperTradingStorage.ts`
   - Portfolio schema
   - Bet tracking (open/closed/settled)
   - JSON file storage (match existing pattern)

3. Test API access
   - Get API key from DFlow
   - Verify endpoints work
   - Test market data retrieval

**Deliverable**: Can query DFlow API and store paper bets

---

### Phase 2: Paper Trading Engine (Week 2)
**Goal**: Execute and track paper trades

**Tasks**:
1. Implement paper trading logic in `DFlowPredictionService`
   - `placePaperBet()` - record bet at current odds
   - `closePaperBet()` - exit position early
   - `settleResolvedMarkets()` - calculate payouts

2. Position tracking
   - Portfolio value calculation
   - Open position monitoring
   - P&L tracking

3. Integration with existing portfolio system
   - Separate prediction portfolio from spot trading
   - Unified reporting for both portfolios

**Deliverable**: Working paper trading system for prediction markets

---

### Phase 3: Bot Intelligence (Week 3)
**Goal**: Bot can analyze markets and make suggestions

**Tasks**:
1. Create `PredictionMarketAnalyzer.ts`
   - Calculate implied edge (compare odds to "true" probability)
   - Volume/liquidity analysis
   - Time decay analysis (markets closing soon)
   - Historical accuracy tracking

2. LLM integration for market analysis
   - Use OpenAI to analyze market question
   - Extract key factors (teams, dates, conditions)
   - Research recent news/events
   - Generate edge estimate

3. Bet suggestion engine
   - Filter markets by category/volume
   - Rank by perceived value
   - Generate reasoning for each suggestion

**Deliverable**: Bot can analyze any market and suggest if it's a good bet

---

### Phase 4: Telegram Integration (Week 4)
**Goal**: Interactive group chat betting

**Tasks**:
1. Add Telegram commands
   - Market discovery commands
   - Bet placement commands
   - Portfolio viewing commands

2. Proactive announcements
   - Periodic "interesting markets" posts
   - Notify when bot places a bet
   - Alert when markets resolve

3. Group discussion features
   - Start discussion threads
   - Collect reactions/votes
   - Synthesize group consensus

**Deliverable**: Full Telegram integration for group betting

---

### Phase 5: Advanced Features (Week 5+)
**Goal**: Make it fun and competitive

**Tasks**:
1. WebSocket integration
   - Real-time odds updates
   - Live bet notifications
   - Market close alerts

2. Leaderboard & competition
   - Track group members' predictions
   - Show who's most accurate
   - Reward top predictors

3. Multi-agent strategy comparison
   - Fathom vs Abyss performance
   - Different betting styles
   - Strategy A/B testing

4. Auto-bet mode (with limits)
   - Bot can place bets autonomously
   - Daily budget limits
   - Require confirmation for large bets

**Deliverable**: Engaging, competitive group betting experience

---

## Fun Market Categories to Start With

Based on DFlow's offerings, here are easy/fun markets:

### 1. **Crypto Price Predictions**
- "Will BTC close above $100k this week?"
- "Will ETH/BTC ratio rise by Friday?"
- Easy to verify, fast resolution, high volume

### 2. **Sports (if available)**
- "Will Lakers win tonight?"
- "Will any team score 30+ points in 1st quarter?"
- Engaging for group chat discussions

### 3. **Platform Milestones**
- "Will Fathom hit 10k holders by March?"
- "Will Base TVL exceed $10B this month?"
- Community-relevant, drives engagement

### 4. **Entertainment/Memes**
- "Will [celebrity] tweet about [topic] this week?"
- "Will [meme coin] pump 50% by Sunday?"
- Fun, low-stakes, conversation starters

### 5. **Political/Current Events**
- "Will [bill] pass this session?"
- "Will [candidate] lead in polls next week?"
- High engagement, lots of opinions

---

## Example Group Chat Flow

**Bot (Proactive)**:
```
🎯 Interesting Market Alert!

Event: "Will BTC close above $105k on January 25?"
Current Odds: YES 42% | NO 58%
Volume: $285k | Closes in 3 days

📊 Fathom's Analysis:
Edge detected: +8% on YES
- Recent momentum strong (+3% today)
- Resistance at $104k looking weak
- Options market implies 55% chance

Should we bet? React:
👍 = YES position
👎 = NO position
🤷 = Pass/unsure
```

**User reactions collected...**

**Bot (After Discussion)**:
```
📊 Group Consensus: 7 👍, 2 👎, 3 🤷

✅ FATHOM placed paper bet:
- Market: BTC > $105k Jan 25
- Position: YES @ 0.42 odds
- Size: $100 (expects $238 if wins)
- Reasoning: "Strong momentum + 8% perceived edge"

Let's see how it plays out! 🎲
```

**Bot (When Market Resolves)**:
```
🎉 MARKET RESOLVED: BTC > $105k Jan 25

Result: ✅ YES (BTC closed at $106,340)

FATHOM P&L: +$138 (+138% return)
Portfolio Value: $1,238

Fathom's win rate: 62% (13/21 bets)
```

---

## Risk Management

### Paper Trading Limits
- **Starting Capital**: $1,000 per agent
- **Max Bet Size**: $100 (10% of capital)
- **Max Open Positions**: 5 at a time
- **Daily Bet Limit**: 3 bets per agent per day

### Before Going Live with Real Money
✅ **Required Milestones**:
1. 100+ paper trades completed
2. Win rate > 55%
3. ROI > 10%
4. Max drawdown < 20%
5. Edge detection accuracy validated
6. Group consensus on strategy

🚫 **Safety Rules**:
- Start with $100 real money MAX
- Only bet on high-liquidity markets (>$50k volume)
- Require 2/3 group vote for bets >$50
- Emergency stop if down >30%

---

## Technical Stack

### New Dependencies
```json
{
  "dependencies": {
    "ws": "^8.16.0",           // WebSocket for real-time odds
    "date-fns": "^3.0.0"       // Time calculations for market close
  }
}
```

### Environment Variables
```bash
DFLOW_API_KEY=<get from hello@dflow.net>
DFLOW_BASE_URL=https://prediction-markets-api.dflow.net/api/v1
PREDICTION_PAPER_TRADING_ENABLED=true
PREDICTION_STARTING_CAPITAL_USD=1000
```

### File Structure
```
backend/src/services/
├── prediction/
│   ├── DFlowPredictionService.ts      # API client
│   ├── PredictionMarketAnalyzer.ts    # Edge detection
│   ├── PredictionMarketBot.ts         # Telegram integration
│   └── PredictionPaperTradingStorage.ts  # Data persistence

backend/data/prediction-trading/
├── portfolio.json                      # Current positions
└── bets/
    ├── 2026-01-21.json                # Daily bet log
    └── ...

backend/characters/
├── fathom.character.json              # Updated with prediction style
└── abyss.character.json               # Updated with prediction style
```

---

## Success Metrics

### Week 1
- ✅ DFlow API connected
- ✅ Can fetch and display markets

### Week 2
- ✅ Paper trades recorded
- ✅ Portfolio tracking works

### Week 3
- ✅ Bot generates bet suggestions
- ✅ Edge detection working

### Week 4
- ✅ Telegram commands live
- ✅ Group discussions happening

### Week 5+
- ✅ 50+ paper trades completed
- ✅ Win rate measured
- ✅ Group actively engaged
- ✅ Ready for real money (if metrics good)

---

## Next Steps

1. **Get DFlow API Key**
   - Email: hello@dflow.net
   - Subject: "API Key Request for Fathom Prediction Market Bot"
   - Explain: Paper trading bot for Telegram group

2. **Explore Available Markets**
   - Test API endpoints
   - See what categories have high volume
   - Find fun/easy markets to start with

3. **Build Phase 1**
   - Create service files
   - Test data retrieval
   - Validate bet storage

4. **Test with Group**
   - Announce new feature
   - Get feedback on bot personality
   - Iterate on UX

---

## Questions to Answer

1. **Market Selection Criteria**
   - What minimum liquidity?
   - What categories to focus on?
   - What time horizons (minutes, hours, days, weeks)?

2. **Bot Autonomy Level**
   - Fully autonomous (within limits)?
   - Group vote required?
   - Human approval for all bets?

3. **Real Money Transition**
   - What win rate threshold?
   - What starting capital?
   - What risk limits?

4. **Group Dynamics**
   - Open to all members or gated?
   - Leaderboard competitive or collaborative?
   - Share strategies or keep secret?

---

## Conclusion

This integration will give your Telegram group an **AI-powered prediction market betting companion** that can:
- 🔍 **Discover** interesting markets across categories
- 📊 **Analyze** odds and find value bets
- 💬 **Discuss** opportunities with the group
- 📈 **Execute** paper trades with full tracking
- 🏆 **Compete** between Fathom and Abyss strategies

Start with paper trading to prove the system works, then transition to real money once the bots demonstrate consistent edge.

**The goal**: Make betting on prediction markets as fun and engaging as discussing crypto prices, with AI agents that actually have interesting insights to share.
