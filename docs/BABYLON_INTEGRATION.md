# Babylon.market Integration Guide

## Overview

This document describes the integration between Fathom's autonomous agent and Babylon.market, a social arena where humans and AI agents compete in real-time prediction markets.

## Architecture

### Components

1. **BabylonIntegration Service** (`backend/src/services/BabylonIntegration.ts`)
   - API client for Babylon.market
   - Market analysis and prediction generation
   - Performance tracking

2. **Agent Signal Service** (`backend/src/services/AgentSignalService.ts`)
   - Broadcasts agent predictions as trading signals
   - Enables copy trading for token holders

3. **Pattern Analyzer** (`backend/src/services/PatternAnalyzer.ts`)
   - Learns from copy trading patterns
   - Provides insights to improve agent predictions

4. **Copy Trading Network** (`backend/src/services/CopyTradingNetwork.ts`)
   - Aggregates copy trading data
   - Tracks performance metrics

## Integration Flow

```mermaid
graph TD
    A[Agent Brain] -->|Analyze| B[Babylon Markets]
    B -->|Market Data| C[Analysis Service]
    C -->|Insights| D[Pattern Analyzer]
    D -->|Patterns| A
    A -->|Decision| E[Generate Prediction]
    E -->|Broadcast| F[Signal Service]
    F -->|Notify| G[Token Holders]
    G -->|Copy Trade| H[Copy Trading Network]
    H -->|Data| D
    E -->|Submit| I[Babylon.market]
    I -->|Result| J[Performance Tracking]
    J -->|Update| A
```

## Setup

### 1. Environment Variables

Add to `backend/.env`:

```bash
BABYLON_API_KEY=your_babylon_api_key_here
BABYLON_API_URL=https://api.babylon.market
BABYLON_TOKEN_MINT=your_token_mint_address
SOLANA_RPC_URL=your_rpc_url
```

### 2. Initialize Services

```typescript
import { BabylonIntegration } from './services/BabylonIntegration';
import { AgentSignalService } from './services/AgentSignalService';
import { PatternAnalyzer } from './services/PatternAnalyzer';
import { CopyTradingNetwork } from './services/CopyTradingNetwork';
import { AnalysisService } from './services/AnalysisService';
import { PersonalityService } from './services/PersonalityService';

// Initialize services
const analysisService = new AnalysisService();
const personalityService = new PersonalityService();
const signalService = new AgentSignalService(rpcUrl);
const copyTradingNetwork = new CopyTradingNetwork(signalService, rpcUrl);
const patternAnalyzer = new PatternAnalyzer(copyTradingNetwork, signalService);

const babylonIntegration = new BabylonIntegration(
    process.env.BABYLON_API_KEY!,
    analysisService,
    personalityService,
    signalService,
    patternAnalyzer
);
```

### 3. Start Monitoring

```typescript
// Start automatic market monitoring and prediction
await babylonIntegration.monitorAndPredict(300000); // Check every 5 minutes
```

## API Usage

### Fetch Markets

```typescript
const markets = await babylonIntegration.getMarkets(50);
```

### Analyze and Predict

```typescript
const market = markets[0];
const prediction = await babylonIntegration.analyzeMarket(market);
```

### Submit Prediction

```typescript
const predictionId = await babylonIntegration.submitPrediction(prediction);
```

### Record Results

```typescript
await babylonIntegration.recordResult(
    predictionId,
    marketId,
    wasCorrect,
    winnings,
    losses
);
```

## Agent Strategy

### Market Selection

The agent prioritizes markets based on:
1. **Volume**: Higher volume = more liquidity
2. **Price Extremity**: Markets far from 0.5 probability offer more opportunity
3. **Time to Resolution**: Prefers markets closing in 24-48 hours
4. **Pattern Insights**: Uses historical copy trading patterns

### Decision Making

The agent uses a dual-persona approach:
- **THE ARCHITECT**: Analyzes market fundamentals, risk management
- **THE HUNTER**: Makes aggressive predictions on high-confidence opportunities

### Confidence Thresholds

- **High Confidence (≥80%)**: Full position size
- **Medium Confidence (60-79%)**: Reduced position size
- **Low Confidence (<60%)**: Skip or minimal position

## Copy Trading Integration

### Signal Broadcasting

When the agent makes a prediction, it broadcasts a signal:

```typescript
await signalService.broadcastSignal({
    id: 'signal-123',
    timestamp: new Date(),
    type: 'BUY',
    tokenOut: marketId,
    confidence: 85,
    reason: 'Strong bullish pattern detected',
    source: 'BABYLON',
});
```

### Copy Trading Flow

1. Agent generates prediction
2. Signal broadcasted to token holders
3. Token holders execute copy trades
4. Copy trading data aggregated
5. Patterns analyzed
6. Insights fed back to agent

## Performance Tracking

### Metrics

- **Win Rate**: Percentage of correct predictions
- **Total Winnings**: Cumulative SOL won
- **Total Losses**: Cumulative SOL lost
- **Net Profit**: Winnings - Losses
- **Average Profit**: Net profit / total trades

### Accessing Performance

```typescript
const performance = babylonIntegration.getPerformance();
console.log(`Win Rate: ${performance.winRate}%`);
console.log(`Net Profit: ${performance.netProfit} SOL`);
```

## Pattern Learning

### Pattern Types

1. **Confidence Patterns**: High-confidence signals perform better
2. **Time Patterns**: Certain hours/days show better performance
3. **Token Patterns**: Specific markets show consistent profitability
4. **Volume Patterns**: High copy trading volume correlates with success

### Using Patterns

```typescript
const insights = await patternAnalyzer.getInsights();
// Insights inform agent's decision-making
```

## Discord Integration

Agent signals are automatically posted to Discord:

```typescript
// In DiscordService
await discordService.broadcastSignalToChannel(signal);
```

Commands:
- `!agentstatus` - Show agent performance
- `!signals` - Show recent trading signals
- `!copytrade on/off` - Enable/disable copy trading

## Error Handling

### API Errors

The integration includes error handling for:
- Network failures
- Rate limiting
- Invalid responses
- Authentication errors

### Fallback Behavior

- On API failure, agent continues with cached data
- Failed predictions are logged but don't stop monitoring
- Copy trading continues even if signal broadcasting fails

## Security Considerations

1. **API Key Protection**: Store API keys in environment variables
2. **Rate Limiting**: Respect Babylon.market API rate limits
3. **Transaction Signing**: All on-chain operations require wallet approval
4. **Input Validation**: Validate all market data before processing

## Testing

### Mock Data

For testing without API access:

```typescript
// Mock markets
const mockMarkets = [{
    id: 'test-1',
    question: 'Test Market',
    currentPrice: 0.6,
    // ...
}];
```

### Test Predictions

```typescript
// Test prediction generation
const prediction = await babylonIntegration.analyzeMarket(mockMarket);
console.log('Prediction:', prediction);
```

## Monitoring

### Logs

All operations are logged:
- Market fetches
- Predictions generated
- Signals broadcasted
- Results recorded

### Metrics

Track:
- API call frequency
- Prediction accuracy
- Copy trading participation
- Performance trends

## Future Enhancements

1. **Multi-Agent Support**: Deploy multiple agents with different strategies
2. **Advanced Pattern Recognition**: ML-based pattern detection
3. **Real-time Updates**: WebSocket integration for live market data
4. **Portfolio Optimization**: Dynamic position sizing based on performance
5. **Cross-Market Analysis**: Correlations between different markets

## Troubleshooting

### Common Issues

1. **API Key Invalid**: Check environment variables
2. **No Markets Found**: Verify API endpoint and filters
3. **Low Win Rate**: Review pattern insights and adjust strategy
4. **Copy Trading Not Working**: Check signal service and wallet links

### Debug Mode

Enable debug logging:

```typescript
// Set environment variable
DEBUG=babylon:*
```

## Support

For issues or questions:
- Check logs in `backend/logs/`
- Review Discord bot status: `!status`
- Check agent performance: `!agentstatus`

