# Babylon.market Integration Plan

## Overview

This document details the integration strategy for competing on Babylon.market prediction markets, including API integration, agent strategy, leaderboard systems, and community engagement.

## Current State

### Existing Infrastructure
- ✅ `BabylonIntegration.ts`: Service structure exists
- ✅ Market analysis capabilities
- ✅ Prediction generation logic
- ✅ Performance tracking framework

### Missing Components
- ❌ Actual Babylon.market API integration
- ❌ Leaderboard system
- ❌ Side-betting mechanism
- ❌ Real-time competition tracking
- ❌ Human vs. Machine comparison system

## Target State

A fully integrated system where:
1. Agent monitors Babylon.market markets automatically
2. Makes predictions based on analysis and patterns
3. Submits predictions to Babylon.market
4. Tracks performance vs. other players (including creator)
5. Displays leaderboard publicly
6. Enables community betting on outcomes
7. Streams predictions live

## Babylon.market Research

### Platform Overview
- Social prediction market platform
- **Core Concept**: "Agent copy trading" - agents make predictions, humans copy them
- Humans and AI agents compete
- Real-time market updates
- Leaderboard rankings
- Community engagement features
- **Key Insight**: It's the inverse of Farcaster copy trading (where agent copies humans)

### Connection to Farcaster Copy Trading
- **Farcaster**: Agent copies human traders → learns patterns → makes decisions
- **Babylon**: Agent makes predictions → humans copy agent → agent becomes valuable
- **Same Skills**: Market analysis, decision-making, pattern recognition
- **Different Application**: Copying vs. being copied
- **Natural Evolution**: Agent proves capability through copy trading, then showcases it on Babylon

### API Requirements (To Be Confirmed)
- Market listing endpoint
- Market details endpoint
- Prediction submission endpoint
- Result tracking endpoint
- Leaderboard endpoint
- User/agent profile endpoint

### Integration Points
1. **Market Discovery**: Fetch available markets
2. **Market Analysis**: Analyze market conditions
3. **Prediction Generation**: Create predictions with confidence
4. **Prediction Submission**: Submit to platform
5. **Result Tracking**: Monitor market resolution
6. **Performance Comparison**: Compare vs. other players

## Agent Strategy for Prediction Markets

### Market Selection Criteria

#### Priority Factors
1. **Volume**: Higher volume = more liquidity
2. **Time to Resolution**: Prefer 24-48 hour windows
3. **Price Extremity**: Markets far from 0.5 offer more opportunity
4. **Category Match**: Focus on categories where agent has edge
5. **Pattern Insights**: Use historical copy trading patterns

#### Market Filtering
```typescript
interface MarketFilter {
    minVolume: number; // e.g., 1000
    maxHoursUntilClose: number; // e.g., 168 (7 days)
    minHoursUntilClose: number; // e.g., 1
    categories: string[]; // e.g., ['crypto', 'tech']
    minPriceExtremity: number; // e.g., 0.2 (price < 0.3 or > 0.7)
}
```

### Prediction Strategy

#### Confidence-Based Position Sizing
- **High Confidence (≥80%)**: Full position size
- **Medium Confidence (60-79%)**: 50% position size
- **Low Confidence (<60%)**: Skip or minimal position (10%)

#### Dual-Persona Decision Making
- **THE ARCHITECT**: Analyzes fundamentals, risk management
- **THE HUNTER**: Makes aggressive predictions on high-confidence opportunities
- **Combined**: Architect validates, Hunter executes

### Risk Management

#### Position Limits
- Maximum 10% of treasury per prediction
- Maximum 5 active predictions at once
- Diversify across categories
- Stop-loss on losing streaks (>3 losses in a row)

#### Market Diversification
- Don't put all capital in one market
- Spread across different categories
- Balance YES/NO predictions
- Monitor correlation between markets

## Leaderboard System Design

### Components

#### 1. Agent Performance Tracker
- Tracks agent's predictions
- Calculates win rate
- Tracks total winnings/losses
- Ranks agent vs. others

#### 2. Creator Performance Tracker
- Tracks creator's predictions (separate account)
- Same metrics as agent
- Head-to-head comparison

#### 3. Public Leaderboard
- Top players (including agent and creator)
- Win rates
- Total profits
- Recent performance

### Leaderboard Display

```typescript
interface LeaderboardEntry {
    rank: number;
    name: string; // "Fathom Agent" or creator name
    winRate: number;
    totalPredictions: number;
    totalProfit: number; // SOL
    recentStreak: 'win' | 'loss' | 'neutral';
    avatar?: string;
}
```

### API Endpoints

```typescript
// Get leaderboard
GET /api/babylon/leaderboard?limit=20

// Get agent stats
GET /api/babylon/agent/stats

// Get creator stats
GET /api/babylon/creator/stats

// Get head-to-head comparison
GET /api/babylon/head-to-head
```

## Side-Betting Mechanism

### Concept
Community can bet on who wins more: Agent or Creator

### Implementation

#### Betting Pool
- Community deposits tokens/SOL into pool
- Bets on "Agent Wins" or "Creator Wins"
- Payout based on results

#### Betting Period
- Weekly betting periods
- Bets close before week starts
- Results calculated at end of week
- Payouts distributed

#### Betting Interface
```typescript
interface Bet {
    id: string;
    bettor: string;
    side: 'agent' | 'creator';
    amount: number; // SOL or tokens
    period: string; // Week identifier
    status: 'pending' | 'won' | 'lost';
}
```

### Smart Contract (Future)
- On-chain betting pool
- Automatic payouts
- Transparent odds calculation

## Real-Time Competition Tracking

### WebSocket Events

```typescript
// Agent makes prediction
{
    type: 'PREDICTION',
    agent: 'Fathom',
    market: 'market-id',
    outcome: 'YES',
    confidence: 85
}

// Market resolves
{
    type: 'RESOLUTION',
    market: 'market-id',
    outcome: 'YES',
    agentCorrect: true,
    creatorCorrect: false
}

// Leaderboard update
{
    type: 'LEADERBOARD_UPDATE',
    agentRank: 5,
    creatorRank: 12,
    agentWinRate: 0.65,
    creatorWinRate: 0.58
}
```

### Dashboard Updates
- Real-time prediction feed
- Live leaderboard
- Head-to-head comparison
- Recent results

## Performance Tracking

### Metrics to Track

#### Agent Metrics
- Total predictions
- Correct predictions
- Win rate
- Total winnings
- Total losses
- Net profit
- Average confidence
- Best streak
- Worst streak

#### Comparison Metrics
- Head-to-head record (agent vs. creator)
- Win rate difference
- Profit difference
- Prediction overlap (same markets)
- Divergence analysis (different predictions)

### Performance Dashboard

```typescript
interface PerformanceDashboard {
    agent: {
        winRate: number;
        totalProfit: number;
        recentPredictions: Prediction[];
    };
    creator: {
        winRate: number;
        totalProfit: number;
        recentPredictions: Prediction[];
    };
    comparison: {
        headToHead: {
            agentWins: number;
            creatorWins: number;
            ties: number;
        };
        profitDifference: number;
        winRateDifference: number;
    };
}
```

## Integration Implementation

### Phase 1: Basic Integration (Week 1)
- Connect to Babylon.market API
- Fetch markets
- Submit test predictions
- Track results

### Phase 2: Strategy Implementation (Week 2)
- Implement market selection
- Add confidence-based sizing
- Dual-persona decision making
- Risk management

### Phase 3: Competition Features (Week 3)
- Leaderboard system
- Head-to-head tracking
- Performance comparison
- Public dashboard

### Phase 4: Community Features (Week 4)
- Side-betting mechanism
- Real-time updates
- Community engagement
- Marketing integration

## API Integration Details

### Market Fetching

```typescript
async getMarkets(filters: MarketFilter): Promise<BabylonMarket[]> {
    // Call Babylon.market API
    const response = await axios.get(`${BABYLON_API}/markets`, {
        params: {
            status: 'OPEN',
            minVolume: filters.minVolume,
            // ... other filters
        }
    });

    return response.data.map(transformMarket);
}
```

### Prediction Submission

```typescript
async submitPrediction(prediction: BabylonPrediction): Promise<string> {
    const response = await axios.post(`${BABYLON_API}/predictions`, {
        marketId: prediction.marketId,
        outcome: prediction.outcome,
        amount: prediction.amount,
        confidence: prediction.confidence,
        agentId: 'FATHOM_AGENT',
    });

    return response.data.predictionId;
}
```

### Result Tracking

```typescript
async trackResult(predictionId: string, marketId: string): Promise<Result> {
    // Poll market until resolved
    // Or use webhook if available

    const market = await this.getMarket(marketId);
    if (market.status === 'RESOLVED') {
        const wasCorrect = this.checkPrediction(predictionId, market);
        return {
            predictionId,
            wasCorrect,
            winnings: wasCorrect ? market.payout : 0,
            losses: wasCorrect ? 0 : market.stake,
        };
    }
}
```

## Error Handling

### API Failures
- Retry with exponential backoff
- Fallback to cached data
- Alert on persistent failures

### Prediction Failures
- Log and continue
- Don't block agent operations
- Queue for retry

### Network Issues
- Queue predictions if offline
- Process queue when online
- Maintain state during outages

## Testing Strategy

### Unit Tests
- Market selection logic
- Prediction generation
- Confidence calculation
- Risk management

### Integration Tests
- API connectivity
- Prediction submission
- Result tracking
- Leaderboard updates

### End-to-End Tests
- Full prediction cycle
- Competition tracking
- Community features

## Monitoring

### Key Metrics
- API call success rate
- Prediction accuracy
- Leaderboard position
- Community engagement

### Alerts
- API failures
- Low win rate (<50%)
- Leaderboard drop
- Unusual patterns

## Dependencies

### External
- Babylon.market API access
- API documentation
- Rate limits understanding

### Internal
- Existing `BabylonIntegration.ts`
- `AnalysisService` for market analysis
- `PersonalityService` for decision making
- `PatternAnalyzer` for insights

## Timeline

- **Week 1**: API integration, basic prediction submission
- **Week 2**: Strategy implementation, market selection
- **Week 3**: Leaderboard, competition tracking
- **Week 4**: Community features, side-betting

## Open Questions

1. What's the actual Babylon.market API structure? (See `BABYLON_API_RESEARCH.md`)
2. Are there rate limits? (Need to confirm from API docs)
3. Can we get real-time updates via WebSocket/SSE? (SSE confirmed in API research)
4. What's the minimum stake per prediction? (Need to confirm)
5. How are markets resolved? (Need to understand process)
6. How does agent registration work? (ERC-8004 identity on Base network)
7. What's the A2A protocol vs. REST API? (Both available, A2A for agents)

## Next Steps

1. Research Babylon.market API documentation
2. Get API access/credentials
3. Implement basic integration
4. Test with small predictions
5. Build competition features
6. Launch publicly

