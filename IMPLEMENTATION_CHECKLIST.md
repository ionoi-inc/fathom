# Intelligence Integration Implementation Checklist

## Quick Reference: What We're Building

**Goal:** Agent considers Sentiment + Copy Trading + Prediction Markets in one unified decision

---

## Phase 1: Data Collection ✅ (Foundation)

### 1.1 SentimentAnalysisService Enhancement
- [ ] Add `tokenMentions` field to `UserSentimentInsights`
- [ ] Extract token symbols/addresses from cast text
- [ ] Calculate sentiment per token mention
- [ ] Track mention frequency and timestamps
- [ ] Store in JSON files alongside existing insights

**Files to modify:**
- `backend/src/services/SentimentAnalysisService.ts`

---

### 1.2 BaseMonitoringService Enhancement
- [ ] Parse token addresses from swap transactions
- [ ] Resolve token symbols (cache or contract calls)
- [ ] Classify trades as BUY/SELL
- [ ] Calculate USD values
- [ ] Store trades per user

**Files to modify:**
- `backend/src/services/evm/BaseMonitoringService.ts`

---

### 1.3 BabylonIntegration Enhancement
- [ ] Extract tokens from market questions using LLM
- [ ] Create market-to-token mapping
- [ ] Cache mappings for performance

**Files to modify:**
- `backend/src/services/BabylonIntegration.ts`

---

## Phase 2: Correlation Engine 🧠 (Core Logic)

### 2.1 Create CopyTradeOpportunityEngine
- [ ] Create new service file
- [ ] Implement `getTokenIntelligence()` method
- [ ] Implement `getMarketIntelligence()` method
- [ ] Implement correlation algorithms
- [ ] Calculate alignment scores

**Files to create:**
- `backend/src/services/CopyTradeOpportunityEngine.ts`

**Key Methods:**
```typescript
getTokenIntelligence(tokenAddress) → TokenIntelligence
getMarketIntelligence(marketId) → MarketIntelligence
getTopOpportunities() → CopyTradeOpportunity[]
scoreOpportunity(tokenAddress) → OpportunityScore
```

---

## Phase 3: Agent Integration 🤖 (Decision Making)

### 3.1 Enhance AgentTrader
- [ ] Replace mocked `calculateProbability()` with real logic
- [ ] Accept `TokenIntelligence` parameter
- [ ] Weight sentiment (30%), trading (25%), market (20%), correlation (15%), technical (10%)
- [ ] Add detailed logging

**Files to modify:**
- `backend/src/services/AgentTrader.ts`

---

### 3.2 Enhance BabylonIntegration
- [ ] Call `CopyTradeOpportunityEngine` in `analyzeMarket()`
- [ ] Pass intelligence to `AgentTrader`
- [ ] Include intelligence in LLM prompt
- [ ] Log intelligence scores

**Files to modify:**
- `backend/src/services/BabylonIntegration.ts`

---

## Phase 4: Unified Service 🎯 (Single Entry Point)

### 4.1 Create IntelligenceService
- [ ] Create new service file
- [ ] Aggregate all intelligence sources
- [ ] Provide unified API

**Files to create:**
- `backend/src/services/IntelligenceService.ts`

---

## Phase 5: API Endpoints 🌐 (Expose to Frontend)

### 5.1 Add Intelligence Endpoints
- [ ] `GET /api/intelligence/token/:address`
- [ ] `GET /api/intelligence/market/:marketId`
- [ ] `GET /api/intelligence/opportunities`
- [ ] `GET /api/intelligence/decision/:marketId`

**Files to modify:**
- `backend/src/index.ts`

---

## Phase 6: UI Integration 🎨 (Visualization)

### 6.1 Create Intelligence Dashboard
- [ ] Create new page component
- [ ] Display token heatmap
- [ ] Show opportunity rankings
- [ ] Display correlation matrix
- [ ] Show agent decision explanations

**Files to create:**
- `src/app/[locale]/copy-trade/intelligence/page.tsx`

### 6.2 Enhance Existing Pages
- [ ] Add "View Intelligence" links
- [ ] Show intelligence badges
- [ ] Display correlation scores

**Files to modify:**
- `src/app/[locale]/copy-trade/page.tsx`
- `src/app/[locale]/copy-trade/sentiment/page.tsx`

---

## Testing Checklist

### Unit Tests
- [ ] Test token extraction from casts
- [ ] Test trade parsing from transactions
- [ ] Test correlation calculations
- [ ] Test probability calculations

### Integration Tests
- [ ] Test full intelligence flow for a token
- [ ] Test agent decision with intelligence
- [ ] Test API endpoints
- [ ] Test UI components

### Performance Tests
- [ ] Intelligence queries < 2 seconds
- [ ] No memory leaks
- [ ] Efficient caching

---

## Success Criteria

✅ Agent win rate increases
✅ Agent confidence correlates with outcomes
✅ High-correlation opportunities perform better
✅ All existing features still work
✅ No breaking changes

---

## Quick Start: First Implementation

**Start with Phase 1.1** - Enhance SentimentAnalysisService to extract token mentions. This is the foundation everything else builds on.

**Then Phase 2.1** - Create the correlation engine. This is where the magic happens.

**Then Phase 3.1** - Integrate into agent. This makes it actually useful.

Everything else can follow incrementally.

