# Parimutuel Market - Mainnet Deployment Plan

## ✅ What's Ready

### Contract Updates (Just Made):
- ✅ **Max bet limit:** 1M FTHM (down from 10M)
- ✅ **Routes unified:** `/predictions` → `/markets` everywhere
- ✅ **Navigation fixed:** Nav and URLs both say "markets"

### What's Built:
- ✅ **ParimutuelMarket.sol** - Custom parimutuel contract (not copied)
  - Pure parimutuel math (pool-based, winner-take-all)
  - OpenZeppelin safety patterns (ReentrancyGuard, UUPS, Ownable)
  - Your custom fee split (50% burn / 50% treasury)
  - NFT gating for bets
  - Manual resolution (you click button)

- ✅ **Test suite** - 20+ tests covering all scenarios
- ✅ **Deployment script** - Ready for mainnet

---

## 🎯 Your Current Markets (From UI)

Found in `src/app/[locale]/markets/page.tsx` lines 54-73:

### Market 1:
**Question:** "Will there be more or less than 20 founders by the end of the hackathon?"
- **Category:** CRYPTO
- **Duration:** 24h
- **Mock odds:** 65% YES / 35% NO
- **Mock volume:** $125k

### Market 2:
**Question:** "Will the highest runner reach over 1 million by the end of the hackathon?"
- **Category:** TECH
- **Duration:** 48h
- **Mock odds:** 42% YES / 58% NO
- **Mock volume:** $50k

---

## 🚀 Mainnet Deployment Steps (YOLO Mode)

Since you want to skip testnet and deploy directly to mainnet, here's the streamlined process:

### Step 1: Final Contract Review (5 min)

**Run tests one more time:**
```bash
cd backend
npx hardhat test test/ParimutuelMarket.test.js
```

**Expected:** All 20+ tests pass ✅

---

### Step 2: Deploy to Base Mainnet (10 min)

**Check your deployer wallet has ETH:**
```bash
# Your deployer: 0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126
# Needs: ~$5-10 in ETH for gas
```

**Deploy:**
```bash
npx hardhat run scripts/deploy-prediction-market.cjs --network base
```

**Expected output:**
```
🔮 PARIMUTUEL PREDICTION MARKET DEPLOYMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Deploying with account: 0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126
Account balance: 0.05 ETH

📋 Configuration:
  FATHOM Token: 0x945320509683cfc75190684a8d258e8711353b07
  FATHOM NFT: 0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E
  Treasury: 0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126
  Platform Fee: 3%
  Default Max Bet: 1M FTHM
  Default Min Market Size: 1K FTHM

🔨 Deploying ParimutuelMarket Proxy Contract...

✅ Deployment Successful!
  Proxy Address: 0xABCD1234... ⭐ USE THIS ADDRESS
  Implementation: 0x5678EFGH...

✅ All validations passed!

💾 Deployment info saved to: prediction-market-deployment-1234567890.json

🔐 Verifying Implementation Contract...
✅ Implementation verified!

🎉 DEPLOYMENT COMPLETE!
```

**📝 CRITICAL: Copy the Proxy Address!**

---

### Step 3: Create First Market (5 min)

**Option A: Hardhat Console**
```bash
npx hardhat console --network base
```

```javascript
const market = await ethers.getContractAt(
  "ParimutuelMarket",
  "0xYOUR_PROXY_ADDRESS_HERE"
);

// Create market: "Will there be more than 20 founders?"
await market.createMarket(
  "Will there be more or less than 20 founders by the end of the hackathon?",
  "Official count at closing ceremony. Founders defined as active participants with submitted projects.",
  86400 * 3 // 3 days (adjust based on hackathon end)
);

// Verify
console.log("Total markets:", await market.marketCount());
const m = await market.getMarket(0);
console.log("Market 0:", m.question);
console.log("Ends at:", new Date(Number(m.endTime) * 1000));
```

**Option B: Basescan Write Contract**
1. Go to: `https://basescan.org/address/0xYourProxyAddress#writeProxyContract`
2. Connect wallet (must be deployer)
3. Find `createMarket` function
4. Fill in:
   - **question:** `Will there be more or less than 20 founders by the end of the hackathon?`
   - **description:** `Official count at closing ceremony`
   - **duration:** `259200` (3 days in seconds)
5. Click "Write" → Approve transaction

**Repeat for Market 2:**
```javascript
await market.createMarket(
  "Will the highest runner reach over 1 million by the end of the hackathon?",
  "Based on final leaderboard at hackathon conclusion. Runner = project submission metric.",
  86400 * 2 // 2 days
);
```

---

### Step 4: Update Frontend (10 min)

**A. Update Constants**

Edit: `src/lib/constants.ts`

Add:
```typescript
export const PREDICTION_MARKET_ADDRESS = "0xYOUR_DEPLOYED_PROXY_ADDRESS" as const;
```

**B. Add ABI**

Create: `src/lib/abis/ParimutuelMarket.ts`

```typescript
export const PARIMUTUEL_MARKET_ABI = [
  // Read functions
  "function getCurrentOdds(uint256 marketId) external view returns (uint256 yesOdds, uint256 noOdds, uint256 yesPercent, uint256 noPercent)",
  "function getUserPosition(uint256 marketId, address user) external view returns (uint256 yesBet, uint256 noBet, uint256 potentialPayout)",
  "function getMarket(uint256 marketId) external view returns (tuple(string question, string description, uint256 yesPool, uint256 noPool, uint256 endTime, uint256 createdAt, address creator, bool resolved, bool outcome, bool paused, uint256 totalBettors))",
  "function getActiveMarkets() external view returns (uint256[])",
  "function marketCount() external view returns (uint256)",

  // Write functions
  "function placeBet(uint256 marketId, bool isYes, uint256 amount) external",
  "function claimWinnings(uint256 marketId) external",

  // Owner functions
  "function createMarket(string question, string description, uint256 duration) external returns (uint256)",
  "function resolveMarket(uint256 marketId, bool outcome) external",
  "function setPaused(uint256 marketId, bool paused) external"
] as const;
```

**C. Update BettingModal**

Edit: `src/components/markets/BettingModal.tsx`

```typescript
// Around line 34, replace:
const PREDICTION_MARKET_ADDRESS = "0x0000000000000000000000000000000000000000";

// With:
import { PREDICTION_MARKET_ADDRESS } from '@/lib/constants';
import { PARIMUTUEL_MARKET_ABI } from '@/lib/abis/ParimutuelMarket';
```

```typescript
// Around line 84, replace commented out placeBet with:
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits } from 'viem';

const { writeContract, data: hash } = useWriteContract();

const handlePlaceBet = async () => {
  try {
    // 1. Approve FATHOM spending (you already have this working)
    await writeContract({
      address: FATHOM_TOKEN_ADDRESS,
      abi: erc20Abi,
      functionName: 'approve',
      args: [PREDICTION_MARKET_ADDRESS, parseUnits(betAmount, 18)]
    });

    // Wait for approval
    await waitForTransactionReceipt({ hash });

    // 2. Place bet
    await writeContract({
      address: PREDICTION_MARKET_ADDRESS,
      abi: PARIMUTUEL_MARKET_ABI,
      functionName: 'placeBet',
      args: [
        BigInt(market.id),
        selectedSide === 'YES',
        parseUnits(betAmount, 18)
      ]
    });

    toast.success('Bet placed successfully!');
    closeModal();
  } catch (error) {
    console.error('Bet failed:', error);
    toast.error('Bet failed. Check console.');
  }
};
```

**D. Fetch Real Markets**

Edit: `src/app/[locale]/markets/page.tsx`

Replace hardcoded markets (lines 54-73) with:

```typescript
import { useReadContract, useReadContracts } from 'wagmi';
import { PREDICTION_MARKET_ADDRESS } from '@/lib/constants';
import { PARIMUTUEL_MARKET_ABI } from '@/lib/abis/ParimutuelMarket';

// Get active market IDs
const { data: activeMarketIds } = useReadContract({
  address: PREDICTION_MARKET_ADDRESS,
  abi: PARIMUTUEL_MARKET_ABI,
  functionName: 'getActiveMarkets',
  query: { refetchInterval: 5000 } // Refresh every 5s
});

// Get market details for each ID
const { data: marketsData } = useReadContracts({
  contracts: (activeMarketIds || []).map((id: bigint) => ({
    address: PREDICTION_MARKET_ADDRESS,
    abi: PARIMUTUEL_MARKET_ABI,
    functionName: 'getMarket',
    args: [id]
  })),
  query: { enabled: !!activeMarketIds }
});

// Transform to UI format
const markets: Market[] = (marketsData || []).map((result, index) => {
  if (!result.result || !activeMarketIds) return null;

  const market = result.result;
  const totalPool = market.yesPool + market.noPool;
  const yesPercent = totalPool > 0n
    ? Number((market.yesPool * 100n) / totalPool)
    : 50;

  const timeRemaining = Number(market.endTime) - Math.floor(Date.now() / 1000);
  const hoursRemaining = Math.max(0, Math.floor(timeRemaining / 3600));

  return {
    id: activeMarketIds[index].toString(),
    title: market.question,
    category: 'HACKATHON', // Or parse from description
    endsIn: `${hoursRemaining}h`,
    yesPercent,
    noPercent: 100 - yesPercent,
    volume: `${(Number(totalPool) / 1e18).toFixed(0)}K FTHM`
  };
}).filter(Boolean) as Market[];
```

---

### Step 5: Test Live on Mainnet (15 min)

**Self-Test Checklist:**

1. **Connect Wallet**
   - Use your deployer wallet (has NFT)
   - Switch to Base mainnet
   - Go to `https://yoursite.com/en/markets`

2. **View Markets**
   - Should see 2 real markets (not mock data)
   - Odds should be 50/50 (no bets yet)
   - Timer should count down

3. **Place Test Bet**
   - Click market
   - Choose YES
   - Enter 1000 FTHM (small test)
   - Approve transaction
   - Place bet transaction
   - **Check:** Odds should update to ~100% YES

4. **Invite Friend to Test**
   - Give friend 10K FTHM tokens
   - Friend mints NFT (if they don't have one)
   - Friend places opposite bet (1000 NO)
   - **Check:** Odds should rebalance

5. **Monitor Contract**
   - Go to Basescan: `https://basescan.org/address/0xYourProxyAddress`
   - Click "Events" tab
   - Should see:
     - `MarketCreated` (2 events)
     - `BetPlaced` (your bets)

---

### Step 6: Resolution (After Hackathon)

**When hackathon ends:**

1. **Count the founders** (or check the metric)
   - Example: 23 founders → YES wins

2. **Resolve via Hardhat Console:**
```javascript
const market = await ethers.getContractAt("ParimutuelMarket", "0xYourAddress");

// Market 0: YES wins (>20 founders)
await market.resolveMarket(0, true);

// Market 1: NO wins (didn't reach 1M)
await market.resolveMarket(1, false);
```

3. **Or Resolve via Basescan:**
   - Go to Write Contract
   - Find `resolveMarket`
   - Enter:
     - `marketId`: `0`
     - `outcome`: `true` (for YES) or `false` (for NO)
   - Click "Write"

4. **Announce Winners:**
```
🎉 MARKET RESOLVED!

"Will there be >20 founders?" → YES ✅
- 23 founders counted at ceremony
- YES bettors can claim winnings now!
- NO pool: 40K FTHM distributed to YES winners
- Fee: 1.2K FTHM (600 burned 🔥, 600 to treasury)

Claim your winnings: [link to markets page]
```

5. **Winners Claim:**
   - Users go to markets page
   - Click "Claim Winnings" button
   - Receive payout automatically

---

## 🔐 Safety Limits (Already Built In)

Your contract has these protections:

### Betting Limits:
- ✅ **1M FTHM max** per user (can adjust later)
- ✅ **1K FTHM minimum** total pool before activation
- ✅ **Auto-pause at 95:5 ratio** (prevents manipulation)
- ✅ **NFT gating** (only your NFT holders can bet)

### Admin Controls:
- ✅ **Emergency pause** - You can pause any market
- ✅ **Only you can create markets** (whitelist mode)
- ✅ **Only you can resolve** (manual resolution)
- ✅ **Timelock on resolution** (can't resolve before endTime)

### Economic Safety:
- ✅ **3% fee cap enforced** (can't go higher than 5%)
- ✅ **50/50 burn/treasury split** (matches NFT pattern)
- ✅ **Fully collateralized** (all FTHM locked in contract)
- ✅ **Reentrancy guards** (can't exploit withdrawals)

---

## 🎯 Recommended First Week Strategy

### Day 1 (Deployment):
- Deploy contract
- Create 2 hackathon markets
- Self-test with 1K FTHM bets
- Keep max bet at 1M FTHM

### Day 2 (Soft Launch):
- Announce in Discord (private channel)
- Invite 5-10 trusted community members
- Let them test with small bets (1K-10K FTHM)
- Monitor for any issues

### Day 3 (Public Launch):
- If no issues, announce publicly
- Share on Twitter/Farcaster
- Monitor volume and odds
- Watch for auto-pause triggers

### Day 4-7 (Active Trading):
- Monitor markets daily
- Answer questions in Discord
- Track metrics:
  - Total volume
  - Number of bettors
  - Pool ratios
  - Any auto-pauses

### Post-Hackathon (Resolution):
- Resolve markets based on real outcomes
- Monitor claim transactions
- Calculate metrics:
  - Total fees collected
  - FTHM burned
  - Treasury revenue
  - Winner payouts

---

## 📊 Key Metrics to Track

### During Markets:
```javascript
// Get total volume
const marketCount = await market.marketCount();
let totalVolume = 0n;
for (let i = 0; i < marketCount; i++) {
  const m = await market.getMarket(i);
  totalVolume += m.yesPool + m.noPool;
}
console.log("Total Volume:", ethers.formatEther(totalVolume), "FTHM");

// Get burn stats
const burnAddress = "0x000000000000000000000000000000000000dEaD";
const fathom = await ethers.getContractAt("IERC20", FATHOM_TOKEN_ADDRESS);
const burned = await fathom.balanceOf(burnAddress);
console.log("Total Burned:", ethers.formatEther(burned), "FTHM");
```

### After Resolution:
- **Total fees collected:** 3% of losing pools
- **FTHM burned:** 50% of fees
- **Treasury revenue:** 50% of fees
- **Largest payout:** Biggest winner's claim
- **Participation rate:** NFT holders who bet / Total NFT holders

---

## 🚨 Troubleshooting

### "Transaction failed" when deploying
**Cause:** Not enough ETH for gas

**Fix:**
```bash
# Send ETH to deployer wallet
# Base mainnet gas is cheap (~$0.50 for deployment)
```

---

### "Transfer failed" when betting
**Cause:** User didn't approve FATHOM or insufficient balance

**Fix (in BettingModal):**
```typescript
// Add balance check before bet
const { data: userBalance } = useReadContract({
  address: FATHOM_TOKEN_ADDRESS,
  abi: erc20Abi,
  functionName: 'balanceOf',
  args: [address]
});

if (betAmount > userBalance) {
  toast.error('Insufficient FATHOM balance');
  return;
}
```

---

### "Must hold Fathom NFT" error
**Cause:** User doesn't have NFT

**Fix:** Direct them to mint:
```
Hey! You need a Fathom NFT to bet on markets.
Mint here: [link to mint page]
Cost: 2M FTHM (1M burned, 1M to treasury)
```

---

### Market auto-paused at 95:5 ratio
**Cause:** One side dominated betting (safety feature)

**Options:**
1. **Leave paused** - Wait for outcome, prevents manipulation
2. **Unpause** - If you trust the bets are legitimate:
```javascript
await market.setPaused(marketId, false);
```

---

### "Market still active" when trying to resolve
**Cause:** Trying to resolve before `endTime`

**Fix:** Wait until endTime has passed, or check time:
```javascript
const m = await market.getMarket(0);
const now = Math.floor(Date.now() / 1000);
const timeLeft = m.endTime - now;
console.log("Time left:", timeLeft, "seconds");
```

---

## 💡 Post-Launch Ideas

### Phase 2 Features (If Successful):
1. **Chainlink Integration**
   - Auto-resolve BTC/ETH price markets
   - Cost: ~$5-10 per resolution

2. **NFT-Gated Market Creation**
   - Let NFT holders create markets
   - Require 10K FTHM stake
   - Creator earns 1% of fees

3. **Secondary Trading**
   - Allow early exits via AMM
   - Charge 5% exit fee
   - Keep parimutuel as primary

4. **Leaderboard**
   - Track top bettors
   - Show profit/loss
   - NFT rewards for winners

5. **Mobile App**
   - Native iOS/Android
   - Push notifications for resolutions
   - Faster betting UX

---

## ✅ Final Checklist

Before deployment, verify:

### Contract:
- [ ] Max bet is 1M FTHM (line 147 of ParimutuelMarket.sol)
- [ ] Tests pass (all 20+ tests green)
- [ ] Deployment script has correct addresses
- [ ] FATHOM token: `0x945320509683cfc75190684a8d258e8711353b07`
- [ ] FATHOM NFT: `0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E`
- [ ] Treasury: `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`

### Frontend:
- [ ] Routes unified (`/markets` everywhere)
- [ ] Navigation says "markets" and links to `/markets`
- [ ] BettingModal imports from `@/components/markets/`
- [ ] FATHOM token address is correct in constants

### Deployment:
- [ ] Deployer wallet has 0.01+ ETH on Base mainnet
- [ ] Deployer wallet is: `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`
- [ ] Hardhat network config has Base mainnet

### Post-Deployment:
- [ ] Copy proxy address to constants
- [ ] Create 2 hackathon markets
- [ ] Self-test with small bet
- [ ] Update frontend to fetch real markets
- [ ] Test claim flow after resolution

---

## 🎉 You're Ready to Launch!

**What you have:**
- ✅ Custom parimutuel contract (OpenZeppelin safety, your fee model)
- ✅ 1M FTHM bet cap
- ✅ NFT gating
- ✅ Manual resolution (perfect for hackathon)
- ✅ Unified `/markets` routes
- ✅ Comprehensive tests

**What you need:**
1. Deploy to mainnet (10 min)
2. Create markets (5 min)
3. Update frontend with contract address (10 min)
4. Test with 1K FTHM (5 min)
5. Announce to community

**For hackathon scale:** This is production-ready. Manual resolution is fine. Start with 1M bet cap and scale up if needed.

**Risk level:** LOW for hackathon amounts. You have safety rails. Worst case: pause and resolve early.

---

Good luck! 🚀
