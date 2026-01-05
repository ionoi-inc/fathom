# Multi-Chain Treasury Architecture

## Overview

Fathom operates a **dual-chain agent system** where agents manage both Solana and Base (EVM) wallets simultaneously. The token is deployed on **Base**, but agents operate on **Solana** for copy trading, requiring seamless multi-chain treasury management.

## Key Context

- **Token Chain**: Base (EVM)
- **Agent Operations**: Solana (copy trading, DEX swaps)
- **Zero Dev Buy**: Agents must be self-funding
- **Retake Token**: Existing token relaunched, not pump.fun

## Wallet Architecture

### Agent Wallets

#### FATHM (The Architect)
- **Solana Address**: Derived from Solana keypair
- **EVM Address (Base)**: `0x...` (derived from private key)
- **Purpose**: Token deployment, risk management

#### ABYSS (The Hunter)
- **Solana Address**: Derived from Solana keypair
- **EVM Address (Base)**: `0x...` (derived from private key)
- **Purpose**: Copy trading, aggressive trading

### Wallet Files
- `backend/wallets/FATHM.json` - Solana keypair
- `backend/wallets/ABYSS.json` - Solana keypair
- EVM addresses derived from private keys (see `derive_evm_addresses.ts`)

## Multi-Chain Balance Tracking

### Solana Balances
- **SOL Balance**: Native Solana balance for gas and operations
- **Token Balances**: SPL tokens accumulated from copy trading
- **Revenue**: Copy trading fees accumulated in SOL

### Base (EVM) Balances
- **ETH Balance**: Base ETH for gas and buybacks
- **FATHOM Token Balance**: Agent's token holdings
- **Buyback Funds**: ETH accumulated for token buybacks

## Treasury Management Strategy

### Revenue Collection

#### On Solana (Primary Operations)
- Copy trading fees collected in SOL
- Trading profits accumulated in SOL
- Gas costs paid in SOL

#### On Base (Token Operations)
- Token buybacks executed in ETH
- Token burns on Base
- Fee revenue may need bridging from Solana → Base

### Fund Flow

```
Solana Operations:
  Copy Trading → SOL Fees → Accumulate in Agent Wallet

When Buyback Needed:
  SOL (Solana) → Bridge/Convert → ETH (Base) → Buy FATHOM Token → Burn

Or (Alternative):
  Trade SOL → USDC → Bridge USDC → Base → Buy FATHOM Token → Burn
```

## Multi-Chain Service Architecture

### Required Services

#### 1. Multi-Chain Treasury Service
- **Purpose**: Unified balance tracking across chains
- **Features**:
  - Track SOL balance (Solana)
  - Track ETH balance (Base)
  - Track FATHOM token balance (Base)
  - Track revenue across both chains
  - Calculate total treasury value (USD equivalent)

#### 2. Cross-Chain Bridge Service (Future)
- **Purpose**: Move funds between Solana and Base
- **Methods**:
  - Wormhole Bridge (SOL → ETH)
  - Allbridge (SOL → USDC → Base)
  - CEX Bridge (via exchange API)
  - Manual bridging (for large amounts)

#### 3. Buyback Execution Service
- **Purpose**: Execute token buybacks on Base
- **Flow**:
  1. Calculate buyback amount (fee revenue - expenses)
  2. Check Base ETH balance
  3. If insufficient, trigger bridge from Solana
  4. Execute DEX swap (ETH → FATHOM token) on Base
  5. Burn tokens to burn address

#### 4. Fee Tracking Service (Multi-Chain)
- **Purpose**: Track fees across both chains
- **Metrics**:
  - Copy trading fees (SOL, Solana)
  - Trading profits (SOL, Solana)
  - Gas costs (SOL, Solana + ETH, Base)
  - Expenses (converted to USD equivalent)
  - Net revenue (USD equivalent)

## Implementation Priorities

### Phase 1: Multi-Chain Balance Tracking (Week 1)
- [ ] Extend `AgentTreasury` to track Base balances
- [ ] Add ETH balance tracking (Base)
- [ ] Add FATHOM token balance tracking (Base)
- [ ] Unified treasury status endpoint
- [ ] Total value calculation (USD equivalent)

### Phase 2: Base Buyback Mechanism (Week 2)
- [ ] Fee tracking across both chains
- [ ] Expense tracking and deduction
- [ ] Buyback calculation (fee revenue - expenses)
- [ ] Base DEX integration (Uniswap/PancakeSwap on Base)
- [ ] Buyback execution (ETH → FATHOM token)
- [ ] Burn mechanism (send tokens to burn address)

### Phase 3: Cross-Chain Bridge Integration (Week 3-4)
- [ ] Bridge service structure
- [ ] Bridge amount calculation
- [ ] Manual bridge workflow (for MVP)
- [ ] Automated bridge integration (future)
- [ ] Bridge cost tracking

### Phase 4: Multi-Chain Dashboard (Week 4)
- [ ] Solana balance display
- [ ] Base balance display
- [ ] Unified treasury view
- [ ] Cross-chain revenue tracking
- [ ] Buyback history and tracking

## Data Model

### Multi-Chain Treasury Status

```typescript
interface MultiChainTreasuryStatus {
  solana: {
    solBalance: number;
    tokenBalances: Array<{
      mint: string;
      symbol: string;
      balance: number;
    }>;
    totalValueUsd: number;
  };
  base: {
    ethBalance: number;
    fathomTokenBalance: number;
    totalValueUsd: number;
  };
  revenue: {
    feesCollectedSol: number;
    feesCollectedUsd: number;
    tradingProfitsSol: number;
    tradingProfitsUsd: number;
    totalRevenueUsd: number;
  };
  expenses: {
    solanaGasUsd: number;
    baseGasUsd: number;
    operationsUsd: number;
    totalExpensesUsd: number;
  };
  netRevenue: {
    amountUsd: number;
    availableForBuyback: number;
  };
  totalValueUsd: number;
}
```

## Buyback Execution Flow

### Step 1: Revenue Collection (Solana)
- Copy trading fees → SOL
- Trading profits → SOL
- Track in fee tracking service

### Step 2: Expense Payment
- Calculate expenses (DEXScreener, RPC, hosting, gas)
- Convert to USD equivalent
- Deduct from revenue

### Step 3: Buyback Calculation
- Remaining revenue = Fee revenue - Expenses
- Buyback amount = Remaining revenue × 20%
- Convert to USD value

### Step 4: Cross-Chain Bridge (If Needed)
- Check Base ETH balance
- If insufficient, bridge SOL → ETH
- Use bridge service (manual or automated)

### Step 5: Token Buyback (Base)
- Execute DEX swap: ETH → FATHOM token
- Use Uniswap V3 or PancakeSwap on Base
- Calculate slippage protection

### Step 6: Token Burn
- Send purchased tokens to burn address
- Verify burn transaction
- Update burn tracking

## API Endpoints

### Treasury Status
- `GET /api/treasury/status` - Multi-chain treasury status
- `GET /api/treasury/solana` - Solana balances
- `GET /api/treasury/base` - Base balances

### Buyback
- `GET /api/buyback/status` - Buyback calculation and status
- `POST /api/buyback/execute` - Execute buyback (manual trigger)
- `GET /api/buyback/history` - Buyback history

### Revenue Tracking
- `GET /api/revenue/total` - Total revenue across chains
- `GET /api/revenue/solana` - Solana revenue
- `GET /api/revenue/base` - Base revenue
- `GET /api/expenses/total` - Total expenses

## Frontend Integration

### Dashboard Components

1. **Multi-Chain Balance Display**
   - Solana section: SOL + tokens
   - Base section: ETH + FATHOM token
   - Total value (USD)

2. **Revenue Tracking**
   - Fees collected (Solana, USD equivalent)
   - Trading profits (Solana, USD equivalent)
   - Expenses breakdown
   - Net revenue

3. **Buyback Status**
   - Available for buyback (USD)
   - Base ETH balance
   - Last buyback details
   - Buyback history chart

4. **Cross-Chain Actions**
   - Bridge status (if needed)
   - Manual buyback trigger
   - Bridge cost calculator

## Security Considerations

### Multi-Chain Security
- Private keys secured (env vars, encrypted storage)
- Separate keys for each chain
- Transaction signing on respective chains
- Bridge verification (if automated)

### Buyback Security
- Slippage protection
- Minimum buyback thresholds
- Rate limiting (prevent spam)
- Transaction verification

## Open Questions

1. **Bridge Method**: Manual vs. automated bridging?
   - MVP: Manual bridging (more secure)
   - Future: Automated via Wormhole/Allbridge

2. **Buyback Frequency**: Weekly? Bi-weekly? Monthly?
   - Recommendation: Weekly (after expense payments)

3. **Minimum Buyback Threshold**: What's the minimum USD value?
   - Recommendation: $100 USD minimum

4. **Bridge Costs**: Should bridge costs be deducted from buyback amount?
   - Recommendation: Yes, include in expense tracking

5. **Token Accumulation**: Should agents accumulate tokens on Base before burning?
   - Recommendation: Burn immediately after purchase

## Next Steps

1. **Document Current State**: ✅ This document
2. **Extend AgentTreasury**: Add Base balance tracking
3. **Create Fee Tracking Service**: Multi-chain revenue tracking
4. **Design Buyback Service**: Base DEX integration
5. **Frontend Integration**: Multi-chain dashboard components

