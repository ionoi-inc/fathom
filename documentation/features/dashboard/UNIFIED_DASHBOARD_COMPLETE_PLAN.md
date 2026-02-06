# Unified Dashboard - Complete Plan

This document outlines all features, components, and data sources that should be integrated into a single unified dashboard page.

## Current State

### Existing Pages to Consolidate:
1. **`/dashboard`** - Main trading dashboard (portfolio, chart, positions, chat)
2. **`/agents-dashboard`** - Agents functionality (paper trading, copy trade, sentiment, intelligence, risk, factors)
3. **`/system-status`** - System health, wallet monitoring, fee tracking
4. **`/mint`** - NFT minting and token information
5. **`/staking`** - Staking information and metrics

## Dashboard Structure

### Primary Tabs (Main Navigation)
1. **Overview** - High-level summary and key metrics
2. **Trading** - Paper trading, copy trade, positions
3. **Analysis** - Sentiment, intelligence, backtest
4. **Risk & Factors** - Risk management, factor analysis
5. **Wallets & Treasury** - All wallet tracking and balances
6. **System** - System status, health, fees

## Detailed Feature List

### Tab 1: Overview
**Purpose:** High-level dashboard with key metrics at a glance

**Components:**
- Portfolio Total Value (from `/dashboard`)
- Total Allocation Chart (from `/dashboard`)
- System Status Summary (from `/system-status`)
- Active Agents Count
- Recent Activity Feed
- Quick Stats Grid:
  - Total SOL across all wallets
  - Total ETH across all wallets
  - Total FATHOM tokens
  - Total WETH pending
  - Active Copy Trade Targets
  - Open Positions Count

**Data Sources:**
- `/api/wallets/all` - Wallet balances
- `/api/system/status` - System health
- `/api/fees` - Fee totals
- Portfolio hooks

---

### Tab 2: Trading
**Purpose:** All trading-related functionality

**Sub-sections:**
1. **Paper Trading**
   - Dual persona trading (FATHOM/ABYSS)
   - Portfolio monitoring
   - Performance metrics
   - Open positions
   - Manual trade execution

2. **Copy Trade**
   - User-centric copy trading
   - Wallet discovery
   - Active/paused targets
   - Cross-chain support (Solana + Base)

3. **Positions**
   - Open trading positions table
   - Position details
   - P&L tracking

**Components:**
- PaperTradingDashboard
- CopyTradeTab (from agents-dashboard)
- PositionsTable
- TradingChart

**Data Sources:**
- `/api/paper-trading/*`
- `useCopyTrading` hook
- Portfolio hooks

---

### Tab 3: Analysis
**Purpose:** Sentiment, intelligence, and backtesting

**Sub-sections:**
1. **Sentiment Analysis**
   - User sentiment insights
   - Trading style detection
   - Risk tolerance
   - Token preferences
   - Market timing patterns

2. **Intelligence**
   - Unified intelligence aggregation
   - Copy trade opportunities
   - Confidence scoring
   - Recommendation system

3. **Backtest**
   - Solana token backtesting
   - Wallet trading patterns
   - Historical analysis
   - Strategy results

**Components:**
- SentimentTab (from agents-dashboard)
- IntelligenceTab (from agents-dashboard)
- Backtest page content

**Data Sources:**
- `/api/sentiment/user/:username/analyze`
- `/api/intelligence/opportunities`
- `/api/solana/backtest`
- Supabase `user_sentiment_insights` table

---

### Tab 4: Risk & Factors
**Purpose:** Risk management and factor analysis

**Sub-sections:**
1. **Risk Management** (Secondary tabs: Portfolio / Position / VaR)
   - Portfolio risk metrics
   - Position sizing
   - Value at Risk (VaR)
   - Risk limits

2. **Factor Analysis** (Chain selector: Solana / Base / Both)
   - Momentum factors
   - Volatility factors
   - Liquidity factors
   - Multi-factor scoring

**Components:**
- RiskTab (from agents-dashboard)
- FactorAnalysisTab (from agents-dashboard)

**Data Sources:**
- QuantMuse factor calculations
- Portfolio data
- Historical price data

---

### Tab 5: Wallets & Treasury
**Purpose:** Complete wallet tracking and treasury management

**Wallet Tracking:**
1. **Fathom Wallets**
   - Solana address + balance (SOL)
   - EVM address + balance (ETH)
   - FATHOM token balance
   - Purpose: Token deployment

2. **Abyss Wallets**
   - Solana address + balance (SOL)
   - EVM address + balance (ETH)
   - FATHOM token balance
   - Purpose: Copy trading

3. **Retake Wallets**
   - EVM address + balance (ETH)
   - WETH balance
   - FATHOM token balance
   - Purpose: Agent treasury

4. **Other Wallets**
   - Staking contract
   - Burn address
   - Treasury addresses

**Treasury Metrics:**
- Total SOL across all wallets
- Total ETH across all wallets
- Total WETH (pending fees)
- Total FATHOM tokens
- Token allocation breakdown
- Cross-chain balance summary

**Components:**
- WalletMonitor (enhanced)
- TreasurySummary
- WalletBalanceCards
- CrossChainBalanceView

**Data Sources:**
- `/api/wallets/all` - Combined Solana + EVM
- `/api/wallets/solana` - Solana wallets
- `/api/wallets/evm` - EVM wallets
- `/api/fees/claim/check` - Pending WETH
- Token contract reads (FATHOM balance)

**Wallet Addresses to Track:**
- Fathom Solana: From `backend/wallets/FATHM.json`
- Fathom EVM: `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126` (or env var)
- Abyss Solana: From `backend/wallets/ABYSS.json`
- Abyss EVM: Derived from private key
- Retake Wallet: `0x407e95e25c5F8a8d9b5011505c259F640B3c5d89` (or env var)
- Staking Contract: `0x933D048322066a8d3Bfce85cc23E03Bef3734f72`
- Burn Address: `0x000000000000000000000000000000000000dEaD`

---

### Tab 6: System
**Purpose:** System health, monitoring, and fees

**Sub-sections:**
1. **System Status**
   - Online/Offline status
   - Latency
   - Active agents
   - Uptime
   - Service status (hide bots in local/dev)

2. **Fee Tracking**
   - Total accumulated fees
   - Fee breakdown (Copy Trading / Agent Trading / NFT Sales)
   - Fee history chart
   - Milestone progress
   - Purchasing power

3. **Pending Fees**
   - Total pending WETH
   - Distribution breakdown (Burn / Staking / Treasury)
   - MCAP threshold status
   - Time until next claim

4. **Backend Health**
   - Service heartbeats
   - Error log
   - Active alerts

**Components:**
- SystemStatusCard
- FeeTracker
- PendingFeesDisplay
- BackendHealth

**Data Sources:**
- `/api/system/status`
- `/api/fees`
- `/api/fees/claim/status`
- `/api/system/health`

---

## Unified Chat Component

**Current:** DualPersonaChat with ARCHITECT/HUNTER split
**New:** UnifiedAgentChat - Single agent interface

**Changes Needed:**
- Remove persona selection (ARCHITECT/HUNTER tabs)
- Single chat interface
- Unified intelligence from all systems
- Show all thoughts/actions in one stream
- Remove mute functionality (no longer needed)
- Simplified input: "Query system parameters..." or "Ask agent..."

**Component:** `UnifiedAgentChat.tsx`

---

## Additional Metrics to Include

### From Mint Page:
- FATHOM token balance (user's wallet)
- NFT ownership status
- Mint status/availability
- Token allowance for NFT minting

### From Staking Page:
- Total staked FATHOM
- Total pending rewards
- Staking positions
- MCAP status
- Scheduler status

### From Dashboard Page:
- Portfolio total value
- Token holdings list
- Allocation chart
- Trading chart (FATHOM/USD)
- Live intelligence stream

---

## Layout Structure

### Main Dashboard Page: `/[locale]/dashboard` (enhanced)

**Layout:**
```
┌─────────────────────────────────────────────────────────┐
│ FloatingHeader                                           │
├─────────────────────────────────────────────────────────┤
│ Portfolio Metrics Header (Total Value, P&L)             │
├─────────────────────────────────────────────────────────┤
│ Primary Tabs: Overview | Trading | Analysis | Risk |    │
│              Wallets | System                           │
├─────────────────────────────────────────────────────────┤
│ Tab Content Area (changes based on active tab)          │
│                                                          │
│  ┌──────────────┬──────────────────┬──────────────┐   │
│  │ Left Panel   │ Main Content     │ Right Panel  │   │
│  │ (Optional)   │ (Tab-specific)   │ (Chat/Info)  │   │
│  └──────────────┴──────────────────┴──────────────┘   │
└─────────────────────────────────────────────────────────┘
```

### Tab-Specific Layouts:

**Overview Tab:**
- Grid of metric cards
- Charts (allocation, fee history)
- Recent activity feed
- Quick actions

**Trading Tab:**
- Left: Paper Trading controls
- Center: Copy Trade management
- Right: Unified chat + positions table

**Analysis Tab:**
- Left: Sentiment analysis
- Center: Intelligence opportunities
- Right: Backtest controls + results

**Risk & Factors Tab:**
- Secondary tabs for Risk views
- Chain selector for Factor Analysis
- Charts and metrics

**Wallets & Treasury Tab:**
- Wallet cards grid
- Treasury summary
- Balance breakdowns
- Cross-chain totals

**System Tab:**
- System status cards
- Fee tracking
- Pending fees display
- Backend health table

---

## Data Flow

### Wallet Data:
```
Backend APIs:
  /api/wallets/all → Combined Solana + EVM
  /api/wallets/solana → Fathom/Abyss Solana wallets
  /api/wallets/evm → Fathom/Abyss EVM wallets + balances

Frontend:
  WalletMonitor component → Displays all wallets
  TreasurySummary → Aggregates totals
  WalletBalanceCards → Individual wallet displays
```

### Trading Data:
```
Paper Trading:
  /api/paper-trading/portfolio → Portfolio state
  /api/paper-trading/execute → Trade execution

Copy Trade:
  useCopyTrading hook → Local state + Supabase
  /api/copy-trade/* → Backend sync
```

### Analysis Data:
```
Sentiment:
  Supabase: user_sentiment_insights table
  /api/sentiment/user/:username/analyze → Trigger analysis

Intelligence:
  /api/intelligence/opportunities → Aggregated opportunities

Backtest:
  /api/solana/backtest → Historical analysis
```

### System Data:
```
Status:
  /api/system/status → System health
  /api/system/health → Backend services

Fees:
  /api/fees → Total fees + history
  /api/fees/claim/check → Pending WETH
  /api/fees/claim/status → Scheduler status
```

---

## Components to Create/Modify

### New Components:
1. **UnifiedAgentChat.tsx** - Single agent chat (replace DualPersonaChat)
2. **TreasurySummary.tsx** - Aggregated wallet totals
3. **WalletBalanceCards.tsx** - Individual wallet displays
4. **OverviewTab.tsx** - Overview dashboard content
5. **TradingTab.tsx** - Combined trading functionality
6. **WalletsTab.tsx** - Wallet & treasury management
7. **SystemTab.tsx** - System status & fees
8. **EnhancedDashboardTabNavigator.tsx** - Primary tabs for unified dashboard

### Modified Components:
1. **DashboardTabNavigator.tsx** - Update for new tab structure
2. **WalletMonitor.tsx** - Enhance to show all wallets (Fathom, Abyss, Retake, etc.)
3. **CopyTradeTab.tsx** - Already created, integrate
4. **SentimentTab.tsx** - Already created, integrate
5. **IntelligenceTab.tsx** - Already created, integrate
6. **RiskTab.tsx** - Already created, integrate
7. **FactorAnalysisTab.tsx** - Already created, integrate

### Existing Components to Reuse:
- PaperTradingDashboard
- PositionsTable
- TradingChart
- AllocationChart
- TokenHoldingsList
- PortfolioMetrics
- SystemStatusCard
- FeeTracker
- PendingFeesDisplay
- BackendHealth
- LiveFeed

---

## API Endpoints Reference

### Wallet Endpoints:
- `GET /api/wallets/all` - Combined Solana + EVM wallets
- `GET /api/wallets/solana` - Solana wallets (Fathom, Abyss)
- `GET /api/wallets/evm` - EVM wallets (Fathom, Abyss) with ETH and FATHOM balances

### Trading Endpoints:
- `GET /api/paper-trading/portfolio` - Paper trading portfolio
- `POST /api/paper-trading/execute` - Execute paper trade
- `GET /api/copy-trade/targets` - Copy trade targets
- `POST /api/copy-trade/targets` - Add copy trade target

### Analysis Endpoints:
- `POST /api/sentiment/user/:username/analyze` - Analyze user sentiment
- `GET /api/intelligence/opportunities` - Get intelligence opportunities
- `POST /api/solana/backtest` - Run backtest

### System Endpoints:
- `GET /api/system/status` - System status
- `GET /api/system/health` - Backend health
- `GET /api/fees` - Fee totals and history
- `GET /api/fees/claim/check` - Pending fees check
- `GET /api/fees/claim/status` - Scheduler status

---

## Implementation Priority

### Phase 1: Core Structure
1. Create unified dashboard page structure
2. Implement primary tab navigation
3. Create UnifiedAgentChat component
4. Set up basic layout

### Phase 2: Tab Content
1. Overview Tab - Key metrics and summary
2. Trading Tab - Paper trading + Copy trade
3. Analysis Tab - Sentiment + Intelligence + Backtest
4. Risk & Factors Tab - Risk + Factor analysis
5. Wallets & Treasury Tab - Complete wallet tracking
6. System Tab - Status + Fees + Health

### Phase 3: Integration
1. Integrate all existing components
2. Connect all data sources
3. Add real-time updates where needed
4. Implement secondary tabs/navigation

### Phase 4: Enhancement
1. Add cross-tab data sharing
2. Implement saved views
3. Add keyboard shortcuts
4. Performance optimization

---

## Questions to Resolve

1. **Route Structure:**
   - Keep `/dashboard` as main unified dashboard?
   - Or create new `/unified-dashboard` route?
   - What happens to old `/dashboard` page?

2. **Chat Integration:**
   - Should chat be always visible (right sidebar)?
   - Or only in Trading tab?
   - Or collapsible across all tabs?

3. **Wallet Display:**
   - Show all wallets in one view?
   - Or separate by agent (Fathom/Abyss/Retake)?
   - Include user's personal wallet?

4. **Chart Placement:**
   - Trading chart always visible?
   - Or only in Trading/Overview tabs?

5. **Real-time Updates:**
   - Which components need real-time updates?
   - WebSocket connections needed?
   - Polling intervals?

---

## Notes

- Remove all ARCHITECT/HUNTER references
- Hide bot status (TG/FC) in local/dev environments
- Ensure tabs are clearly visible
- Make dashboard responsive for mobile
- Preserve all existing functionality
- Maintain token gating where applicable
