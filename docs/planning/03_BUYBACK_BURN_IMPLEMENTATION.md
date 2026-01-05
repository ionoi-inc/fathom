# Buyback & Burn Implementation: Technical Architecture

## Overview

This document details the technical implementation of the buyback and burn mechanism, including architecture, code structure, integration points, and execution flow.

## Current State

### Existing Infrastructure
- ✅ `AgentTreasury.ts`: Tracks performance and profits
- ✅ `CopyTrader.ts`: Handles Jupiter swaps
- ✅ Solana connection and wallet management
- ✅ Performance metrics tracking

### Missing Components
- ❌ Buyback trigger logic
- ❌ Burn address management
- ❌ Automatic swap execution
- ❌ Burn event tracking
- ❌ Integration with AgentTreasury

## Target State

**CRITICAL**: A fully automated, self-sustaining system that:
1. **Tracks fee revenue** from copy trading (0.5% fee)
2. **Pays all expenses FIRST** (DEXScreener, RPC, hosting, etc.)
3. **Executes fee-based buyback** from remaining revenue (20% of remaining after expenses)
4. **Executes profit-based buyback** if trading is profitable (50% of profits)
5. Executes SOL → Token swap via Jupiter
6. Sends tokens to burn address
7. Tracks and logs all burn events
8. Updates supply metrics
9. Notifies community of burns
10. **Ensures sustainability** - system pays for itself

## Technical Architecture

### Component Structure

```
backend/src/services/
├── AgentTreasury.ts (existing - modify)
├── BuybackBurnService.ts (new)
└── BurnTracker.ts (new)
```

### Service Responsibilities

#### BuybackBurnService
- **Tracks fee revenue** from copy trading
- **Manages expense payments** (DEXScreener, RPC, hosting)
- **Monitors fee-based buyback triggers** (after expenses paid)
- **Monitors profit thresholds** (secondary buyback source)
- Triggers buyback execution
- Manages burn address
- Coordinates with CopyTrader for swaps
- Emits burn events
- **Ensures revenue > expenses** before buybacks

#### BurnTracker
- Tracks all burn events
- Maintains burn history
- Calculates supply metrics
- Provides burn statistics API

#### AgentTreasury (Modified)
- **Tracks fee revenue** from copy trading
- **Manages expense payments** (priority: expenses first)
- Integrates fee-based buyback trigger (after expenses)
- Integrates profit-based buyback trigger (if profitable)
- Tracks cumulative profits
- Manages revenue allocation
- **Monitors economic health** (revenue vs expenses)

## Implementation Details

### 1. BuybackBurnService

**File**: `backend/src/services/BuybackBurnService.ts`

```typescript
import { Connection, PublicKey, Keypair, LAMPORTS_PER_SOL } from '@solana/web3.js';
import { getAssociatedTokenAddress, createBurnInstruction } from '@solana/spl-token';
import { CopyTrader } from './CopyTrader';
import { EventEmitter } from 'events';

export interface BuybackConfig {
    tokenMint: string;
    agentWallet: string; // Agent's wallet (has SOL for buyback)
    burnAddress: string; // Burn address (or use system program)
    rpcUrl: string;
    // Fee-based buyback settings
    feeBuybackPercentage: number; // 0-1, e.g., 0.2 for 20% of remaining revenue
    minFeeBuybackAmount: number; // SOL, e.g., 0.1 (minimum to execute)
    // Profit-based buyback settings (secondary)
    profitBuybackPercentage: number; // 0-1, e.g., 0.5 for 50% of profit
    minProfitThreshold: number; // SOL, e.g., 1.0
    maxBuybackPerTx: number; // SOL, e.g., 50.0
}

export interface BurnEvent {
    id: string;
    timestamp: Date;
    solSpent: number;
    tokensBurned: number;
    transactionSignature?: string;
    totalBurned: number; // Cumulative
    source: 'FEE' | 'PROFIT'; // Source of buyback funds
}

export class BuybackBurnService extends EventEmitter {
    private connection: Connection;
    private config: BuybackConfig;
    private copyTrader: CopyTrader;
    private tokenMint: PublicKey;
    private agentWallet: PublicKey;
    private burnAddress: PublicKey;
    private cumulativeBurned: number = 0;
    private pendingProfit: number = 0;
    private feeRevenue: number = 0; // Track fee revenue
    private totalExpenses: number = 0; // Track total expenses paid

    constructor(config: BuybackConfig) {
        super();
        this.config = config;
        this.connection = new Connection(config.rpcUrl);
        this.copyTrader = new CopyTrader(config.rpcUrl);
        this.tokenMint = new PublicKey(config.tokenMint);
        this.agentWallet = new PublicKey(config.agentWallet);

        // Use system program as burn address (tokens sent here are effectively burned)
        // Or use a dedicated burn wallet that's never used
        this.burnAddress = new PublicKey(config.burnAddress);
    }

    /**
     * Record fee revenue and check if buyback should trigger (PRIMARY MECHANISM)
     */
    async recordFeeRevenue(feeAmount: number): Promise<void> {
        this.feeRevenue += feeAmount;

        // Check if we should execute fee-based buyback
        // This happens weekly or bi-weekly after expenses are paid
        await this.checkFeeBasedBuyback();
    }

    /**
     * Pay expenses from fee revenue (CRITICAL - Must happen first)
     */
    async payExpenses(expenses: {
        dexScreener: number;
        rpc: number;
        hosting: number;
        transactions: number;
        other: number;
    }): Promise<boolean> {
        const totalExpenses = Object.values(expenses).reduce((a, b) => a + b, 0);

        if (this.feeRevenue < totalExpenses) {
            console.warn(`[BuybackBurn] Insufficient revenue: ${this.feeRevenue} < ${totalExpenses}`);
            return false; // Cannot pay expenses
        }

        // Pay expenses (in production, this would execute actual payments)
        this.feeRevenue -= totalExpenses;
        this.totalExpenses += totalExpenses;

        console.log(`[BuybackBurn] Expenses paid: ${totalExpenses} SOL`);
        return true;
    }

    /**
     * Check and execute fee-based buyback (after expenses paid)
     */
    private async checkFeeBasedBuyback(): Promise<void> {
        // Fee-based buyback: 20% of remaining revenue after expenses
        const remainingRevenue = this.feeRevenue;
        const buybackAmount = remainingRevenue * 0.20; // 20% to buyback

        if (buybackAmount >= this.config.minBuybackAmount) {
            await this.executeBuyback(buybackAmount, 'FEE');
            this.feeRevenue -= buybackAmount; // Deduct from revenue
        }
    }

    /**
     * Record profit and check if profit-based buyback should trigger (SECONDARY)
     */
    async recordProfit(profit: number): Promise<void> {
        if (profit <= 0) return;

        this.pendingProfit += profit;

        // Check if threshold is met (profit-based buyback)
        if (this.pendingProfit >= this.config.minProfitThreshold) {
            const buybackAmount = this.pendingProfit * 0.50; // 50% of profit
            await this.executeBuyback(buybackAmount, 'PROFIT');
            this.pendingProfit = 0; // Reset
        }
    }

    /**
     * Execute buyback and burn
     * @param amount Amount in SOL to use for buyback
     * @param source Source of buyback ('FEE' or 'PROFIT')
     */
    private async executeBuyback(amount: number, source: 'FEE' | 'PROFIT'): Promise<void> {
        try {
            // Ensure amount doesn't exceed max per transaction
            const buybackAmount = Math.min(
                amount,
                this.config.maxBuybackPerTx
            );

            // Check agent has sufficient SOL
            const balance = await this.connection.getBalance(this.agentWallet);
            const balanceSOL = balance / LAMPORTS_PER_SOL;

            if (balanceSOL < buybackAmount) {
                console.warn(`[BuybackBurn] Insufficient balance: ${balanceSOL} SOL < ${buybackAmount} SOL`);
                return;
            }

            // Execute swap: SOL → Token
            const SOL_MINT = 'So11111111111111111111111111111111111111112';
            const amountLamports = Math.floor(buybackAmount * LAMPORTS_PER_SOL);

            const quote = await this.copyTrader.getQuote(
                SOL_MINT,
                this.config.tokenMint,
                amountLamports
            );

            if (!quote) {
                throw new Error('Failed to get quote for buyback');
            }

            // Build swap transaction
            const swapTx = await this.copyTrader.buildSwapTransaction(
                quote,
                this.agentWallet.toBase58()
            );

            if (!swapTx) {
                throw new Error('Failed to build swap transaction');
            }

            // In production, this would:
            // 1. Sign transaction with agent wallet
            // 2. Send transaction
            // 3. Wait for confirmation
            // 4. Get output token amount
            // 5. Burn tokens

            // For now, simulate the burn
            const tokensBurned = this.estimateTokensFromQuote(quote);

            // Execute burn
            const burnEvent = await this.burnTokens(tokensBurned, buybackAmount);

            // Emit event with source
            this.emit('burn', { ...burnEvent, source });

            console.log(`[BuybackBurn] Buyback executed (${source}): ${buybackAmount} SOL → ${tokensBurned} tokens burned`);

        } catch (error: any) {
            console.error('[BuybackBurn] Error executing buyback:', error.message);
            // Don't reset pendingProfit on error - will retry next time
        }
    }

    /**
     * Burn tokens by sending to burn address
     */
    private async burnTokens(tokenAmount: number, solSpent: number): Promise<BurnEvent> {
        // In production, this would:
        // 1. Get agent's token account
        // 2. Get burn address token account (or create)
        // 3. Create transfer instruction
        // 4. Send transaction
        // 5. Wait for confirmation

        // For now, simulate
        this.cumulativeBurned += tokenAmount;

        const burnEvent: BurnEvent = {
            id: `burn-${Date.now()}`,
            timestamp: new Date(),
            solSpent,
            tokensBurned: tokenAmount,
            totalBurned: this.cumulativeBurned,
        };

        return burnEvent;
    }

    /**
     * Estimate tokens from quote (helper)
     */
    private estimateTokensFromQuote(quote: any): number {
        // Extract output amount from quote
        // Assuming quote has outAmount field
        const outAmount = quote.outAmount || 0;
        // Assuming 9 decimals (adjust based on token)
        return outAmount / 1e9;
    }

    /**
     * Get burn statistics
     */
    getBurnStats(): {
        totalBurned: number;
        totalSolSpent: number;
        burnCount: number;
        feeRevenue: number;
        totalExpenses: number;
        remainingRevenue: number;
    } {
        return {
            totalBurned: this.cumulativeBurned,
            totalSolSpent: 0, // Track this separately
            burnCount: 0, // Track this separately
            feeRevenue: this.feeRevenue,
            totalExpenses: this.totalExpenses,
            remainingRevenue: this.feeRevenue - this.totalExpenses,
        };
    }

    /**
     * Get economic health metrics
     */
    getEconomicHealth(): {
        revenue: number;
        expenses: number;
        remaining: number;
        isSustainable: boolean;
        buybackAvailable: number;
    } {
        const remaining = this.feeRevenue - this.totalExpenses;
        return {
            revenue: this.feeRevenue,
            expenses: this.totalExpenses,
            remaining,
            isSustainable: remaining > 0,
            buybackAvailable: remaining * 0.20, // 20% available for buyback
        };
    }
}
```

### 2. Integration with AgentTreasury

**Modify**: `backend/src/services/AgentTreasury.ts`

Add buyback integration:

```typescript
import { BuybackBurnService } from './BuybackBurnService';

export class AgentTreasury {
    private buybackService?: BuybackBurnService;

    // ... existing code ...

    constructor(config: TreasuryConfig, buybackConfig?: BuybackConfig) {
        // ... existing initialization ...

        if (buybackConfig) {
            this.buybackService = new BuybackBurnService(buybackConfig);

            // Listen for burn events
            this.buybackService.on('burn', (event) => {
                console.log(`[AgentTreasury] Burn event: ${event.tokensBurned} tokens`);
                // Update metrics, notify community, etc.
            });
        }
    }

    async recordTradeResult(profit: number, isWin: boolean): Promise<void> {
        // ... existing code ...

        if (isWin && profit > 0 && this.buybackService) {
            // Trigger buyback check
            await this.buybackService.recordProfit(profit);
        }
    }
}
```

### 3. Burn Address Setup

**Option 1: System Program (Recommended)**
```typescript
const BURN_ADDRESS = '11111111111111111111111111111111'; // System program
// Tokens sent here are effectively burned (no recovery possible)
```

**Option 2: Dedicated Burn Wallet**
```typescript
// Generate a dedicated wallet that's never used
const burnWallet = Keypair.generate();
const BURN_ADDRESS = burnWallet.publicKey.toBase58();
// Store private key securely (but never use it)
// Tokens sent here are effectively burned
```

**Option 3: Verified Burn Program**
```typescript
// Use a verified burn program if available on Solana
// This provides additional verification that tokens are burned
```

### 4. Burn Event Tracking

**File**: `backend/src/services/BurnTracker.ts`

```typescript
import { EventEmitter } from 'events';
import * as fs from 'fs';
import * as path from 'path';

export interface BurnHistory {
    events: Array<{
        id: string;
        timestamp: Date;
        solSpent: number;
        tokensBurned: number;
        transactionSignature?: string;
    }>;
    totalBurned: number;
    totalSolSpent: number;
}

export class BurnTracker extends EventEmitter {
    private history: BurnHistory;
    private readonly HISTORY_PATH = path.join(__dirname, '../../data/burn_history.json');

    constructor() {
        super();
        this.history = this.loadHistory();
    }

    recordBurn(event: {
        id: string;
        timestamp: Date;
        solSpent: number;
        tokensBurned: number;
        transactionSignature?: string;
    }): void {
        this.history.events.push(event);
        this.history.totalBurned += event.tokensBurned;
        this.history.totalSolSpent += event.solSpent;

        this.saveHistory();
        this.emit('burnRecorded', event);
    }

    getHistory(): BurnHistory {
        return { ...this.history };
    }

    getTotalBurned(): number {
        return this.history.totalBurned;
    }

    private loadHistory(): BurnHistory {
        try {
            if (fs.existsSync(this.HISTORY_PATH)) {
                const data = fs.readFileSync(this.HISTORY_PATH, 'utf-8');
                return JSON.parse(data);
            }
        } catch (error) {
            console.warn('[BurnTracker] Failed to load history:', error);
        }

        return {
            events: [],
            totalBurned: 0,
            totalSolSpent: 0,
        };
    }

    private saveHistory(): void {
        try {
            fs.writeFileSync(this.HISTORY_PATH, JSON.stringify(this.history, null, 2));
        } catch (error) {
            console.error('[BurnTracker] Failed to save history:', error);
        }
    }
}
```

## Execution Flow

### Fee-Based Buyback Flow (PRIMARY)

```mermaid
sequenceDiagram
    participant Fees as Copy Trading Fees
    participant Treasury as AgentTreasury
    participant Buyback as BuybackBurnService
    participant Expenses as Expense Payments
    participant Jupiter as Jupiter API
    participant Solana as Solana Network
    participant Tracker as BurnTracker

    Fees->>Treasury: Collect 0.5% fee
    Treasury->>Buyback: recordFeeRevenue(fee)
    Buyback->>Expenses: payExpenses(DEXScreener, RPC, etc.)
    Expenses-->>Buyback: Expenses paid
    Buyback->>Buyback: Calculate remaining revenue
    alt Revenue > Expenses
        Buyback->>Buyback: Calculate buyback (20% of remaining)
        Buyback->>Jupiter: getQuote(SOL → Token)
        Jupiter-->>Buyback: Quote response
        Buyback->>Jupiter: buildSwapTransaction()
        Jupiter-->>Buyback: Swap transaction
        Buyback->>Solana: Execute swap (signed)
        Solana-->>Buyback: Transaction confirmed
        Buyback->>Solana: Burn tokens
        Solana-->>Buyback: Burn confirmed
        Buyback->>Tracker: recordBurn(event, 'FEE')
        Buyback->>Treasury: emit('burn', event)
    else Revenue <= Expenses
        Buyback->>Treasury: Alert: Not sustainable
    end
```

### Profit-Based Buyback Flow (SECONDARY)

```mermaid
sequenceDiagram
    participant Agent as AgentTreasury
    participant Buyback as BuybackBurnService
    participant Jupiter as Jupiter API
    participant Solana as Solana Network
    participant Tracker as BurnTracker

    Agent->>Agent: recordTradeResult(profit, true)
    Agent->>Buyback: recordProfit(profit)
    Buyback->>Buyback: Check threshold
    alt Profit >= Threshold
        Buyback->>Buyback: Calculate buyback (50% of profit)
        Buyback->>Jupiter: getQuote(SOL → Token)
        Jupiter-->>Buyback: Quote response
        Buyback->>Jupiter: buildSwapTransaction()
        Jupiter-->>Buyback: Swap transaction
        Buyback->>Solana: Execute swap (signed)
        Solana-->>Buyback: Transaction confirmed
        Buyback->>Solana: Burn tokens
        Solana-->>Buyback: Burn confirmed
        Buyback->>Tracker: recordBurn(event, 'PROFIT')
        Buyback->>Agent: emit('burn', event)
    end
```

## Configuration

### Environment Variables

Add to `backend/.env`:

```bash
# Buyback & Burn Configuration
# Fee-based buyback (PRIMARY)
FEE_BUYBACK_PERCENTAGE=0.2
FEE_BUYBACK_MIN_AMOUNT=0.1
# Profit-based buyback (SECONDARY)
PROFIT_BUYBACK_PERCENTAGE=0.5
PROFIT_BUYBACK_MIN_THRESHOLD=1.0
# General
BUYBACK_MAX_PER_TX=50.0
BURN_ADDRESS=11111111111111111111111111111111
TOKEN_MINT=YOUR_TOKEN_MINT_ADDRESS

# Expense Configuration (CRITICAL)
DEXSCREENER_COST=50
RPC_COST=150
HOSTING_COST=75
MONITORING_COST=25
```

### Service Initialization

In `backend/src/index.ts`:

```typescript
import { BuybackBurnService } from './services/BuybackBurnService';
import { BurnTracker } from './services/BurnTracker';

// Initialize services
const burnTracker = new BurnTracker();
const buybackService = new BuybackBurnService({
    tokenMint: process.env.TOKEN_MINT!,
    agentWallet: process.env.AGENT_WALLET!,
    burnAddress: process.env.BURN_ADDRESS || '11111111111111111111111111111111',
    rpcUrl: process.env.RPC_URL!,
    // Fee-based (PRIMARY)
    feeBuybackPercentage: parseFloat(process.env.FEE_BUYBACK_PERCENTAGE || '0.2'),
    minFeeBuybackAmount: parseFloat(process.env.FEE_BUYBACK_MIN_AMOUNT || '0.1'),
    // Profit-based (SECONDARY)
    profitBuybackPercentage: parseFloat(process.env.PROFIT_BUYBACK_PERCENTAGE || '0.5'),
    minProfitThreshold: parseFloat(process.env.PROFIT_BUYBACK_MIN_THRESHOLD || '1.0'),
    maxBuybackPerTx: parseFloat(process.env.BUYBACK_MAX_PER_TX || '50.0'),
});

// Connect to AgentTreasury
const agentTreasury = new AgentTreasury(treasuryConfig, buybackConfig);

// Track burns
buybackService.on('burn', (event) => {
    burnTracker.recordBurn(event);
});
```

## API Endpoints

### Get Burn Statistics

```typescript
app.get('/api/burns/stats', (req, res) => {
    const stats = burnTracker.getHistory();
    res.json(stats);
});

app.get('/api/burns/total', (req, res) => {
    const total = burnTracker.getTotalBurned();
    res.json({ totalBurned: total });
});

// NEW: Economic Health Endpoint
app.get('/api/economics/health', (req, res) => {
    const health = buybackService.getEconomicHealth();
    res.json(health);
});

// NEW: Revenue & Expenses
app.get('/api/economics/revenue', (req, res) => {
    const stats = buybackService.getBurnStats();
    res.json({
        feeRevenue: stats.feeRevenue,
        totalExpenses: stats.totalExpenses,
        remainingRevenue: stats.remainingRevenue,
        isSustainable: stats.remainingRevenue > 0,
    });
});
```

## Error Handling

### Revenue < Expenses (CRITICAL)
- **Alert**: Immediate alert to team
- **Action**: No buybacks until revenue > expenses
- **Focus**: Increase volume or reduce expenses
- **Communication**: Transparent with community
- **Monitoring**: Daily revenue/expense tracking

### Swap Failures
- Retry with exponential backoff (max 3 retries)
- Log failure and continue (don't block agent operations)
- Alert system for repeated failures
- Queue for retry if temporary

### Insufficient Balance
- Log warning
- Continue accumulating revenue/profit
- Retry when balance is sufficient
- Alert if persistent

### Network Issues
- Retry logic with backoff
- Queue buybacks if network is down
- Process queue when network recovers
- Don't lose revenue tracking

## Testing

### Unit Tests
- Test profit threshold logic
- Test buyback calculation
- Test burn event creation

### Integration Tests
- Test full buyback flow (with mocks)
- Test error handling
- Test retry logic

### Manual Testing
- Small test buyback (0.1 SOL)
- Verify tokens sent to burn address
- Verify burn tracking
- Verify community notifications

## Security Considerations

### Wallet Security
- Agent wallet should be a dedicated hot wallet
- Use multi-signature for large buybacks (optional)
- Monitor wallet balance and alerts

### Transaction Security
- Verify swap quotes before execution
- Check slippage limits
- Validate burn address before sending

### Audit Trail
- Log all buyback attempts (success and failure)
- Store transaction signatures
- Maintain immutable burn history

## Monitoring & Alerts

### Metrics to Track
- Buyback frequency
- Average buyback size
- Total tokens burned
- Total SOL spent
- Success/failure rate

### Alerts
- Buyback failure (3+ consecutive)
- Insufficient balance
- Unusual buyback patterns
- Network issues

## Dependencies

### Required
- `@solana/web3.js`: Solana connection and transactions
- `@solana/spl-token`: Token operations
- `axios`: Jupiter API calls
- Existing `CopyTrader` service
- Existing `AgentTreasury` service

### Optional
- Database for burn history (currently file-based)
- WebSocket for real-time burn notifications
- Monitoring service (DataDog, etc.)

## Timeline

- **Week 1**: Implement BuybackBurnService
- **Week 2**: Integrate with AgentTreasury
- **Week 3**: Set up burn address and tracking
- **Week 4**: Testing and refinement

## Critical Self-Sustainability Requirements

### Expense Payment Priority
- **Rule**: Expenses MUST be paid before any buybacks
- **Order**: Expenses → Reserve → Buybacks
- **Alert**: If revenue < expenses, system is not sustainable
- **Action**: Focus on increasing volume or reducing expenses

### Fee Revenue Tracking
- **Requirement**: Track all copy trading fees
- **Accuracy**: Must be precise for sustainability
- **Transparency**: Public revenue/expense dashboard
- **Monitoring**: Real-time economic health

### Buyback Execution
- **Fee-Based**: Weekly or bi-weekly (after expenses paid)
- **Profit-Based**: When profit threshold met
- **Priority**: Fee-based is PRIMARY, profit-based is BONUS

## Open Questions

1. What are exact costs for DEXScreener, RPC, hosting? (Need to confirm)
2. Should fee-based buybacks be time-gated? (Proposed: Weekly or bi-weekly)
3. What happens if revenue < expenses? (Proposed: Alert, no buybacks, focus on growth)
4. Should we use a dedicated burn program? (Proposed: Start with system program)
5. How to handle expense overages? (Proposed: Use reserve, then reduce buybacks)
6. What's the minimum viable copy trading volume? (Calculate: Revenue = Expenses)

## Next Steps

1. **Confirm All Expenses**: Get exact costs for DEXScreener, RPC, hosting
2. **Calculate Break-Even**: Determine minimum copy trading volume
3. **Create Fee Tracking**: System to track all copy trading fees
4. **Create Expense Management**: System to pay expenses first
5. **Create BuybackBurnService.ts**: With fee-based and profit-based buybacks
6. **Modify AgentTreasury.ts**: Add fee revenue tracking and expense management
7. **Create BurnTracker.ts**: Track all burns with source (FEE/PROFIT)
8. **Set up burn address**: Configure burn address
9. **Add API endpoints**: Economic health, revenue/expense tracking
10. **Write tests**: Fee-based buyback, expense payment, economic health
11. **Deploy and monitor**: Track sustainability continuously

## Related Documents

- See `17_SELF_SUSTAINING_ECONOMICS.md` for complete economic model
- See `02_TOKENOMICS_DEEP_DIVE.md` for updated tokenomics with fee-based buybacks
- See `10_OPERATIONAL_PROCEDURES.md` for expense management procedures

