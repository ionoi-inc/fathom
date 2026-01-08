# Curator System Integration Guide

## Overview

The **Curator System** is the missing piece that unifies all your trading intelligence features into a cohesive, tokenized curation platform. It bridges the gap between signal generation, copy trading, sentiment analysis, risk management, factor analysis, backtesting, and paper trading.

## The Unified Vision

All these features are converging into **ONE SYSTEM**: A tokenized curation platform where:

1. **Curators** (users with proven track records) generate trading signals
2. **Followers** subscribe to curators based on their FATHOM token tier
3. **The System** tracks all signals, outcomes, and performance metrics
4. **All Features** (copy trading, sentiment, risk, factors, backtest, paper trading) contribute to and consume curator data

## How Curators Fit Into Each Feature

### 1. **Copy Trading** (`/copy-trade`)
- **Current State**: Tracks wallets/users to copy trade from
- **With Curators**: Each tracked user becomes a "curator" with:
  - Signal attribution (every trade signal is linked to the curator)
  - Performance tracking (win rate, alpha generated)
  - Reputation scoring based on profitable signals
- **Integration**: When you add a user to copy trade, they automatically get a curator profile. Their trades generate signals attributed to them.

### 2. **Sentiment Analysis** (`/copy-trade/sentiment`)
- **Current State**: Analyzes sentiment for tracked users
- **With Curators**: Sentiment insights feed into curator profiles:
  - Trading style analysis → stored in curator profile
  - Risk tolerance → influences curator reputation
  - Key themes/token preferences → part of curator's expertise
- **Integration**: Sentiment analysis results update curator profiles. Curators with consistently bullish sentiment that turns profitable get higher reputation scores.

### 3. **Factor Analysis** (`/copy-trade/factors`)
- **Current State**: Analyzes trading factors and patterns
- **With Curators**: Factors become curator-specific metrics:
  - Each curator has their own factor performance profile
  - Factor analysis can identify which curators excel in which market conditions
  - Factor-based matching: find curators whose factor profile matches your preferences
- **Integration**: Factor analysis results contribute to curator reputation. Curators whose factor profiles lead to profitable outcomes get boosted scores.

### 4. **Risk Analysis** (`/copy-trade/risk`)
- **Current State**: Assesses risk levels for opportunities
- **With Curators**: Risk becomes a curator attribute:
  - Each curator has an average risk level based on their signals
  - Risk-adjusted returns are calculated per curator
  - Followers can filter curators by risk tolerance (LOW/MEDIUM/HIGH)
- **Integration**: Every signal from a curator includes risk assessment. Curators with low-risk, high-return profiles rank higher.

### 5. **Backtesting** (`/copy-trade/backtest`)
- **Current State**: Tests strategies against historical data
- **With Curators**: Backtest curator performance:
  - Historical signal performance becomes part of curator stats
  - Can backtest "following curator X" as a strategy
  - Compare curator performance over different time periods
- **Integration**: Backtest results update curator stats (signalsProfitable, totalAlphaGenerated). Curators with strong backtest results get reputation boosts.

### 6. **Paper Trading** (`/paper-trading`)
- **Current State**: Simulates trades without real funds
- **With Curators**: Paper trade curator signals:
  - Follow a curator in paper trading mode to test their signals
  - Paper trading results contribute to curator evaluation
  - Can "paper follow" multiple curators and compare performance
- **Integration**: When paper trading executes a signal from a curator, it tracks the simulated outcome. Curators whose signals perform well in paper trading get validation.

### 7. **Intelligence Dashboard** (`/copy-trade/intelligence`)
- **Current State**: Shows unified intelligence/opportunities
- **With Curators**: Intelligence becomes curator-powered:
  - Each opportunity shows which curator(s) generated the signal
  - Filter opportunities by curator reputation
  - See curator leaderboard based on intelligence accuracy
- **Integration**: Every opportunity from the intelligence engine includes curator attribution. The dashboard becomes a curator discovery platform.

## The Data Flow

```
┌─────────────────┐
│  Copy Trading   │ ──► Creates curator profiles
└─────────────────┘
         │
         ▼
┌─────────────────┐
│  Sentiment      │ ──► Updates curator trading style, risk profile
└─────────────────┘
         │
         ▼
┌─────────────────┐
│  Factor Analysis│ ──► Adds factor performance to curator profiles
└─────────────────┘
         │
         ▼
┌─────────────────┐
│  Risk Analysis  │ ──► Calculates risk-adjusted curator scores
└─────────────────┘
         │
         ▼
┌─────────────────┐
│  Backtesting    │ ──► Validates curator historical performance
└─────────────────┘
         │
         ▼
┌─────────────────┐
│  Paper Trading  │ ──► Tests curator signals in simulation
└─────────────────┘
         │
         ▼
┌─────────────────┐
│ Intelligence    │ ──► Aggregates curator signals into opportunities
└─────────────────┘
         │
         ▼
┌─────────────────┐
│  CURATORS PAGE  │ ◄── Displays unified curator ecosystem
└─────────────────┘
```

## Implementation: Adding the Curators Tab

### Step 1: Update AgentTabs Component

**File**: `src/components/agents/AgentTabs.tsx`

Add the new "CURATORS" tab to the tabs array:

```tsx
const tabs = [
    { id: 'copy-trade', label: 'COPY TRADE', path: `/${locale}/copy-trade` },
    { id: 'intelligence', label: 'INTELLIGENCE', path: `/${locale}/copy-trade/intelligence` },
    { id: 'factors', label: 'FACTOR ANALYSIS', path: `/${locale}/copy-trade/factors` },
    { id: 'sentiment', label: 'SENTIMENT', path: `/${locale}/copy-trade/sentiment` },
    { id: 'backtest', label: 'BACKTEST', path: `/${locale}/copy-trade/backtest` },
    { id: 'risk', label: 'RISK', path: `/${locale}/copy-trade/risk` },
    { id: 'curators', label: 'CURATORS', path: `/${locale}/copy-trade/curators` }, // NEW
];
```

### Step 2: Create the Curators Page

**File**: `src/app/[locale]/copy-trade/curators/page.tsx`

Create a new page that displays:

#### Main Sections:

1. **Leaderboard View** (Default Tab)
   - Top curators by reputation score
   - Sortable columns: Reputation, Win Rate, Alpha Generated, Followers, Signals Generated
   - Shows: Username, PFP, Access Tier badge (BASIC/PREMIUM/ELITE), Key Stats
   - Click to view detailed profile

2. **Curator Profile View** (When clicking a curator)
   - **Overview**: Stats dashboard (signals generated, profitable, win rate, alpha, followers)
   - **Performance Chart**: Time series of reputation score and alpha over time
   - **Signals Feed**: Recent signals from this curator with outcomes (if available)
   - **Factor Profile**: Their factor analysis results (if available)
   - **Risk Profile**: Average risk level of their signals
   - **Sentiment Insights**: Their trading style and preferences (if available)
   - **Backtest Results**: Historical performance metrics
   - **Follow/Unfollow Button**: Subscribe to their signals (respects FATHOM tier)

3. **Discovery Tab**
   - Search/filter curators by:
     - Reputation score range
     - Win rate threshold
     - Risk level (LOW/MEDIUM/HIGH)
     - Access tier
     - Factor preferences
     - Token preferences (from sentiment analysis)
   - Recommended curators based on your portfolio/following patterns

4. **My Curators Tab** (if user is a curator)
   - Personal dashboard showing:
     - Your curator profile and stats
     - Performance over time
     - Your signals and their outcomes
     - Follower growth
     - Access tier and FATHOM balance status

#### Data Fetching:

Create hooks for curator data:

**File**: `src/hooks/useCurators.ts`

```tsx
import { useState, useEffect } from 'react';
import { API_BASE_URL } from '@/lib/constants';

export interface CuratorProfile {
    wallet: string;
    username?: string;
    signalsGenerated: number;
    signalsProfitable: number;
    totalAlphaGenerated: number;
    followers: number;
    reputationScore: number;
    fathomBalance: number;
    accessTier: 'BASIC' | 'PREMIUM' | 'ELITE';
    lastUpdated: string;
}

export function useCurators() {
    const [curators, setCurators] = useState<CuratorProfile[]>([]);
    const [leaderboard, setLeaderboard] = useState<CuratorProfile[]>([]);
    const [loading, setLoading] = useState(true);

    const fetchCurators = async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/curators`);
            if (res.ok) {
                const data = await res.json();
                setCurators(data.curators || []);
            }
        } catch (error) {
            console.error('Failed to fetch curators:', error);
        } finally {
            setLoading(false);
        }
    };

    const fetchLeaderboard = async (limit = 20) => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/curators/leaderboard?limit=${limit}`);
            if (res.ok) {
                const data = await res.json();
                setLeaderboard(data.leaderboard || []);
            }
        } catch (error) {
            console.error('Failed to fetch leaderboard:', error);
        }
    };

    const fetchCuratorProfile = async (wallet: string) => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/curators/${wallet}`);
            if (res.ok) {
                const data = await res.json();
                return data.curator;
            }
        } catch (error) {
            console.error('Failed to fetch curator profile:', error);
        }
        return null;
    };

    const fetchCuratorSignals = async (wallet: string, limit = 50) => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/curators/${wallet}/signals?limit=${limit}`);
            if (res.ok) {
                const data = await res.json();
                return data.signals || [];
            }
        } catch (error) {
            console.error('Failed to fetch curator signals:', error);
        }
        return [];
    };

    useEffect(() => {
        fetchCurators();
        fetchLeaderboard();
    }, []);

    return {
        curators,
        leaderboard,
        loading,
        fetchCuratorProfile,
        fetchCuratorSignals,
        refetch: fetchCurators
    };
}
```

#### UI Components Needed:

1. **CuratorCard** (`src/components/curators/CuratorCard.tsx`)
   - Displays curator in leaderboard/list view
   - Shows avatar, username, stats, tier badge, reputation score

2. **CuratorProfileView** (`src/components/curators/CuratorProfileView.tsx`)
   - Full profile display with tabs for signals, performance, factors, etc.

3. **CuratorLeaderboard** (`src/components/curators/CuratorLeaderboard.tsx`)
   - Sortable table/grid of curators
   - Filtering and search

4. **CuratorStatsWidget** (`src/components/curators/CuratorStatsWidget.tsx`)
   - Key metrics display (signals, win rate, alpha, followers)

5. **CuratorSignalsFeed** (`src/components/curators/CuratorSignalsFeed.tsx`)
   - Timeline of signals from a curator
   - Shows signal type, token, confidence, outcome (if closed)

### Step 3: Integrate Curator Attribution Across Features

#### Update Intelligence Dashboard

When displaying opportunities, show curator attribution:

```tsx
// In intelligence/page.tsx
{opportunity.curatorWallet && (
    <Link href={`/copy-trade/curators?wallet=${opportunity.curatorWallet}`}>
        <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">Curator:</span>
            <span className="text-xs text-electric-blue">
                {opportunity.curatorUsername || opportunity.curatorWallet.slice(0, 8)}
            </span>
        </div>
    </Link>
)}
```

#### Update Sentiment Page

Add curator profile link to user cards:

```tsx
// In sentiment/page.tsx
<Link href={`/copy-trade/curators?wallet=${targetWallet}`}>
    View Curator Profile →
</Link>
```

#### Update Copy Trade Page

Show curator stats for tracked users:

```tsx
// In copy-trade/page.tsx
// When displaying a target, check if they're a curator
const curatorProfile = await fetchCuratorProfile(target.wallet);
if (curatorProfile) {
    // Display reputation badge, win rate, etc.
}
```

### Step 4: Signal Attribution Flow

Ensure all signal-generating features attribute signals to curators:

1. **Copy Trading**: When a tracked user trades, the signal is attributed to them
2. **Sentiment Analysis**: When sentiment analysis triggers a signal, attribute to the user(s) whose sentiment generated it
3. **Intelligence Engine**: When aggregating signals, include curator attribution
4. **Factor Analysis**: Factor-based signals attribute to the curator whose factor profile matched

This happens automatically if:
- `AgentSignalService.broadcastSignal()` includes curator information
- All signal sources pass `curatorWallet` when creating signals

### Step 5: FATHOM Token Integration

The curator page should respect FATHOM token access tiers:

```tsx
// Check user's FATHOM balance to determine what they can see
const { data: fthomBalance } = useReadContract({
    address: FATHOM_TOKEN_ADDRESS,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [userAddress]
});

const accessTier = getAccessTier(fthomBalance); // BASIC, PREMIUM, ELITE

// Filter curators/signals based on access tier
const accessibleCurators = curators.filter(c => {
    if (c.accessTier === 'ELITE' && accessTier !== 'ELITE') return false;
    if (c.accessTier === 'PREMIUM' && accessTier === 'BASIC') return false;
    return true;
});
```

## Page Layout Structure

The curators page should follow the same layout pattern as other copy-trade pages:

```tsx
<main className="min-h-screen bg-void-black text-white">
    <FloatingHeader />
    <div className="pt-24 px-6">
        <AgentTabs /> {/* Includes the new CURATORS tab */}

        {/* Main Content Area */}
        <div className="grid grid-cols-12 gap-6">
            {/* Left: Leaderboard/List (8 cols) */}
            <div className="col-span-8">
                <CuratorLeaderboard />
            </div>

            {/* Right: Selected Curator Profile or Stats (4 cols) */}
            <div className="col-span-4">
                {selectedCurator ? (
                    <CuratorProfileView curator={selectedCurator} />
                ) : (
                    <CuratorStatsWidget />
                )}
            </div>
        </div>
    </div>
</main>
```

## Cross-Feature Data Integration

### How Each Feature Updates Curator Profiles:

1. **Copy Trading** → Creates/updates curator profile, tracks trades
2. **Sentiment** → Updates `tradingStyle`, `riskTolerance`, `tokenPreferences`
3. **Factors** → Updates factor performance metrics
4. **Risk** → Updates average risk level per curator
5. **Backtest** → Updates historical performance stats
6. **Paper Trading** → Adds simulated outcomes to signal history
7. **Intelligence** → Aggregates signals, calculates reputation

### How Curator Data Feeds Back Into Features:

1. **Copy Trading** → Filter/follow curators by reputation
2. **Sentiment** → See curator-specific sentiment insights
3. **Factors** → Match curators to your factor preferences
4. **Risk** → Filter curators by risk level
5. **Backtest** → Backtest following specific curators
6. **Paper Trading** → Paper trade curator signals
7. **Intelligence** → Weight opportunities by curator reputation

## Future Enhancements

Once the basic integration is complete:

1. **Curator Subscriptions**: Users subscribe to curators (respects FATHOM tiers)
2. **Curator Rewards**: Curators earn rewards based on performance
3. **Curator Discovery**: ML-based recommendations for curators matching your style
4. **Curator Communities**: Groups of curators with similar strategies
5. **Curator Analytics**: Deep dive into curator decision-making patterns
6. **Curator Competitions**: Leaderboards with rewards for top performers

## Summary

The Curator System is the **unifying layer** that turns all your features into a cohesive platform:

- **Input**: All features (copy trading, sentiment, factors, risk, backtest, paper trading) generate data
- **Processing**: Curator system attributes signals, tracks performance, calculates reputation
- **Output**: Unified curator profiles that feed back into all features

Adding the Curators tab completes the loop, giving users a single place to:
- Discover high-performing signal generators
- Understand why signals are trustworthy (reputation, history, factors)
- Follow curators that match their preferences
- See the unified intelligence behind all their trading decisions

**The end result**: A complete tokenized curation ecosystem where every signal, every trade, every analysis is connected to real curators with proven track records.

