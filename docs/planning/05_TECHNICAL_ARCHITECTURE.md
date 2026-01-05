# Technical Architecture: System Changes & New Components

## Overview

This document outlines all technical architecture changes needed to support the self-funding AI agent narrative, including new services, components, API endpoints, and frontend updates.

## Current Architecture

### Existing Services
- `AgentTreasury.ts`: Performance tracking
- `AgentSignalService.ts`: Signal broadcasting
- `CopyTradingNetwork.ts`: Copy trading aggregation
- `PatternAnalyzer.ts`: Pattern learning
- `BabylonIntegration.ts`: Babylon.market integration (structure)
- `CopyTrader.ts`: Jupiter swaps
- `AnalysisService.ts`: Market analysis
- `PersonalityService.ts`: Dual-persona decision making

### Existing Frontend
- Dashboard components
- Portfolio tracker
- Token components (staking, governance)
- Wallet integration

## New Components Required

### Backend Services

#### 1. BuybackBurnService
**File**: `backend/src/services/BuybackBurnService.ts`
**Purpose**: Execute buyback and burn operations
**Dependencies**: CopyTrader, AgentTreasury
**Status**: New

#### 2. BurnTracker
**File**: `backend/src/services/BurnTracker.ts`
**Purpose**: Track burn history and statistics
**Dependencies**: None
**Status**: New

#### 3. CompetitionTracker
**File**: `backend/src/services/CompetitionTracker.ts`
**Purpose**: Track agent vs. creator performance on Babylon
**Dependencies**: BabylonIntegration
**Status**: New

#### 4. LeaderboardService
**File**: `backend/src/services/LeaderboardService.ts`
**Purpose**: Manage leaderboard rankings and comparisons
**Dependencies**: CompetitionTracker, BabylonIntegration
**Status**: New

### Frontend Components

#### 1. BurnDashboard
**File**: `src/components/token/BurnDashboard.tsx`
**Purpose**: Display burn statistics and history
**Dependencies**: useTokenBalance, API endpoints
**Status**: New

#### 2. CompetitionLeaderboard
**File**: `src/components/babylon/CompetitionLeaderboard.tsx`
**Purpose**: Show agent vs. creator leaderboard
**Dependencies**: API endpoints
**Status**: New

#### 3. PerformanceComparison
**File**: `src/components/babylon/PerformanceComparison.tsx`
**Purpose**: Head-to-head comparison charts
**Dependencies**: API endpoints, chart library
**Status**: New

#### 4. LivePredictionFeed
**File**: `src/components/babylon/LivePredictionFeed.tsx`
**Purpose**: Real-time prediction stream
**Dependencies**: WebSocket, API endpoints
**Status**: New

## System Architecture Changes

### Data Flow

```mermaid
flowchart TD
    A[Agent Trades] --> B[AgentTreasury]
    B --> C{Profit >= Threshold?}
    C -->|Yes| D[BuybackBurnService]
    C -->|No| E[Accumulate]
    D --> F[Jupiter Swap]
    F --> G[Burn Tokens]
    G --> H[BurnTracker]
    H --> I[Update Supply]
    I --> J[Frontend Dashboard]

    K[Babylon Markets] --> L[BabylonIntegration]
    L --> M[AnalysisService]
    M --> N[PersonalityService]
    N --> O[Generate Prediction]
    O --> P[Submit to Babylon]
    P --> Q[CompetitionTracker]
    Q --> R[LeaderboardService]
    R --> S[Frontend Leaderboard]
```

### Service Dependencies

```
AgentTreasury
├── BuybackBurnService (new)
│   ├── CopyTrader
│   └── BurnTracker (new)
└── Performance Metrics

BabylonIntegration
├── AnalysisService
├── PersonalityService
├── PatternAnalyzer
└── CompetitionTracker (new)
    └── LeaderboardService (new)
```

## API Endpoints

### Buyback & Burn Endpoints

```typescript
// Get burn statistics
GET /api/burns/stats
Response: {
    totalBurned: number;
    totalSolSpent: number;
    burnCount: number;
    recentBurns: BurnEvent[];
}

// Get burn history
GET /api/burns/history?limit=50
Response: {
    events: BurnEvent[];
    total: number;
}

// Get current supply
GET /api/burns/supply
Response: {
    totalSupply: number;
    burned: number;
    circulating: number;
    burnPercentage: number;
}
```

### Competition Endpoints

```typescript
// Get leaderboard
GET /api/babylon/leaderboard?limit=20
Response: {
    entries: LeaderboardEntry[];
    agentRank: number;
    creatorRank: number;
}

// Get agent stats
GET /api/babylon/agent/stats
Response: {
    winRate: number;
    totalPredictions: number;
    totalProfit: number;
    recentPredictions: Prediction[];
}

// Get creator stats
GET /api/babylon/creator/stats
Response: {
    winRate: number;
    totalPredictions: number;
    totalProfit: number;
    recentPredictions: Prediction[];
}

// Get head-to-head
GET /api/babylon/head-to-head
Response: {
    agentWins: number;
    creatorWins: number;
    ties: number;
    profitDifference: number;
    winRateDifference: number;
}
```

### Performance Endpoints

```typescript
// Get agent performance
GET /api/agent/performance
Response: {
    winRate: number;
    totalTrades: number;
    totalProfit: number;
    recentTrades: Trade[];
}

// Get treasury status
GET /api/treasury/status
Response: {
    tokenBalance: number;
    solBalance: number;
    performance: PerformanceMetrics;
    recommendedAllocation: number;
}
```

## Database/Storage Requirements

### Burn History Storage
**Current**: File-based (`data/burn_history.json`)
**Future**: Consider database for scalability
**Schema**:
```typescript
interface BurnRecord {
    id: string;
    timestamp: Date;
    solSpent: number;
    tokensBurned: number;
    transactionSignature: string;
    blockHeight: number;
}
```

### Competition Data Storage
**Current**: In-memory
**Future**: Database for persistence
**Schema**:
```typescript
interface PredictionRecord {
    id: string;
    marketId: string;
    agent: 'FATHOM' | 'CREATOR';
    outcome: 'YES' | 'NO';
    confidence: number;
    amount: number;
    timestamp: Date;
    resolved: boolean;
    wasCorrect?: boolean;
    winnings?: number;
    losses?: number;
}
```

## WebSocket Events

### Burn Events
```typescript
{
    type: 'BURN',
    event: {
        id: string;
        timestamp: Date;
        solSpent: number;
        tokensBurned: number;
        totalBurned: number;
    }
}
```

### Prediction Events
```typescript
{
    type: 'PREDICTION',
    agent: 'FATHOM' | 'CREATOR',
    market: {
        id: string;
        question: string;
    },
    prediction: {
        outcome: 'YES' | 'NO';
        confidence: number;
    }
}
```

### Leaderboard Events
```typescript
{
    type: 'LEADERBOARD_UPDATE',
    agentRank: number;
    creatorRank: number;
    agentWinRate: number;
    creatorWinRate: number;
}
```

## Frontend Updates

### New Pages/Routes

#### 1. Burn Dashboard
**Route**: `/token/burns`
**Component**: `BurnDashboard`
**Features**:
- Total tokens burned
- Burn history chart
- Recent burn events
- Supply reduction visualization

#### 2. Competition Page
**Route**: `/babylon/competition`
**Component**: `CompetitionLeaderboard`
**Features**:
- Leaderboard
- Head-to-head comparison
- Recent predictions
- Performance charts

#### 3. Performance Dashboard
**Route**: `/agent/performance`
**Component**: `AgentPerformance` (enhanced)
**Features**:
- Win rate
- Profit/loss
- Trade history
- Burn statistics

### Enhanced Components

#### 1. Token Dashboard
**Enhancements**:
- Add burn counter
- Show supply reduction
- Display burn rate
- Link to burn history

#### 2. Agent Status
**Enhancements**:
- Real-time burn notifications
- Competition status
- Leaderboard position
- Recent predictions

## Integration Points

### AgentTreasury Integration
```typescript
// Modify recordTradeResult to trigger buyback
async recordTradeResult(profit: number, isWin: boolean): Promise<void> {
    // ... existing code ...

    if (isWin && profit > 0 && this.buybackService) {
        await this.buybackService.recordProfit(profit);
    }
}
```

### BabylonIntegration Integration
```typescript
// Add competition tracking
async submitPrediction(prediction: BabylonPrediction): Promise<string> {
    const predictionId = await this.submitToBabylon(prediction);

    // Track for competition
    if (this.competitionTracker) {
        await this.competitionTracker.recordPrediction('FATHOM', prediction);
    }

    return predictionId;
}
```

## Configuration Updates

### Environment Variables

Add to `backend/.env`:
```bash
# Buyback & Burn
BUYBACK_PERCENTAGE=0.5
BUYBACK_MIN_PROFIT=1.0
BUYBACK_MAX_PER_TX=50.0
BURN_ADDRESS=11111111111111111111111111111111

# Competition
CREATOR_BABYLON_ID=creator_babylon_id
AGENT_BABYLON_ID=fathom_agent_id
LEADERBOARD_UPDATE_INTERVAL=60000
```

## Testing Requirements

### Unit Tests
- BuybackBurnService logic
- BurnTracker functionality
- CompetitionTracker calculations
- LeaderboardService rankings

### Integration Tests
- Buyback execution flow
- Competition tracking
- API endpoints
- WebSocket events

### End-to-End Tests
- Full buyback cycle
- Competition workflow
- Frontend updates
- Real-time notifications

## Deployment Considerations

### Infrastructure
- No new infrastructure required (uses existing)
- May need database upgrade for scale
- WebSocket server already exists

### Monitoring
- Add burn event monitoring
- Track competition metrics
- Monitor API performance
- Alert on failures

### Rollout Strategy
1. Deploy backend services
2. Test with small amounts
3. Enable frontend features
4. Monitor and optimize

## Performance Considerations

### Buyback Execution
- Should not block agent operations
- Async execution
- Error handling
- Retry logic

### Competition Tracking
- Efficient data storage
- Caching for leaderboard
- Real-time updates via WebSocket
- Batch processing where possible

## Security Considerations

### Buyback Security
- Verify swap quotes
- Check slippage limits
- Validate burn address
- Monitor for anomalies

### Competition Security
- Verify prediction submissions
- Validate results
- Prevent manipulation
- Audit trail

## Timeline

- **Week 1**: Backend services (BuybackBurnService, BurnTracker)
- **Week 2**: Competition services (CompetitionTracker, LeaderboardService)
- **Week 3**: API endpoints and WebSocket events
- **Week 4**: Frontend components and integration

## Dependencies

### New Dependencies
- None (uses existing infrastructure)

### Modified Dependencies
- AgentTreasury (add buyback integration)
- BabylonIntegration (add competition tracking)

## Open Questions

1. Should burn history be in database or file? (Proposed: Start with file, migrate if needed)
2. How often to update leaderboard? (Proposed: Real-time via WebSocket)
3. Should predictions be cached? (Proposed: Yes, for performance)
4. How to handle Babylon API rate limits? (Proposed: Implement rate limiting and queuing)

## Next Steps

1. Create BuybackBurnService
2. Create BurnTracker
3. Modify AgentTreasury
4. Create CompetitionTracker
5. Create LeaderboardService
6. Add API endpoints
7. Update frontend components
8. Test and deploy

