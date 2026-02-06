# Local Testnet Setup Guide

Complete guide for running a local Hardhat testnet with all contracts deployed.

## Quick Start (3 Steps)

### Step 1: Start Hardhat Node

Open a terminal and run:

```bash
cd backend
npx hardhat node
```

**Keep this terminal open!** It will display:
- RPC endpoint: `http://127.0.0.1:8545`
- Test account addresses and private keys
- Live transaction logs

### Step 2: Deploy Contracts (New Terminal)

In a **new terminal**, run:

```bash
cd backend
npx hardhat run scripts/deploy-local.cjs --network localhost
```

This will:
- ✅ Deploy FATHOM token (1 billion supply)
- ✅ Deploy FATHOM NFT contract
- ✅ Deploy ParimutuelMarket contract
- ✅ Deploy FathomStaking contract
- ✅ Distribute 100k FTHM to 3 test users
- ✅ Mint NFTs to test users
- ✅ Create 3 test markets
- ✅ Place some test bets

### Step 3: View Account Info

To see all test accounts with private keys:

```bash
npx hardhat run scripts/start-local-testnet.cjs --network localhost
```

---

## Test Accounts

Hardhat provides **10 default accounts**, each with **10,000 ETH**.

### Account #0 (Deployer)
```
Address:     0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
Private Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

### Account #1 (User 1 - Has FTHM & NFT)
```
Address:     0x70997970C51812dc3A010C7d01b50e0d17dc79C8
Private Key: 0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d
```

### Account #2 (User 2 - Has FTHM & NFT)
```
Address:     0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC
Private Key: 0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a
```

### Account #3 (User 3 - Has FTHM & NFT)
```
Address:     0x90F79bf6EB2c4f870365E785982E1f101E93b906
Private Key: 0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6
```

### Account #4 (Treasury)
```
Address:     0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65
Private Key: 0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a
```

[See full list: run `start-local-testnet.cjs`]

---

## Import into MetaMask

### 1. Add Localhost Network

In MetaMask:
1. Click network dropdown → "Add Network"
2. Click "Add a network manually"
3. Fill in:
   - **Network Name:** Localhost 8545
   - **RPC URL:** `http://127.0.0.1:8545`
   - **Chain ID:** `31337`
   - **Currency Symbol:** ETH
4. Click "Save"

### 2. Import Test Accounts

1. Click account icon → "Import Account"
2. Paste any private key from above
3. Repeat for multiple accounts

**Recommended setup:**
- Account #1: For testing betting as User 1
- Account #2: For testing betting as User 2
- Account #3: For testing betting as User 3
- Account #0: For admin actions (resolving markets, etc.)

---

## Using the Console

Interactive Hardhat console for testing:

```bash
npx hardhat console --network localhost
```

### Example Commands

```javascript
// Get contract addresses from deployment
const fs = require('fs');
const deployment = JSON.parse(fs.readFileSync('./deployments/localhost-latest.json'));

// Connect to FATHOM token
const token = await ethers.getContractAt("MockToken", deployment.contracts.fathomToken);
const balance = await token.balanceOf("0x70997970C51812dc3A010C7d01b50e0d17dc79C8");
console.log("Balance:", ethers.formatEther(balance), "FTHM");

// Connect to market
const market = await ethers.getContractAt("ParimutuelMarket", deployment.contracts.parimutuelMarket);

// View market details
const m = await market.getMarket(0);
console.log("Market 0:", m.question);
console.log("YES pool:", ethers.formatEther(m.yesPool));
console.log("NO pool:", ethers.formatEther(m.noPool));

// Get current odds
const [yesOdds, noOdds, yesPercent, noPercent] = await market.getCurrentOdds(0);
console.log(`YES: ${yesPercent}% (${yesOdds/100}x odds)`);
console.log(`NO: ${noPercent}% (${noOdds/100}x odds)`);

// Place a bet (as Account #0)
const [deployer] = await ethers.getSigners();
await token.approve(deployment.contracts.parimutuelMarket, ethers.parseEther("10000"));
await market.placeBet(0, true, ethers.parseEther("10000"));
```

---

## Frontend Integration

### Update Environment Variables

After deployment, update `.env.local`:

```bash
# Copy these from deployment output
NEXT_PUBLIC_FATHOM_TOKEN_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
NEXT_PUBLIC_FATHOM_NFT_ADDRESS=0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512
NEXT_PUBLIC_PREDICTION_MARKET_ADDRESS=0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0
NEXT_PUBLIC_STAKING_ADDRESS=0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9

# Local network
NEXT_PUBLIC_CHAIN_ID=31337
NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8545
```

### Configure Wagmi/RainbowKit

Update `src/lib/wagmi.ts` or your config:

```typescript
import { localhost } from 'wagmi/chains';

export const config = createConfig({
  chains: [localhost], // Add localhost
  // ... other config
});
```

### Start Frontend

```bash
npm run dev
```

The frontend will connect to your local contracts!

---

## Testing Scenarios

### Scenario 1: Full Betting Flow

1. **Connect as User 1** (Account #1)
2. **View Markets** - See 3 active markets
3. **Check Balance** - Should have ~70k FTHM remaining (started with 100k, bet 30k)
4. **Place New Bet** - Bet 5k FTHM on Market #2
5. **View Position** - Check potential payout

### Scenario 2: Market Resolution

1. **Connect as Deployer** (Account #0)
2. **Wait for Market End** - Or use `time.increase()` in console
3. **Resolve Market:**
   ```javascript
   const market = await ethers.getContractAt("ParimutuelMarket", marketAddress);
   await market.resolveMarket(0, true); // YES wins
   ```
4. **Connect as Winner** (User who bet YES)
5. **Claim Winnings** - Use frontend or console

### Scenario 3: Multiple Users

1. **Import 3 accounts** into MetaMask
2. **Switch between accounts** to simulate different users
3. **Each user bets** on different sides
4. **Observe odds changing** in real-time

---

## Useful Commands

### Reset Everything (Fresh Start)

```bash
# Terminal 1 (kill hardhat node)
Ctrl+C

# Restart
npx hardhat node

# Terminal 2 (redeploy)
npx hardhat run scripts/deploy-local.cjs --network localhost
```

### Check Deployment Status

```bash
cat deployments/localhost-latest.json
```

### Run Specific Tests

```bash
# Test against local node
npx hardhat test --network localhost

# Or specific test file
npx hardhat test test/ParimutuelMarket.test.js --network localhost
```

### View Live Logs

The hardhat node terminal shows:
- Every transaction
- Gas used
- Contract calls
- Event emissions

---

## Troubleshooting

### "Network connection lost"

**Cause:** Hardhat node stopped or restarted

**Fix:**
1. Check hardhat node terminal is running
2. Restart hardhat node: `npx hardhat node`
3. Redeploy: `npx hardhat run scripts/deploy-local.cjs --network localhost`

### "Nonce too high"

**Cause:** MetaMask nonce out of sync after resetting network

**Fix:**
1. MetaMask → Settings → Advanced
2. Click "Clear activity tab data"
3. Refresh page

### "Insufficient funds"

**Cause:** Test account ran out of ETH or FTHM

**Fix:**
```javascript
// In console
const token = await ethers.getContractAt("MockToken", tokenAddress);
const [deployer] = await ethers.getSigners();
await token.transfer("0xUSER_ADDRESS", ethers.parseEther("100000"));
```

### Contract addresses changed

**Cause:** Redeployed contracts

**Fix:**
1. Check `deployments/localhost-latest.json`
2. Update frontend `.env.local` with new addresses
3. Restart frontend: `npm run dev`

---

## Advanced: Time Manipulation

Test market expiration without waiting:

```javascript
// In console
const { time } = require("@nomicfoundation/hardhat-network-helpers");

// Fast forward 7 days
await time.increase(7 * 24 * 60 * 60);

// Now you can resolve the market
const market = await ethers.getContractAt("ParimutuelMarket", marketAddress);
await market.resolveMarket(0, true);
```

---

## Summary

**Start Testnet:**
```bash
# Terminal 1
npx hardhat node

# Terminal 2
npx hardhat run scripts/deploy-local.cjs --network localhost
```

**View Accounts:**
```bash
npx hardhat run scripts/start-local-testnet.cjs --network localhost
```

**Console:**
```bash
npx hardhat console --network localhost
```

**Frontend:**
1. Update `.env.local` with deployed addresses
2. `npm run dev`
3. Import test accounts into MetaMask
4. Connect and test!

---

Happy testing! 🚀
