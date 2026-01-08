# Unified Intelligence Integration Plan
## Sentiment Analysis + Copy Trading + Prediction Markets

### Vision
Create a unified intelligence layer where the agent considers:
1. **Sentiment Analysis** - What users SAY (from Farcaster casts)
2. **Copy Trading Activity** - What users DO (actual trades on-chain)
3. **Prediction Markets** - What the MARKET thinks (Babylon market prices)
4. **Agent's Own Analysis** - Technical factors, patterns, etc.

All feeding into a single decision-making engine.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│           UNIFIED INTELLIGENCE LAYER                         │
│           (AgentBrain / IntelligenceService)                  │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │  Sentiment   │  │ Copy Trading │  │  Prediction  │      │
│  │  Analysis    │  │   Activity   │  │   Markets   │      │
│  │              │  │              │  │              │      │
│  │ • Token      │  │ • Who bought │  │ • Market     │      │
│  │   mentions   │  │   what       │  │   prices     │      │
│  │ • Sentiment  │  │ • Volume     │  │ • Volume     │      │
│  │   scores     │  │ • Timing     │  │ • Confidence │      │
│  └──────────────┘  └──────────────┘  └──────────────┘      │
│         │                  │                  │            │
│         └──────────────────┼──────────────────┘            │
│                            │                                │
│                  ┌─────────▼─────────┐                      │
│                  │  Correlation     │                      │
│                  │  Engine           │                      │
│                  │                   │                      │
│                  │ • Aligns signals │                      │
│                  │ • Scores          │                      │
│                  │ • Confidence     │                      │
│                  └─────────┬─────────┘                      │
│                            │                                │
│                  ┌─────────▼─────────┐                      │
│                  │  Decision Engine │                      │
│                  │                   │                      │
│                  │ • Weighted        │                      │
│                  │   probabilities   │                      │
│                  │ • Risk assessment │                      │
│                  │ • Action          │                      │
│                  └───────────────────┘                      │
└─────────────────────────────────────────────────────────────┘
           │                              │
           ▼                              ▼
    ┌─────────────┐              ┌─────────────┐
    │  Human UI   │              │  Agent API  │
    │  (Pages)    │              │  (Actions)  │
    └─────────────┘              └─────────────┘
```

---

## Phase 1: Data Collection Enhancement

### 1.1 Enhance SentimentAnalysisService
**File:** `backend/src/services/SentimentAnalysisService.ts`

**Add:**
- Token mention extraction with context
- Sentiment score per token mention
- Frequency tracking per token
- Timestamp tracking (first/last mention)

**New Interface:**
```typescript
interface TokenMention {
    tokenSymbol: string;
    tokenAddress?: string; // If we can resolve it
    count: number;
    contexts: string[]; // What they said about it
    sentiment: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
    firstMentioned: string;
    lastMentioned: string;
    averageSentimentScore: number; // 0-1
}

// Add to UserSentimentInsights
tokenMentions: Record<string, TokenMention>;
```

**Implementation:**
- Parse casts for token symbols/addresses
- Use LLM to extract sentiment per mention
- Track over time

---

### 1.2 Enhance BaseMonitoringService
**File:** `backend/src/services/evm/BaseMonitoringService.ts`

**Add:**
- Token address extraction from transactions
- Token symbol resolution (via contract calls or cache)
- Trade classification (BUY/SELL)
- Volume tracking per token

**New Interface:**
```typescript
interface TokenTrade {
    tokenAddress: string;
    tokenSymbol: string;
    action: 'BUY' | 'SELL';
    amount: string; // Raw amount
    amountUSD: number; // USD value
    timestamp: number;
    txHash: string;
    user: string; // Which tracked user
}

// Store per user
userTokenTrades: Record<string, TokenTrade[]>;
```

**Implementation:**
- Parse swap transactions
- Identify token addresses from DEX swaps
- Calculate USD value
- Store with user association

---

### 1.3 Enhance BabylonIntegration
**File:** `backend/src/services/BabylonIntegration.ts`

**Add:**
- Token extraction from market questions
- Market-to-token mapping
- Historical prediction accuracy per token

**New Interface:**
```typescript
interface MarketTokenMapping {
    marketId: string;
    tokenAddress?: string;
    tokenSymbol?: string;
    extractedFrom: string; // The question text
    confidence: number; // How sure we are this is the right token
}

// Store mapping
marketTokenMap: Record<string, MarketTokenMapping>;
```

**Implementation:**
- Use LLM to extract tokens from market questions
- "Will DEGEN hit $0.10?" → "DEGEN"
- Cache mappings for performance

---

## Phase 2: Create Correlation Engine

### 2.1 Create CopyTradeOpportunityEngine
**File:** `backend/src/services/CopyTradeOpportunityEngine.ts` (NEW)

**Purpose:** Correlate sentiment + trading activity + prediction markets

**Key Methods:**
```typescript
class CopyTradeOpportunityEngine {
    // Get unified intelligence for a token
    async getTokenIntelligence(tokenAddress: string): Promise<TokenIntelligence>

    // Get intelligence for a prediction market
    async getMarketIntelligence(marketId: string): Promise<MarketIntelligence>

    // Get opportunities (tokens with high correlation)
    async getTopOpportunities(limit: number): Promise<CopyTradeOpportunity[]>

    // Score a specific opportunity
    async scoreOpportunity(tokenAddress: string): Promise<OpportunityScore>
}
```

**TokenIntelligence Interface:**
```typescript
interface TokenIntelligence {
    tokenAddress: string;
    tokenSymbol: string;

    // Sentiment signals
    sentimentSignals: {
        users: string[]; // Who mentions it
        averageSentiment: number; // 0-1
        mentionFrequency: number; // Total mentions
        bullishRatio: number; // % of mentions that are bullish
        recentTrend: 'INCREASING' | 'DECREASING' | 'STABLE';
    };

    // Trading signals
    tradingSignals: {
        users: string[]; // Who trades it
        recentBuyVolume: number; // Last 24h
        recentSellVolume: number; // Last 24h
        netFlow: number; // Buy - Sell
        tradeFrequency: number; // Trades per day
        averageTradeSize: number;
    };

    // Prediction market signals
    marketSignals: {
        markets: string[]; // Market IDs related to this token
        averageMarketPrice: number; // Average probability across markets
        marketVolume: number; // Total volume in markets
        marketConfidence: number; // How much the market believes
        priceTrend: 'INCREASING' | 'DECREASING' | 'STABLE';
    };

    // Correlation analysis
    correlation: {
        sentimentTradingCorrelation: number; // Do talkers also trade?
        sentimentMarketCorrelation: number; // Do talkers align with market?
        tradingMarketCorrelation: number; // Do traders align with market?
        overallAlignment: number; // 0-100, how aligned are all signals
    };

    // Final recommendation
    recommendation: 'STRONG_BUY' | 'BUY' | 'WATCH' | 'AVOID' | 'SELL';
    confidenceScore: number; // 0-100
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
    reasoning: string;
}
```

---

## Phase 3: Integrate into Agent Decision Making

### 3.1 Enhance AgentTrader.calculateProbability()
**File:** `backend/src/services/AgentTrader.ts`

**Current:** Mocked, returns fixed probabilities

**Enhanced:**
```typescript
async calculateProbability(
    market: Market,
    intelligence?: TokenIntelligence
): Promise<number[]> {

    // Base probability from technical analysis
    let baseProb = await this.technicalAnalysis(market);

    // If we have intelligence data, adjust
    if (intelligence) {
        // Sentiment adjustment (0-30% weight)
        const sentimentWeight = 0.3;
        const sentimentAdjustment =
            (intelligence.sentimentSignals.averageSentiment - 0.5) * sentimentWeight;

        // Trading activity adjustment (0-25% weight)
        const tradingWeight = 0.25;
        const tradingAdjustment =
            Math.sign(intelligence.tradingSignals.netFlow) *
            Math.min(Math.abs(intelligence.tradingSignals.netFlow) / 100000, 0.25);

        // Prediction market adjustment (0-20% weight)
        const marketWeight = 0.2;
        const marketAdjustment =
            (intelligence.marketSignals.averageMarketPrice - 0.5) * marketWeight;

        // Correlation bonus (0-15% weight)
        // If all signals align, increase confidence
        const correlationWeight = 0.15;
        const correlationBonus =
            (intelligence.correlation.overallAlignment / 100) * correlationWeight;

        // Technical analysis (remaining 10%)
        const technicalWeight = 0.1;
        const technicalAdjustment =
            (baseProb - 0.5) * technicalWeight;

        // Combine
        baseProb = 0.5 +
            sentimentAdjustment +
            tradingAdjustment +
            marketAdjustment +
            correlationBonus +
            technicalAdjustment;

        // Clamp to reasonable bounds
        baseProb = Math.min(0.95, Math.max(0.05, baseProb));

        console.log(`[AgentTrader] Probability breakdown:`, {
            base: baseProb,
            sentiment: sentimentAdjustment,
            trading: tradingAdjustment,
            market: marketAdjustment,
            correlation: correlationBonus,
            final: baseProb
        });
    }

    return [baseProb, 1 - baseProb];
}
```

---

### 3.2 Enhance BabylonIntegration.analyzeMarket()
**File:** `backend/src/services/BabylonIntegration.ts`

**Add intelligence gathering:**
```typescript
async analyzeMarket(market: BabylonMarket): Promise<BabylonPrediction> {
    // ... existing code ...

    // NEW: Get token from market question
    const tokenMapping = await this.extractTokenFromMarket(market);

    // NEW: Get unified intelligence
    let intelligence: TokenIntelligence | null = null;
    if (tokenMapping?.tokenAddress && this.copyTradeEngine) {
        intelligence = await this.copyTradeEngine.getTokenIntelligence(
            tokenMapping.tokenAddress
        );

        console.log(`[BabylonIntegration] Intelligence for ${tokenMapping.tokenSymbol}:`, {
            sentiment: intelligence.sentimentSignals.averageSentiment,
            trading: intelligence.tradingSignals.netFlow,
            market: intelligence.marketSignals.averageMarketPrice,
            alignment: intelligence.correlation.overallAlignment
        });
    }

    // Build enhanced prompt
    let intelligenceContext = '';
    if (intelligence) {
        intelligenceContext = `
UNIFIED INTELLIGENCE FOR ${intelligence.tokenSymbol}:

SENTIMENT (What users SAY):
- ${intelligence.sentimentSignals.users.length} users mention this token
- Average sentiment: ${(intelligence.sentimentSignals.averageSentiment * 100).toFixed(1)}%
- ${intelligence.sentimentSignals.mentionFrequency} total mentions
- Trend: ${intelligence.sentimentSignals.recentTrend}

TRADING (What users DO):
- ${intelligence.tradingSignals.users.length} users actively trading
- Net flow: ${intelligence.tradingSignals.netFlow.toFixed(0)} tokens
- Buy volume: ${intelligence.tradingSignals.recentBuyVolume.toFixed(0)}
- Sell volume: ${intelligence.tradingSignals.recentSellVolume.toFixed(0)}

MARKET (What market thinks):
- ${intelligence.marketSignals.markets.length} related markets
- Average market price: ${(intelligence.marketSignals.averageMarketPrice * 100).toFixed(1)}%
- Market volume: ${intelligence.marketSignals.marketVolume.toFixed(0)}

CORRELATION:
- Sentiment ↔ Trading: ${intelligence.correlation.sentimentTradingCorrelation.toFixed(2)}
- Sentiment ↔ Market: ${intelligence.correlation.sentimentMarketCorrelation.toFixed(2)}
- Trading ↔ Market: ${intelligence.correlation.tradingMarketCorrelation.toFixed(2)}
- Overall Alignment: ${intelligence.correlation.overallAlignment.toFixed(1)}/100

RECOMMENDATION: ${intelligence.recommendation}
CONFIDENCE: ${intelligence.confidenceScore}/100
`;
    }

    // Use intelligence in prompt
    const prompt = `Market: "${market.question}"
Current probability: ${(market.currentPrice * 100).toFixed(1)}%
${intelligenceContext}
Analysis: ${analysis}
...`;

    // Pass intelligence to AgentTrader
    const prediction = await this.agentTrader.evaluateMarket(market, intelligence);

    return prediction;
}
```

---

## Phase 4: Create Unified Intelligence Service

### 4.1 Create IntelligenceService
**File:** `backend/src/services/IntelligenceService.ts` (NEW)

**Purpose:** Single entry point for all intelligence queries

```typescript
class IntelligenceService {
    private sentimentService: SentimentAnalysisService;
    private monitoringService: BaseMonitoringService;
    private babylonIntegration: BabylonIntegration;
    private opportunityEngine: CopyTradeOpportunityEngine;

    // Get everything about a token
    async getTokenIntelligence(tokenAddress: string): Promise<TokenIntelligence>

    // Get everything about a market
    async getMarketIntelligence(marketId: string): Promise<MarketIntelligence>

    // Get top opportunities across all sources
    async getTopOpportunities(options: {
        minConfidence?: number;
        maxRisk?: 'LOW' | 'MEDIUM' | 'HIGH';
        limit?: number;
    }): Promise<CopyTradeOpportunity[]>

    // Get agent decision for a market
    async getAgentDecision(marketId: string): Promise<AgentDecision>
}
```

---

## Phase 5: API Endpoints

### 5.1 New Endpoints
**File:** `backend/src/index.ts`

```typescript
// Get intelligence for a token
app.get('/api/intelligence/token/:address', async (req, res) => {
    const intelligence = await intelligenceService.getTokenIntelligence(req.params.address);
    res.json(intelligence);
});

// Get intelligence for a market
app.get('/api/intelligence/market/:marketId', async (req, res) => {
    const intelligence = await intelligenceService.getMarketIntelligence(req.params.marketId);
    res.json(intelligence);
});

// Get top opportunities
app.get('/api/intelligence/opportunities', async (req, res) => {
    const opportunities = await intelligenceService.getTopOpportunities({
        minConfidence: parseInt(req.query.minConfidence as string) || 70,
        maxRisk: req.query.maxRisk as any || 'HIGH',
        limit: parseInt(req.query.limit as string) || 10
    });
    res.json(opportunities);
});

// Get agent decision for a market
app.get('/api/intelligence/decision/:marketId', async (req, res) => {
    const decision = await intelligenceService.getAgentDecision(req.params.marketId);
    res.json(decision);
});
```

---

## Phase 6: UI Integration

### 6.1 New Intelligence Dashboard
**File:** `src/app/[locale]/copy-trade/intelligence/page.tsx` (NEW)

**Features:**
- Unified view of all intelligence sources
- Token heatmap (sentiment vs trading vs market)
- Opportunity rankings
- Correlation matrix
- Agent decision explanations

### 6.2 Enhance Existing Pages
- Add "View Intelligence" links
- Show intelligence badges on tokens/users
- Display correlation scores

---

## Implementation Order

### Week 1: Data Collection
1. ✅ Enhance SentimentAnalysisService (token mentions)
2. ✅ Enhance BaseMonitoringService (token trades)
3. ✅ Enhance BabylonIntegration (token extraction)

### Week 2: Correlation Engine
4. ✅ Create CopyTradeOpportunityEngine
5. ✅ Implement correlation algorithms
6. ✅ Test with real data

### Week 3: Agent Integration
7. ✅ Enhance AgentTrader.calculateProbability()
8. ✅ Integrate into BabylonIntegration.analyzeMarket()
9. ✅ Test agent decisions

### Week 4: Unified Service & UI
10. ✅ Create IntelligenceService
11. ✅ Add API endpoints
12. ✅ Build intelligence dashboard
13. ✅ Integrate into existing pages

---

## Success Metrics

1. **Agent Win Rate:** Should increase with intelligence integration
2. **Confidence Accuracy:** Agent confidence should correlate with actual outcomes
3. **Signal Quality:** Opportunities with high correlation should perform better
4. **Response Time:** Intelligence queries should be < 2 seconds

---

## Future Enhancements

1. **Machine Learning:** Train model on historical correlation → outcome
2. **Real-time Updates:** WebSocket for live intelligence updates
3. **Multi-chain:** Extend to Solana, other chains
4. **News Integration:** Add news sentiment to intelligence
5. **Social Signals:** Twitter, Discord sentiment

---

## Notes

- **Preserve Existing:** All current pages/features remain unchanged
- **Additive Only:** New services, new endpoints, new pages
- **Backward Compatible:** Old code continues to work
- **Gradual Rollout:** Can enable/disable intelligence features via config

