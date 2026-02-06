# Integration Tests

This directory contains integration tests for the Babylon Token integration system.

## Test Files

- `babylon-integration.test.ts` - Tests for Babylon.market integration
- `discord-token-integration.test.ts` - Tests for Discord bot token features
- `copy-trading-flow.test.ts` - Tests for copy trading network flow
- `treasury-rewards.test.ts` - Tests for treasury and reward distribution

## Running Tests

```bash
# Run all integration tests
npm test -- integration

# Run specific test file
npm test -- babylon-integration.test.ts

# Run with coverage
npm test -- --coverage integration
```

## Test Coverage

### Babylon Integration
- ✅ Service initialization
- ✅ Market fetching
- ✅ Market analysis and prediction
- ✅ Performance tracking
- ✅ End-to-end prediction cycle

### Discord Integration
- ✅ Token verification
- ✅ Signal broadcasting
- ✅ Command handling
- ✅ Treasury integration

### Copy Trading
- ✅ Signal broadcasting flow
- ✅ Copy trade execution
- ✅ Pattern learning
- ✅ Network statistics
- ✅ End-to-end flow

### Treasury & Rewards
- ✅ Treasury management
- ✅ Performance tracking
- ✅ Reward calculation
- ✅ Fund allocation

## Mocking

Tests use mocks for:
- External APIs (Babylon.market, Solana RPC)
- Discord.js client
- On-chain transactions

## Notes

- Tests are designed to run without actual API keys or blockchain connections
- Some tests may need actual service instances for full integration testing
- Performance tests may take longer due to async operations

