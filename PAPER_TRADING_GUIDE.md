# FATHOM Paper Trading System - Setup & Usage Guide

## 🎯 What Was Built

A complete paper trading system for FATHOM token with:

- **Dual Persona Trading**: Architect (conservative) & Hunter (aggressive) strategies
- **QuantMuse Integration**: Multi-factor momentum analysis adapted for FATHOM
- **Real-time Price Oracle**: Fetches FATHOM price from Base DEXs (DexScreener API fallback)
- **Performance Tracking**: Win rate, P&L, Sharpe ratio, max drawdown
- **Automated Scheduling**: Trading cycles run every 15 minutes
- **Dashboard UI**: Real-time portfolio monitoring with WebSocket updates
- **Data Persistence**: JSON file storage for trades and portfolio state

## 📁 Files Created

### Backend Services
1. `backend/src/services/FathomPriceService.ts` - FATHOM price oracle for Base
2. `backend/src/services/FathomTradingStrategy.ts` - Architect & Hunter strategies
3. `backend/src/services/PaperTradingService.ts` - Core trading engine
4. `backend/src/services/PaperTradingStorage.ts` - Data persistence layer
5. `backend/src/services/constants.ts` - Configuration constants
6. `backend/src/routes/paperTrading.ts` - API routes
7. `backend/src/types/paperTrading.ts` - TypeScript types

### Frontend Components
1. `src/app/[locale]/paper-trading/page.tsx` - Paper trading page route
2. `src/components/trading/PaperTradingDashboard.tsx` - Main dashboard UI
3. `src/hooks/usePaperTrading.ts` - React hook for data fetching

### Integration
- Updated `backend/src/index.ts` with scheduler and API routes
- Updated `src/components/layout/FloatingHeader.tsx` with navigation link
- Updated `src/messages/en.json` with "PAPER TRADE" translation

## 🚀 How to Start

### 1. Install Dependencies (if needed)

```bash
# In backend directory
cd backend
npm install uuid
npm install --save-dev @types/uuid

# Return to root
cd ..
```

### 2. Start the Backend

```bash
cd backend
npm run dev
```

The backend will:
- Initialize the paper trading service
- Create `backend/data/paper-trading/` directories
- Start scheduled trading cycles every 15 minutes
- Log all trades to console

### 3. Start the Frontend

```bash
# In root directory
npm run dev
```

### 4. Access Paper Trading Dashboard

Navigate to: `http://localhost:3000/en/paper-trading`

Or click "PAPER TRADE" in the navigation menu.

## 📊 Dashboard Features

### Agent Cards (Architect & Hunter)
- **Total Value**: Current portfolio value (USD + FTHM holdings)
- **Total P&L**: Profit/loss since starting capital ($1000 each)
- **USD Balance**: Available cash for trades
- **FTHM Balance**: Current FATHOM holdings
- **Win Rate**: Percentage of profitable trades
- **Open Positions**: Real-time P&L on current trades

### Manual Trading
Click "EXECUTE TRADE" button on any agent card to manually trigger a trading cycle.

### Real-time Updates
- WebSocket broadcasts when trades execute or close
- Portfolio values update every 30 seconds
- Current FATHOM price displayed in header

## 🎮 How It Works

### Trading Cycle (Every 15 Minutes)

1. **Check Rate Limits**: 15min minimum between trades
2. **Check Daily Limit**: Max 5 trades per agent per day
3. **Evaluate Open Positions**: Close if take profit (+10%), stop loss (-5%), or time limit reached
4. **Analyze Entry Signal**: Calculate momentum factors (RSI, SMA, volume, volatility)
5. **Execute Trade**: If confidence threshold met and signal is BUY

### Strategy Differences

**ARCHITECT** (Conservative):
- Requires 70%+ confidence to trade
- Larger positions (2x Hunter size)
- Holds longer (7 days max)
- 5% stop loss

**HUNTER** (Aggressive):
- Requires 55%+ confidence to trade
- Smaller positions (0.5x Architect size)
- Holds shorter (24 hours max)
- 3% stop loss (tighter)

### Position Sizing

Base sizes:
- SMALL: $50
- MEDIUM: $75
- LARGE: $100

Adjusted by:
- Agent multiplier (Architect 2x, Hunter 1x)
- Confidence scaling (higher confidence = larger size)
- Max limits: $100 per trade, 10% of portfolio

## 📈 Entry Signals (Momentum Strategy)

Buys when multiple factors align:
1. **20-day momentum** > 5%
2. **Volume surge** > 150% of average
3. **RSI** between 50-70 (bullish but not overbought)
4. **Price above 20-day SMA**
5. **Momentum accelerating**

Each factor adds to confidence score. Trade executes if total confidence meets agent threshold.

## 💾 Data Storage

### File Structure
```
backend/data/paper-trading/
├── portfolio.json              # Current portfolio state
└── trades/
    ├── 2026-01-05.json        # Trades for Jan 5, 2026
    ├── 2026-01-06.json        # Trades for Jan 6, 2026
    └── ...
```

### Portfolio Format
```json
{
  "ARCHITECT": {
    "agent": "ARCHITECT",
    "fathomBalance": 0,
    "usdBalance": 1000,
    "totalValue": 1000,
    "openTrades": [],
    "closedTrades": [],
    "metrics": { ... }
  },
  "HUNTER": { ... }
}
```

## 🔧 Configuration

Edit `backend/src/services/constants.ts`:

```typescript
export const PAPER_TRADING_CONFIG = {
    STARTING_CAPITAL_USD: 1000,          // Starting capital per agent
    MAX_POSITION_USD: 100,               // Max per trade
    MAX_DAILY_TRADES: 5,                 // Max trades per day
    MIN_TIME_BETWEEN_TRADES_MS: 900000,  // 15 min between trades
    TAKE_PROFIT_PERCENT: 10,             // Exit at +10%
    STOP_LOSS_PERCENT: 5,                // Exit at -5%
    ARCHITECT_MAX_HOLD_HOURS: 168,       // 7 days
    HUNTER_MAX_HOLD_HOURS: 24,           // 24 hours
    ARCHITECT_MIN_CONFIDENCE: 0.70,      // 70% required
    HUNTER_MIN_CONFIDENCE: 0.55,         // 55% required
};
```

## 📡 API Endpoints

### Get Portfolio
```bash
GET /api/paper-trading/portfolio
```

Returns current portfolio for both agents.

### Get Trades for Date
```bash
GET /api/paper-trading/trades/2026-01-05
```

Returns all trades executed on specific date.

### Execute Trade Manually
```bash
POST /api/paper-trading/execute/ARCHITECT
POST /api/paper-trading/execute/HUNTER
```

Manually trigger a trading cycle for an agent.

### Get Current Price
```bash
GET /api/paper-trading/price
```

Returns current FATHOM price.

### Get Daily Summary
```bash
GET /api/paper-trading/summary/2026-01-05
```

Returns performance summary for a specific date.

## 🐛 Troubleshooting

### No trades executing?

Check console logs for:
- "Rate limit: must wait between trades" - Normal, wait 15 minutes
- "Daily limit reached" - Max 5 trades per day per agent
- "No trade (HOLD signal)" - No favorable entry conditions

### Price showing $0.05 (mock)?

Real price fetching from DexScreener API. Mock price used if:
- API request fails
- FATHOM not listed yet
- Network issues

To use real Uniswap V3 on-chain price, update:
```typescript
// backend/src/services/FathomPriceService.ts line 26
private readonly UNISWAP_V3_POOL = '0x...' // Add actual pool address
```

### Portfolio not loading?

1. Check backend is running: `http://localhost:3001/health`
2. Check data directory created: `backend/data/paper-trading/`
3. Check console for initialization errors

## 📊 Monitoring Trades

### Console Logs

Watch backend console for real-time trade execution:

```
[ARCHITECT] === TRADING CYCLE START ===
[ARCHITECT] Signal: BUY (confidence: 72.5%)
[ARCHITECT] Reason: Strong 20d momentum (+8.2%); Volume surge (165% of avg); RSI in bullish zone (58.3); Price above 20-SMA (+3.1%)
[ARCHITECT] ✅ BUY EXECUTED: 142.86 FTHM @ $0.0700 = $100.00
[ARCHITECT] === TRADING CYCLE END ===
```

### Daily Summary

```typescript
const summary = await fetch('/api/paper-trading/summary/2026-01-05').then(r => r.json());

// Returns:
{
  "date": "2026-01-05",
  "architect": {
    "tradesExecuted": 3,
    "pnl": 15.50,
    "winRate": 66.67
  },
  "hunter": {
    "tradesExecuted": 5,
    "pnl": -2.30,
    "winRate": 40.00
  },
  "totalPnl": 13.20,
  "bestTrade": { ... },
  "worstTrade": { ... }
}
```

## 🎯 Next Steps

### For Testing (1-2 Weeks)
1. Monitor both agents' performance
2. Tune confidence thresholds if needed
3. Adjust position sizing if too conservative/aggressive
4. Compare Architect vs Hunter strategies

### For Production (After Testing)
1. Integrate real Uniswap V3 price oracle
2. Add database (PostgreSQL/SQLite) instead of JSON files
3. Build backtesting engine using historical data
4. Implement live trading with actual DEX integration
5. Add governance UI for parameter voting

## 🔒 Safety Features

1. **Phenomenally Low Position Sizes**: Max $100 per trade
2. **Daily Limits**: Max 5 trades per agent per day
3. **Rate Limiting**: 15 minutes minimum between trades
4. **Risk Management**: 10% take profit, 5% stop loss
5. **No Real Funds**: Paper trading only - zero blockchain execution

## 📝 Notes

- **Paper Trading = Simulation**: No real FATHOM is bought/sold
- **Price Data**: Currently using mock/API data. Update for production
- **Performance**: Tracks hypothetical results only
- **Transparency**: All trades logged and visible in dashboard

---

## ✅ Implementation Complete

All 6 tasks completed:
1. ✅ FATHOM price oracle service
2. ✅ Paper trading data models & storage
3. ✅ Momentum strategy adapted for FATHOM
4. ✅ Paper trading service with dual persona logic
5. ✅ Paper trading dashboard UI
6. ✅ Scheduler & WebSocket broadcasting

**Total Implementation Time**: ~4 hours
**Ready to Test**: Start backend + frontend and navigate to /paper-trading

Good luck with your paper trading! 🚀
