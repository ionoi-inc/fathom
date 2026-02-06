# Telegram Prediction Market Integration Guide

> **For Agent Collaboration**: This guide documents the integration between `ParimutuelMarket.sol` and the Telegram bot services. If you're refactoring the ElizaOS/chatbot system, reference this to understand dependencies.

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                        TELEGRAM BOT LAYER                           │
│  TelegramService.ts → Commands → Handlers                           │
└─────────────────────────────────────────────────────────────────────┘
                                   │
           ┌───────────────────────┼───────────────────────┐
           ▼                       ▼                       ▼
┌─────────────────────┐ ┌─────────────────────┐ ┌─────────────────────┐
│ ParimutuelService   │ │ TelegramWallet      │ │ MarketSentiment     │
│ (Contract Wrapper)  │ │ Service             │ │ Oracle              │
│                     │ │ (Wallet Linking)    │ │ (Sentiment Signals) │
└─────────────────────┘ └─────────────────────┘ └─────────────────────┘
           │                       │                       │
           ▼                       ▼                       ▼
┌─────────────────────┐ ┌─────────────────────┐ ┌─────────────────────┐
│ ParimutuelMarket    │ │ Local JSON Storage  │ │ SentimentAnalysis   │
│ .sol (On-Chain)     │ │ data/telegram-      │ │ Service             │
│                     │ │ wallets/            │ │                     │
└─────────────────────┘ └─────────────────────┘ └─────────────────────┘

       ┌─────────────────────────────────────────────┐
       │           MarketEventListener               │
       │ (Polls contract events → Broadcasts to TG)  │
       └─────────────────────────────────────────────┘
```

---

## Services Created

### 1. ParimutuelService.ts
**Location**: `backend/src/services/ParimutuelService.ts`
**Purpose**: TypeScript wrapper for `ParimutuelMarket.sol` contract

**Key Methods**:
```typescript
// Read Operations (no signer needed)
getActiveMarkets(offset, limit): Promise<Market[]>
getMarket(marketId): Promise<Market>
getCurrentOdds(marketId): Promise<MarketOdds>
getUserPosition(marketId, wallet): Promise<UserPosition>

// Write Operations (requires ethers.Wallet signer)
placeBet(marketId, isYes, amount, signer): Promise<string>
claimWinnings(marketId, signer): Promise<string>
claimRefund(marketId, signer): Promise<string>

// Formatting
formatMarketForTelegram(market, odds): string
```

**Singleton Access**:
```typescript
import { getParimutuelService } from './ParimutuelService';
const service = getParimutuelService(); // Returns null if not configured
```

**Config**: Requires `PARIMUTUEL_CONTRACT_ADDRESS` env var.

---

### 2. TelegramWalletService.ts
**Location**: `backend/src/services/TelegramWalletService.ts`
**Purpose**: Link Telegram users to EVM wallets via signature verification

**Flow**:
1. `generateChallenge(telegramUserId)` → Returns message to sign
2. User signs with MetaMask/wallet
3. `verifyAndLink(telegramUserId, signature)` → Verifies & stores mapping

**Storage**: `data/telegram-wallets/wallet-links.json`

**Key Methods**:
```typescript
getWalletForUser(telegramUserId): string | null
getUserForWallet(walletAddress): number | null
hasLinkedWallet(telegramUserId): boolean
unlinkWallet(telegramUserId): boolean
```

---

### 3. MarketEventListener.ts
**Location**: `backend/src/services/MarketEventListener.ts`
**Purpose**: Poll contract for events, broadcast to Telegram

**Events Monitored**:
- `MarketCreated` → Announces new markets
- `MarketResolved` → Announces winners
- `MarketCancelled` → Notifies of cancellations

**Usage**:
```typescript
import { getMarketEventListener } from './MarketEventListener';
const listener = getMarketEventListener();
listener.addChatId(123456789); // Add Telegram chat to broadcast to
await listener.start();
```

---

### 4. MarketSentimentOracle.ts
**Location**: `backend/src/services/MarketSentimentOracle.ts`
**Purpose**: Aggregate community sentiment for oracle signals

**Key Concepts**:
- Extracts keywords from market questions
- Tracks sentiment per message
- Calculates confidence scores
- Produces `YES/NO/UNCERTAIN` predictions

**NOT** automated resolution - provides signals for human review.

**Key Methods**:
```typescript
processMessage(text, userId, platform): Promise<number[]> // Returns relevant market IDs
getSignal(marketId): Promise<MarketSentimentSignal | null>
formatSignalForTelegram(signal): string
```

---

## Telegram Commands Added

| Command | Handler | Dependencies |
|---------|---------|--------------|
| `/markets` | `handleMarketsCommand` | ParimutuelService |
| `/odds <id>` | `handleOddsCommand` | ParimutuelService |
| `/myposition <id>` | `handlePositionCommand` | ParimutuelService, TelegramWalletService |
| `/linkwallet` | `handleLinkWalletCommand` | TelegramWalletService |
| `/verify <sig>` | `handleVerifyCommand` | TelegramWalletService |
| `/sentiment <id>` | `handleSentimentCommand` | MarketSentimentOracle |

---

## If Refactoring the Bot/ElizaOS

### What Can Change Safely:
- How commands are routed (switch statement in `handleCommand`)
- Help text formatting
- Error message formatting

### What Needs Preservation:
- Service singleton imports and patterns
- The command handler logic (contract calls, wallet lookups)
- The `msg.from.id` usage for user identification

### Key Imports to Keep:
```typescript
import { getParimutuelService } from './ParimutuelService';
import { getTelegramWalletService } from './TelegramWalletService';
import { getMarketSentimentOracle } from './MarketSentimentOracle';
import { ethers } from 'ethers';
```

---

## Contract Interface (ParimutuelMarket.sol)

Key methods the services call:

```solidity
// Read
function getMarket(uint256 marketId) external view returns (Market memory)
function getActiveMarkets(uint256 offset, uint256 limit) external view returns (uint256[])
function getCurrentOdds(uint256 marketId) external view returns (uint256, uint256, uint256, uint256)
function getUserPosition(uint256 marketId, address user) external view returns (uint256, uint256, uint256)

// Write (requires NFT holder)
function placeBet(uint256 marketId, bool isYes, uint256 amount) external
function claimWinnings(uint256 marketId) external
function claimRefund(uint256 marketId) external

// Events
event MarketCreated(uint256 indexed marketId, string question, uint256 endTime, address indexed creator)
event MarketResolved(uint256 indexed marketId, bool outcome, uint256 yesPool, uint256 noPool)
event BetPlaced(uint256 indexed marketId, address indexed bettor, bool isYes, uint256 amount, ...)
```

---

## Data Storage Locations

| Data | Location |
|------|----------|
| Wallet links | `data/telegram-wallets/wallet-links.json` |
| Pending verifications | `data/telegram-wallets/pending-verifications.json` |
| Market sentiment signals | `data/market-sentiment/market-*.json` |

---

## Environment Variables

```bash
# Required for parimutuel features
PARIMUTUEL_CONTRACT_ADDRESS=0x...

# Already configured (used by services)
BASE_RPC_URL=https://mainnet.base.org
```

---

## Testing Commands

Once the bot is running with a deployed contract:

```
/markets            # Should list active markets or "No active markets"
/odds 0             # Should show odds or "Market not found"
/linkwallet         # Should generate challenge message
/sentiment 0        # Should show "No sentiment data" initially
```
