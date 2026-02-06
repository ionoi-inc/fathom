# Fathom Testing Guide

This document outlines all testing infrastructure for the Fathom project.

## Test Directory Structure

```
backend/
├── test/                           # Unit & integration tests
│   ├── FathomStaking.test.js      # Staking contract tests
│   └── ParimutuelMarket.test.js   # Prediction market tests
│
└── tests/                          # E2E & manual testing suites
    └── lp-claiming/                # LP fee claiming flow tests
        ├── README.md               # Detailed LP claiming test guide
        ├── contracts/              # Mock contracts for testing
        │   ├── TestFathomToken.sol
        │   ├── TestWETH.sol
        │   ├── MockUniswapV3PositionManager.sol
        │   └── MockUniswapV3SwapRouter.sol
        ├── scripts/                # Test execution scripts
        │   ├── start-local-node.cjs
        │   ├── run-all-tests.cjs
        │   ├── test-deploy-tokens.cjs
        │   ├── test-distribute-tokens.cjs
        │   ├── test-setup-uniswap.cjs
        │   └── test-lp-claiming-flow.cjs
        └── data/                   # Test data (gitignored)
            ├── local-wallets.json
            └── local-deployments.json
```

## Test Categories

### 1. Unit Tests (`test/`)

Hardhat tests for individual smart contracts.

**Run unit tests:**
```bash
cd backend
npx hardhat test
```

**Run specific test:**
```bash
npx hardhat test test/FathomStaking.test.js
```

**Tests:**
- `FathomStaking.test.js` - Staking contract functionality
- `ParimutuelMarket.test.js` - Prediction market mechanics

### 2. LP Claiming Tests (`tests/lp-claiming/`)

End-to-end testing for Uniswap V3 LP fee claiming and distribution flow.

**Quick start:**
```bash
# Terminal 1 - Start local node
cd backend
node tests/lp-claiming/scripts/start-local-node.cjs

# Terminal 2 - Run tests
cd backend
node tests/lp-claiming/scripts/run-all-tests.cjs
```

**See:** `tests/lp-claiming/README.md` for detailed guide.

## Adding New Tests

### Adding Unit Tests

1. Create test file in `test/` directory
2. Follow existing test patterns (FathomStaking.test.js)
3. Run with `npx hardhat test test/YourTest.test.js`

### Adding Integration Tests

1. Create new directory under `tests/` for your test suite
2. Include a README.md explaining what's being tested
3. Organize contracts, scripts, and data into subdirectories
4. Update this TESTING.md file

## Test Networks

### Local (Hardhat)
- **RPC:** http://127.0.0.1:8545
- **Chain ID:** 31337
- **Use for:** Unit tests, local integration tests

### Base Sepolia (Testnet)
- **RPC:** https://base-sepolia-rpc.publicnode.com
- **Chain ID:** 84532
- **Use for:** Pre-deployment testing with real contracts

### Base Mainnet
- **RPC:** https://mainnet.base.org
- **Chain ID:** 8453
- **Use for:** Production

## Environment Variables for Testing

```bash
# .env file
BASE_RPC_URL=https://mainnet.base.org
BASE_SEPOLIA_RPC_URL=https://base-sepolia-rpc.publicnode.com

# For LP claiming tests
RETAKE_PRIVATE_KEY=0x...           # Wallet that receives LP fees
FATHOM_EVM_PRIVATE_KEY=0x...       # Main Fathom wallet

# For local testing (auto-generated)
# See tests/lp-claiming/data/local-wallets.json
```

## Pre-Deployment Checklist

Before deploying to mainnet:

- [ ] All unit tests passing (`npx hardhat test`)
- [ ] LP claiming flow tested locally
- [ ] Staking contract tested on testnet
- [ ] Prediction markets tested on testnet
- [ ] Security audit completed
- [ ] Gas optimization reviewed
- [ ] Access controls verified
- [ ] Emergency pause mechanisms tested

## Test Coverage

Run coverage reports:
```bash
cd backend
npx hardhat coverage
```

## Continuous Integration

Currently manual testing. CI/CD pipeline coming soon.

## Support & Troubleshooting

### Common Issues

**"Local node not running"**
- Start node: `node tests/lp-claiming/scripts/start-local-node.cjs`

**"Cannot find module"**
- Run: `npm install` in backend directory

**"Insufficient funds"**
- Restart local node for fresh wallets with 10k ETH

**Test contracts out of sync**
- Delete artifacts: `rm -rf cache/ artifacts/`
- Recompile: `npx hardhat compile`

## Contributing

When adding tests:
1. Document what you're testing
2. Include setup/teardown
3. Use descriptive test names
4. Add README for complex test suites
5. Update this TESTING.md

## Related Documentation

- `tests/lp-claiming/README.md` - LP claiming test guide
- `scripts/README.md` - Deployment scripts
- `contracts/README.md` - Smart contract documentation
