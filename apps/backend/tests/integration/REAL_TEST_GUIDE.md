# Real Integration Test Guide

These tests use **real services** and **actual connections** - no mocks.

## Prerequisites

1. **Solana RPC Access**
   - Set `SOLANA_RPC_URL` in `.env` (defaults to devnet)
   - Can use Helius, QuickNode, or public RPC

2. **Babylon API Key** (Optional)
   - Set `BABYLON_API_KEY` in `.env` for full Babylon tests
   - Tests will skip if not set

3. **Environment Variables**
   ```bash
   SOLANA_RPC_URL=https://api.devnet.solana.com
   BABYLON_API_KEY=your_key_here  # Optional
   OPENAI_API_KEY=your_key_here    # For PersonalityService
   GEMINI_API_KEY=your_key_here    # Optional
   ```

## Running Real Tests

```bash
# Run all real integration tests
npm run test:real

# Run specific test file
npm test -- real-babylon-integration.test.ts

# Run end-to-end test
npm test -- real-end-to-end.test.ts
```

## What Gets Tested

### ✅ Real Solana Connection
- Actual RPC calls
- Real wallet balance checks
- Real token account queries

### ✅ Real Service Integration
- AgentTreasury with actual blockchain queries
- SignalService with real event broadcasting
- CopyTradingNetwork with real trade execution
- PatternAnalyzer with real data analysis

### ✅ Real Data Flow
- Signals broadcast → Subscribers notified
- Copy trades executed → Results recorded
- Patterns learned → Insights generated
- Rewards calculated → Distributed

### ✅ Real End-to-End Flow
Complete cycle:
1. Agent wallet balance check
2. Treasury status retrieval
3. Signal generation and broadcast
4. Wallet subscription
5. Copy trade execution
6. Result recording
7. Pattern analysis
8. Reward calculation
9. Final status check

## Test Files

- **`real-babylon-integration.test.ts`** - Real Babylon.market integration
- **`real-discord-integration.test.ts`** - Real Discord bot integration
- **`real-end-to-end.test.ts`** - Complete real-world flow

## What to Expect

- **Real RPC calls** - May take a few seconds
- **Real API calls** - If API keys are set
- **Real data** - Actual balances, transactions, etc.
- **Real errors** - Network issues, API failures are real

## Notes

- Tests use **devnet** by default (safe for testing)
- Wallets are **generated** for each test run
- No real funds needed (devnet SOL is free)
- Tests are **idempotent** - can run multiple times

## Troubleshooting

### RPC Connection Errors
- Check `SOLANA_RPC_URL` is correct
- Try a different RPC endpoint
- Check network connectivity

### API Key Errors
- Tests will skip if keys not set
- Check `.env` file is loaded
- Verify key format

### Timeout Errors
- Increase timeout in `jest.config.js`
- Check RPC response times
- Some operations take 10-30 seconds

## Success Criteria

All tests should:
- ✅ Connect to real services
- ✅ Execute real operations
- ✅ Return real data
- ✅ Complete without errors
- ✅ Show actual results in console

These tests prove the system works in the **real world**, not just with mocks.

