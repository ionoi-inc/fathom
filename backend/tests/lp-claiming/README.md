# Local Testing Guide for LP Fee Claiming

This guide explains how to test the LP fee claiming and staking distribution flow on a local Hardhat node.

## Overview

The test suite simulates the complete flow of claiming Uniswap V3 LP fees, swapping tokens, and distributing to the staking contract:

1. **Claim LP Fees** - Collect accumulated WETH fees from Uniswap V3 position
2. **Swap WETH → FATHOM** - Convert WETH to FATHOM using Uniswap router
3. **Distribute to Staking** - Call `distributeFees()` on staking contract
4. **Verify Distribution** - Confirm 60% to stakers, 25% to treasury, 15% burned

## Quick Start

### Terminal 1: Start Local Node

```bash
cd backend
node scripts/start-local-node.cjs
```

This will:
- Start Hardhat local node on http://127.0.0.1:8545
- Save wallet info to `test/local-wallets.json`
- Keep running until you stop it (Ctrl+C)

### Terminal 2: Run Tests

```bash
cd backend
node scripts/run-all-tests.cjs
```

This automatically runs all test scripts in sequence:
1. Deploy test tokens (WETH, FATHOM)
2. Distribute tokens to test wallets
3. Deploy mock Uniswap V3 contracts
4. Create LP position and simulate fees
5. Test complete claiming flow

## Manual Testing

If you want to run scripts individually:

### Step 1: Deploy Tokens
```bash
npx hardhat run scripts/test-deploy-tokens.cjs --network localhost
```

### Step 2: Distribute Tokens
```bash
npx hardhat run scripts/test-distribute-tokens.cjs --network localhost
```

### Step 3: Setup Uniswap V3
```bash
npx hardhat run scripts/test-setup-uniswap.cjs --network localhost
```

### Step 4: Test LP Claiming Flow
```bash
npx hardhat run scripts/test-lp-claiming-flow.cjs --network localhost
```

## Test Files Generated

After running the test suite, these files are created:

### `test/local-wallets.json`
Contains wallet addresses and private keys from local node:
```json
{
  "rpcUrl": "http://127.0.0.1:8545",
  "chainId": 31337,
  "wallets": [
    {
      "index": 0,
      "address": "0x...",
      "privateKey": "0x..."
    }
  ]
}
```

### `test/local-deployments.json`
Contains deployed contract addresses:
```json
{
  "network": "localhost",
  "chainId": 31337,
  "contracts": {
    "TestWETH": "0x...",
    "TestFathomToken": "0x...",
    "MockUniswapV3PositionManager": "0x...",
    "MockUniswapV3SwapRouter": "0x..."
  },
  "lpPosition": {
    "tokenId": "1",
    "owner": "0x...",
    "token0": "0x...",
    "token1": "0x..."
  }
}
```

## Test Contracts

### TestFathomToken.sol
- Simple ERC20 with 1B initial supply
- `mint()` function for testing

### TestWETH.sol
- Wrapped ETH implementation
- `deposit()` and `withdraw()` functions
- `mint()` function for testing

### MockUniswapV3PositionManager.sol
- Simplified Uniswap V3 Position Manager
- `mint()` - Create LP positions
- `collect()` - Claim fees
- `addFees()` - Test helper to simulate fee accumulation

### MockUniswapV3SwapRouter.sol
- Simplified swap router
- Fixed exchange rate: 1 WETH = 1000 FATHOM
- `exactInputSingle()` - Execute swaps

## Test Wallets

The local node provides 20 test wallets with 10,000 ETH each:

- **Wallet #0** (Deployer) - Deploys all contracts
- **Wallet #1** (LP Creator) - Creates the LP position, owns the NFT
- **Wallet #2** (RETAKE Wallet) - Receives fees, performs swaps
- **Wallet #3** (Fathom Wallet) - Treasury for staking contract
- **Wallets #4-19** - Available for additional testing

## Expected Test Results

### Step 1: LP Fee Claiming
```
Position #1 unclaimed fees:
  Token0 (WETH): 1.0
  Token1 (FATHOM): 100.0

✅ Claimed fees:
  WETH: 1.0
  FATHOM: 100.0
```

### Step 2: WETH → FATHOM Swap
```
✅ Swap complete:
  WETH in: 1.0
  FATHOM out: 1000.0

Exchange rate: 1 WETH = 1000 FATHOM
```

### Step 3: Staking Distribution (Future)
```
✅ Fees distributed:
  Stakers (60%): 600.0 FATHOM
  Treasury (25%): 250.0 FATHOM
  Burned (15%): 150.0 FATHOM
```

## Troubleshooting

### Error: "Local node not running"
**Solution:** Start the local node first in a separate terminal:
```bash
node scripts/start-local-node.cjs
```

### Error: "Wallet info file not found"
**Solution:** The local node hasn't saved wallet info yet. Wait a few seconds after starting the node.

### Error: "Deployment file not found"
**Solution:** Run the test scripts in order, starting with `test-deploy-tokens.cjs`

### Error: "Insufficient funds"
**Problem:** Test wallet ran out of ETH
**Solution:** Restart the local node to get fresh wallets with 10,000 ETH each

## Next Steps

After verifying the LP claiming flow works:

1. Deploy staking contract to local node
2. Test `distributeFees()` function
3. Verify fee splits (60/25/15)
4. Integrate into `ClankerLPClaimer.ts` service
5. Test with real mainnet contracts on testnet
6. Deploy to production

## File Structure

```
backend/
├── contracts/
│   ├── TestFathomToken.sol          # Test ERC20 token
│   ├── TestWETH.sol                  # Test wrapped ETH
│   ├── MockUniswapV3PositionManager.sol
│   └── MockUniswapV3SwapRouter.sol
├── scripts/
│   ├── start-local-node.cjs         # Start local node
│   ├── run-all-tests.cjs            # Master test runner
│   ├── test-deploy-tokens.cjs       # Deploy test tokens
│   ├── test-distribute-tokens.cjs   # Fund test wallets
│   ├── test-setup-uniswap.cjs       # Deploy Uniswap mocks
│   └── test-lp-claiming-flow.cjs    # End-to-end test
└── test/
    ├── README.md                     # This file
    ├── local-wallets.json           # Generated wallet info
    └── local-deployments.json       # Generated deployment info
```

## Notes

- All test contracts are simplified versions for local testing only
- Real Uniswap V3 contracts are much more complex
- Mock router uses fixed exchange rate (1:1000) instead of real AMM pricing
- This tests the integration flow, not the actual smart contract logic
- Before mainnet: Test with real Uniswap contracts on Base testnet

## Support

If you encounter issues:
1. Check that local node is running
2. Verify all dependencies are installed (`npm install`)
3. Clear test files and restart: `rm -rf test/*.json`
4. Check Hardhat console output for errors
