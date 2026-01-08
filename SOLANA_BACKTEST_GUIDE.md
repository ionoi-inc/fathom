# Solana Backtesting System - User Guide

**Status:** ✅ Ready to Use
**Created:** January 7, 2026
**Location:** `/solana-backtest`

---

## Overview

The Solana Backtesting system allows you to:
- **Analyze any Solana token** with historical price charts
- **Track specific wallet trading patterns**
- **Run automated backtests** with simple momentum strategies
- **Visualize trading data** with professional candlestick charts

---

## Quick Start

### Access the Page

Navigate to: `https://yourapp.com/solana-backtest`

Or click **"SOLANA BACKTEST"** in the Agent Tabs navigation.

### Basic Usage (3 Steps)

1. **Enter Token Address** (Required)
   ```
   Example: EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v
   ```
   This is the Solana token mint address you want to analyze.

2. **Enter Wallet Address** (Optional)
   ```
   Example: 7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU
   ```
   Track a specific wallet's trading activity for this token.

3. **Configure Settings**
   - **Timeframe:** 5m, 15m, 1h, 4h, 1d
   - **Lookback Days:** 1-365 days

4. **Click "RUN BACKTEST"**

---

## Features

### 📊 Price Chart

- **Candlestick Chart:** Real OHLCV data from Birdeye API
- **Interactive:** Zoom, pan, hover for details
- **Auto-refresh:** Live data updates
- **Timeframes:** Multiple granularities (5m to 1d)

### 🎯 Backtest Results

Displays key performance metrics:

- **Total Trades:** Number of simulated trades
- **Win Rate:** Percentage of profitable trades
- **Total P&L:** Overall profit/loss percentage
- **Max Drawdown:** Largest peak-to-trough decline
- **Sharpe Ratio:** Risk-adjusted return metric

### 👁️ Wallet Analysis (Optional)

When wallet address is provided:

- **Total Trades:** Wallet's trading activity count
- **Current Holdings:** Token balance
- **Realized P&L:** Profit/loss from closed positions
- **Recent Trades:** Last 5 trades with timestamps and P&L

---

## How It Works

### Data Sources

**Primary: Birdeye API**
- Professional-grade Solana data provider
- Real-time and historical OHLCV data
- Multiple timeframe support
- Requires API key: `BIRDEYE_API_KEY`

**Fallback: Jupiter Price API**
- Current price only
- Generates historical simulation if Birdeye unavailable
- No API key required

**Wallet Data: Solana RPC**
- Direct blockchain queries
- Transaction parsing
- Balance tracking

### Backtest Strategy

**Simple Momentum (SMA Crossover):**

```
Entry Signal:
- Price crosses ABOVE 20-period moving average

Exit Signal:
- Price crosses BELOW 20-period moving average

Position Sizing:
- Full portfolio allocation per trade
- No leverage
```

**Performance Metrics:**
- Win Rate = (Winning Trades / Total Trades) × 100
- P&L = (Final Portfolio - Initial Portfolio) / Initial Portfolio × 100
- Sharpe Ratio = (Average Return / Std Dev) × √252 (annualized)
- Max Drawdown = Maximum decline from peak portfolio value

---

## Setup & Configuration

### Environment Variables

Add to `.env.local`:

```bash
# Birdeye API (Recommended)
BIRDEYE_API_KEY=your_birdeye_api_key_here

# Solana RPC (for wallet data)
SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
# Or use Helius/QuickNode for better reliability:
# SOLANA_RPC_URL=https://rpc.helius.xyz/?api-key=YOUR_KEY
```

### Getting API Keys

**Birdeye API:**
1. Go to https://birdeye.so
2. Sign up for free account
3. Get API key from dashboard
4. Free tier: 100 requests/day

**Helius RPC (Optional but Recommended):**
1. Go to https://helius.dev
2. Create free account
3. Get RPC endpoint
4. Free tier: 100k credits/month

---

## API Endpoint

### POST `/api/solana/backtest`

**Request Body:**
```json
{
  "tokenAddress": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "walletAddress": "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU", // optional
  "timeframe": "1h",
  "lookbackDays": 30
}
```

**Response:**
```json
{
  "chartData": [
    {
      "time": 1736265600,
      "open": 1.234,
      "high": 1.245,
      "low": 1.220,
      "close": 1.238,
      "volume": 123456
    },
    // ... more candles
  ],
  "backtestResults": {
    "totalTrades": 15,
    "winRate": 66.67,
    "profit": 12.5,
    "maxDrawdown": 5.2,
    "sharpeRatio": 1.8
  },
  "walletData": {
    "totalTrades": 23,
    "holdings": "1234.56",
    "realizedPnL": 45.23,
    "recentTrades": [...]
  },
  "success": true
}
```

---

## Example Use Cases

### 1. Analyze New Token Launch

**Goal:** Evaluate if a new memecoin is worth trading

**Steps:**
1. Get token mint address from DEX or token site
2. Enter in "Token Address" field
3. Set timeframe to "5m" for granular data
4. Set lookback to "7" days (since launch)
5. Run backtest
6. Check win rate and Sharpe ratio

**What to Look For:**
- Win rate >60% = potentially tradeable
- Sharpe ratio >1.5 = good risk-adjusted returns
- Max drawdown <20% = acceptable risk

---

### 2. Track Smart Money Wallet

**Goal:** Reverse engineer a profitable trader's strategy

**Steps:**
1. Find profitable wallet address (from Solscan/etc)
2. Enter wallet in "Wallet Address" field
3. Enter token they're trading
4. Set lookback to 30+ days
5. Analyze their recent trades

**What to Look For:**
- Trade timing patterns (buy dips? breakouts?)
- Average hold time
- Win rate consistency
- Position sizing

---

### 3. Backtest Your Strategy

**Goal:** Test if your trading idea would have worked

**Current Limitation:** The built-in strategy is simple SMA crossover only.

**Workaround for Custom Strategies:**
1. Download historical data via API
2. Export chartData to CSV
3. Backtest in Excel/Python/TradingView
4. Compare results

**Future Enhancement:** Custom strategy builder (coming soon)

---

## Advanced Features (Coming Soon)

### Custom Strategy Builder

```typescript
// Define your own strategy logic
strategy = {
  entry: (data) => {
    // RSI < 30 AND Volume > avgVolume
    return data.rsi < 30 && data.volume > data.avgVolume;
  },
  exit: (data) => {
    // RSI > 70 OR price below stop loss
    return data.rsi > 70 || data.price < data.stopLoss;
  },
  positionSize: (portfolio, signal) => {
    // Kelly Criterion sizing
    return portfolio * kellyFraction(signal.edge);
  }
}
```

### Multi-Wallet Comparison

Track multiple wallets simultaneously:
- Leaderboard of top performers
- Correlation analysis
- Copyable trades

### Agent Integration

Connect to Fathom trading agents:
- Let agent paper trade live
- Compare agent vs manual backtest
- Optimize agent parameters

---

## Troubleshooting

### "Failed to fetch data"

**Causes:**
1. Invalid token address
2. API rate limits exceeded
3. Token has no trading history

**Solutions:**
- Verify token address on Solscan
- Wait 1 minute and retry (rate limit reset)
- Try different timeframe
- Check browser console for error details

---

### No chart data appears

**Causes:**
1. Token too new (<1 hour history)
2. Low/zero liquidity
3. Birdeye API key not configured

**Solutions:**
- Try Jupiter fallback (auto-enabled)
- Increase lookback days
- Add BIRDEYE_API_KEY to .env.local

---

### Wallet analysis shows no trades

**Causes:**
1. Wallet hasn't traded this token
2. Wallet address typo
3. RPC connection issue

**Solutions:**
- Verify wallet on Solscan
- Check wallet holds/traded this token
- Try different SOLANA_RPC_URL

---

### Backtest results seem unrealistic

**Causes:**
1. Overfitting to historical data
2. Simple strategy doesn't account for fees
3. Survivorship bias (only analyzing survivors)

**Reality Check:**
- Backtest performance ≠ future performance
- Add 0.5% fee per trade to P&L
- Test on multiple tokens, not just winners
- Paper trade before live

---

## Performance Optimization

### Speed Up Data Fetching

1. **Use Helius RPC** instead of public endpoint
   - 10x faster for wallet queries
   - No rate limits on paid plan

2. **Cache Results**
   - Browser caches chart data for 5 minutes
   - Re-running same query is instant

3. **Reduce Lookback Period**
   - 7 days loads faster than 365 days
   - More data ≠ better backtest

### Reduce API Costs

1. **Start with Free Tiers**
   - Birdeye: 100 req/day
   - Helius: 100k credits/month

2. **Batch Requests**
   - Analyze multiple tokens in one session
   - Use longer timeframes (1h vs 5m)

3. **Self-Host Data**
   - Run own Solana RPC node (advanced)
   - Historical data archive on local DB

---

## Technical Details

### File Structure

```
src/
├── app/[locale]/solana-backtest/
│   └── page.tsx                    # Main UI
│
├── app/api/solana/backtest/
│   └── route.ts                    # Backend API
│
└── components/chart/
    └── TradingChart.tsx            # Reusable chart
```

### Data Flow

```
User Input
   ↓
Frontend (page.tsx)
   ↓
POST /api/solana/backtest
   ↓
Backend (route.ts)
   ↓
├─→ Birdeye API (price data)
├─→ Solana RPC (wallet data)
└─→ Backtest engine (simulation)
   ↓
Response with results
   ↓
Update UI with chart + metrics
```

### Chart Library

**lightweight-charts** by TradingView
- Professional candlestick charts
- 60 FPS rendering
- Mobile-friendly
- Highly customizable

**Customizations Applied:**
- Electric blue/red color scheme
- Transparent background
- Subtle gridlines
- Crosshair with cyan accent

---

## Roadmap

### Phase 1 (Current) ✅
- [x] Token price charts
- [x] Basic backtesting
- [x] Wallet tracking
- [x] Simple momentum strategy

### Phase 2 (Next)
- [ ] Custom strategy builder
- [ ] Multiple strategy comparison
- [ ] Export results to CSV
- [ ] Save backtest templates

### Phase 3 (Future)
- [ ] Live paper trading
- [ ] Agent integration
- [ ] Social features (share backtests)
- [ ] AI-powered strategy suggestions
- [ ] Multi-chain support (Ethereum, Base)

---

## FAQ

**Q: Is this free to use?**
A: Yes! Frontend is free. You only pay for API keys if you exceed free tiers.

**Q: Can I backtest my own strategy?**
A: Not yet. Currently only SMA crossover. Custom strategies coming in Phase 2.

**Q: How accurate is the backtest?**
A: Uses real historical data. However, doesn't account for slippage, fees, or market impact. Add 0.5-1% friction for realistic results.

**Q: Can I copy trades from successful wallets?**
A: Not automatically yet. You can view their trades and manually replicate. Auto-copy coming soon.

**Q: Does this work with NFTs?**
A: Token analysis only. NFT support planned for future.

**Q: Can I share my backtest results?**
A: Screenshot for now. Built-in sharing coming in Phase 2.

---

## Support

**Issues:** Open GitHub issue or contact support@fathom.com

**Feedback:** We'd love to hear what features you want! DM on Twitter or Discord.

**Contributing:** PRs welcome for new strategies, data sources, or UI improvements.

---

## Example Tokens to Try

**Stablecoins (Low volatility):**
- USDC: `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`

**Blue Chips (Medium volatility):**
- SOL: `So11111111111111111111111111111111111111112`
- JUP: (Jupiter token - look up current address)

**Memecoins (High volatility):**
- BONK, WIF, POPCAT (lookup current addresses)

**Your Custom Token:**
- Find mint address on Solscan
- Paste and analyze!

---

**Happy Backtesting! 🚀**

Remember: Past performance ≠ future results. Always paper trade before risking real funds.
