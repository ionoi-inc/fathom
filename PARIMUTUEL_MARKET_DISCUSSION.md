# Parimutuel Prediction Market - Pre-Deployment Discussion

## Executive Summary

**Current State:** You have a **production-quality UI with mock data**, excellent wallet infrastructure, and agent trading logic, but **ZERO smart contracts** for the actual parimutuel market mechanism.

**Good News:** Your existing infrastructure (NFT gating, FATHOM token, wallets, agent framework) provides a **solid foundation**.

**Reality Check:** You need **4-6 weeks minimum** of smart contract development, testing, and auditing before any safe mainnet deployment.

---

## 🎯 What You Have (Already Built)

### ✅ Strong Foundation
1. **FathomNFT Contract** - DEPLOYED on Base mainnet
   - Acts as gating mechanism (perfect for prediction markets)
   - Revenue split (50% burn, 50% treasury) already working

2. **FATHOM Token Integration**
   - Used throughout the system
   - Approval flows implemented in UI
   - Agent wallets funded and operational

3. **Production-Ready UI**
   - `BettingModal.tsx` - Beautiful YES/NO betting interface
   - `MarketCard.tsx` - Market display with live odds
   - NFT gating enforcement
   - Transaction tracking

4. **Agent Trading Framework**
   - `AgentTrader.ts` - Kelly Criterion position sizing
   - Intelligence aggregation
   - Edge calculation logic
   - Decision-making patterns

5. **Wallet Infrastructure**
   - Frontend: Wagmi + RainbowKit (Base network)
   - Backend: EVMExecutionService with agent wallets
   - WebSocket real-time updates

### ⚠️ What's Mock/Placeholder
1. **MockGnosisService** - Uses AMM (CPMM) logic, **NOT parimutuel**
2. **Hardcoded markets** - Static data in frontend
3. **Placeholder contract addresses** - `0x0000...` everywhere
4. **No actual bet execution** - Commented out in BettingModal

---

## 🚨 Critical Gaps (Must Build)

### 1. Smart Contracts (PRIORITY 1)

You need **4 new contracts**:

#### A. ParimutuelMarket.sol
**Core Logic:**
```solidity
struct Market {
    uint256 yesPool;      // Total FTHM in YES pool
    uint256 noPool;       // Total FTHM in NO pool
    uint256 endTime;      // Resolution deadline
    bool resolved;
    bool outcome;         // true = YES wins
    uint256 feeRate;      // e.g., 200 = 2%
}

mapping(address => mapping(bool => uint256)) public userBets;
```

**Required Functions:**
- `placeBet(uint256 marketId, bool isYes, uint256 amount)`
- `resolveMarket(uint256 marketId, bool outcome)` (admin/oracle only)
- `claimWinnings(uint256 marketId)`
- `emergencyPause()`

**Safety Features Needed:**
- Reentrancy guards (OpenZeppelin)
- Pool imbalance checks (e.g., reject bets if ratio > 95:5)
- Time locks (can't resolve before endTime)
- Maximum bet size per user
- Minimum pool size before activation

#### B. MarketFactory.sol
**Purpose:** Create and manage markets

**Functions:**
- `createMarket(string question, uint256 duration, address resolver)`
- `getAllMarkets()` → for frontend listing
- `getActiveMarkets()` → filter by status

**Validation:**
- Question length limits (anti-spam)
- Duration constraints (min 1 hour, max 90 days)
- Creator fee (optional, max 1%)

#### C. OracleResolver.sol
**Critical Design Decision Needed:**

**Option 1: Manual Resolution (Simplest)**
```solidity
function resolveMarket(uint256 marketId, bool outcome) external onlyOwner {
    require(block.timestamp >= market.endTime + 24 hours, "Too early");
    // 24h timelock for disputes
}
```
**Pros:** Simple, cheap, fast to build
**Cons:** Requires trust, manual work, potential delays

**Option 2: Chainlink Oracle (Decentralized)**
```solidity
function requestResolution(uint256 marketId, bytes32 jobId) external {
    // Fetch result from Chainlink
}
```
**Pros:** Trustless, automated
**Cons:** Expensive ($5-20 per resolution), complex setup, limited question types

**Option 3: Hybrid (Recommended)**
- Use Chainlink for objective markets (BTC price, on-chain events)
- Use multi-sig manual for subjective markets (predictions, opinions)
- 48h dispute period with staked challenges

**QUESTION FOR YOU:** Which resolution method aligns with your launch timeline and budget?

#### D. FeeDistributor.sol
**Purpose:** Handle platform fees transparently

```solidity
function distributeFees(uint256 amount) external {
    uint256 toBurn = amount / 2;
    uint256 toTreasury = amount - toBurn;

    IERC20(FATHOM).transfer(DEAD_ADDRESS, toBurn);
    IERC20(FATHOM).transfer(treasury, toTreasury);
}
```

**Matches your existing NFT fee pattern** (50/50 split).

---

### 2. Backend Services (PRIORITY 2)

#### A. MarketIndexer.ts
**Purpose:** Listen to contract events and cache state

**Events to Track:**
```typescript
event MarketCreated(uint256 indexed marketId, string question);
event BetPlaced(uint256 indexed marketId, address user, bool isYes, uint256 amount);
event MarketResolved(uint256 indexed marketId, bool outcome);
```

**Storage:**
- PostgreSQL or SQLite (file-based like your paper trading)
- Cache pool ratios for fast frontend queries
- Track user positions for dashboard

#### B. ResolutionService.ts
**Purpose:** Automate market resolution

**Flow:**
```typescript
1. Monitor markets nearing endTime
2. Fetch oracle data (if applicable)
3. Submit resolution transaction
4. Handle disputes
5. Notify winners via Discord/Farcaster (you already have this!)
```

#### C. Replace MockGnosisService
**Current Problem:**
```typescript
// This is AMM logic (WRONG for parimutuel)
const sharesOut = amountAfterFee / odds;
```

**New ParimutuelService:**
```typescript
async placeBet(marketId: string, isYes: boolean, amount: bigint) {
    const market = await this.contract.read.getMarket([BigInt(marketId)]);

    // Calculate current odds BEFORE bet
    const yesOdds = (market.yesPool + market.noPool) / market.yesPool;
    const noOdds = (market.yesPool + market.noPool) / market.noPool;

    // Place bet (odds update on-chain)
    const tx = await this.contract.write.placeBet([
        BigInt(marketId),
        isYes,
        amount
    ]);

    // Return updated odds for UI
}
```

---

### 3. Frontend Integration (PRIORITY 3)

#### Replace Hardcoded Markets
**Current:**
```typescript
// src/app/[locale]/predictions/page.tsx:54
const markets: Market[] = [
    { id: '1', title: 'Will there be...' } // STATIC
];
```

**New:**
```typescript
const { data: markets } = useQuery({
    queryKey: ['markets', 'active'],
    queryFn: async () => {
        const response = await fetch('/api/markets/active');
        return response.json();
    },
    refetchInterval: 5000 // Live updates every 5s
});
```

#### Connect BettingModal to Real Contract
**Current:**
```typescript
// src/components/predictions/BettingModal.tsx:84
const PREDICTION_MARKET_ADDRESS = "0x0000000000000000000000000000000000000000";
// placeBet({...}) // TODO
```

**New:**
```typescript
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits } from 'viem';

const MARKET_CONTRACT = "0x..." as `0x${string}`; // Real deployed address
const MARKET_ABI = [...]; // Your contract ABI

const { writeContract, data: hash } = useWriteContract();

const handlePlaceBet = async () => {
    // 1. Approve FATHOM (you already have this working!)
    await writeContract({
        address: FATHOM_TOKEN_ADDRESS,
        abi: erc20Abi,
        functionName: 'approve',
        args: [MARKET_CONTRACT, parseUnits(betAmount, 18)]
    });

    // 2. Place bet
    await writeContract({
        address: MARKET_CONTRACT,
        abi: MARKET_ABI,
        functionName: 'placeBet',
        args: [BigInt(marketId), selectedSide === 'YES', parseUnits(betAmount, 18)]
    });
};
```

#### Add Position Tracking
**New Component:** `src/components/predictions/MyPositions.tsx`

```typescript
// Read user's bets from contract
const { data: positions } = useReadContract({
    address: MARKET_CONTRACT,
    abi: MARKET_ABI,
    functionName: 'getUserPositions',
    args: [address]
});

// Show:
// - Active bets
// - Potential winnings (calculated from pool ratios)
// - Claimable winnings (for resolved markets)
```

---

## 🔐 Safety Mechanisms Discussion

### Market-Level Safeguards

**QUESTION 1: Pool Imbalance Limits**
What happens if a market becomes 95% YES, 5% NO?

**Options:**
1. **Allow it** - Free market, but risky (potential for manipulation)
2. **Pause betting** - When ratio exceeds 90:10, require admin review
3. **Dynamic fees** - Charge higher fees on the dominant side to discourage imbalance
4. **Bet caps** - Max bet = 10% of smaller pool

**Recommendation:** Start with **Option 2** (pause at 90:10) for safety.

---

**QUESTION 2: Bet Size Limits**
Should there be a maximum bet per user?

**Options:**
1. **No limit** - Whales can dominate markets
2. **Absolute cap** - e.g., 10,000 FTHM max per bet
3. **Relative cap** - Max 20% of current pool size
4. **NFT-tiered limits** - NFT holders get higher limits

**Recommendation:** **Option 3** (20% of pool) prevents single-bet manipulation.

---

**QUESTION 3: Market Creation Controls**
Who can create markets?

**Options:**
1. **Anyone** - Open permissionless creation
2. **NFT holders only** - Aligns with your gating strategy
3. **Whitelist** - Admin-approved creators
4. **Staking required** - Deposit 1000 FTHM to create market (returned after resolution)

**Recommendation:** Start with **Option 3** (whitelist) to ensure quality, then expand.

---

### Resolution Safeguards

**QUESTION 4: Dispute Mechanism**
What if users disagree with resolution?

**Options:**
1. **No disputes** - Admin decision is final (simple but risky)
2. **Stake-based challenges** - Deposit 5000 FTHM to dispute, slashed if wrong
3. **Multi-sig resolution** - Require 3/5 signatures from trusted resolvers
4. **Community vote** - NFT holders vote (complex but decentralized)

**Recommendation:** **Option 2** (staked challenges) with **Option 3** (multi-sig) for final decision.

---

**QUESTION 5: Resolution Timelock**
How long after `endTime` before resolution?

**Options:**
1. **Immediate** - Can resolve right at endTime (fast but error-prone)
2. **24 hours** - Grace period for data verification
3. **48 hours** - Longer safety window
4. **Event-based** - Only after external confirmation (e.g., Chainlink)

**Recommendation:** **24-48 hours** minimum for manual, **immediate** for oracle-based.

---

### Economic Safeguards

**QUESTION 6: Fee Structure**
What's the platform fee?

**Current System (NFT):** 50% burn, 50% treasury from minting

**For Prediction Markets:**
- **Total fee:** 2-5% of losing pool (industry standard)
- **Split:** 50% burn, 50% treasury (consistent with your model)
- **Creator fee:** Optional 0-1% for market creator (incentivizes quality questions)

**Example:**
- Market resolves YES
- NO pool: 10,000 FTHM (losers)
- YES pool: 15,000 FTHM (winners)
- Platform fee (3%): 300 FTHM from NO pool
- Burned: 150 FTHM
- Treasury: 150 FTHM
- Distributed to winners: 9,700 FTHM

**QUESTION:** Does 3% feel right, or prefer 2% (lower) or 5% (higher revenue)?

---

**QUESTION 7: Minimum Market Size**
Should markets have a minimum total pool before activation?

**Options:**
1. **No minimum** - Risk of $10 total markets (not interesting)
2. **1,000 FTHM minimum** - Ensures meaningful liquidity
3. **Creator deposits required** - Creator must bet 500 FTHM to activate

**Recommendation:** **Option 2** - 1,000 FTHM minimum total pool before betting opens.

---

## 🛠️ Technical Architecture Decisions

### Contract Upgrade Strategy

**QUESTION 8: Upgradeable Contracts?**
Your NFT uses UUPS (upgradeable). Should prediction markets?

**Pros of Upgradeable:**
- Fix bugs post-deployment
- Add features without redeployment
- Competitive with evolving market needs

**Cons:**
- Centralization risk (admin can change logic)
- Higher gas costs
- Complexity in auditing

**Recommendation:**
- **Phase 1 (Testnet/Early Mainnet):** Upgradeable for fast iteration
- **Phase 2 (Mature):** Deploy immutable final version, renounce admin

---

### Oracle Integration

**QUESTION 9: Oracle Provider Choice**

**Chainlink Functions (Recommended for Hybrid)**
- **Cost:** ~$5-10 per resolution (LINK token)
- **Capability:** Can fetch ANY web API (price feeds, sports scores, election results)
- **Latency:** 2-5 minutes
- **Setup:** Requires LINK token funding, job configuration

**UMA Optimistic Oracle**
- **Cost:** Cheaper (~$1-2), uses bonding
- **Capability:** Any verifiable data, dispute-based
- **Latency:** 2-hour challenge window
- **Setup:** Moderate complexity

**Manual Multi-Sig**
- **Cost:** Only gas (few cents on Base)
- **Capability:** Any question type
- **Latency:** Depends on signer availability
- **Setup:** Simple, requires trusted signers

**QUESTION:** Budget for oracle costs? Expected resolution frequency?

**Calculation Example:**
- 10 markets/day
- Chainlink at $7/resolution
- Daily cost: $70
- Monthly: $2,100

For early stage, **manual multi-sig** likely better cost/benefit.

---

### Data Storage Strategy

**QUESTION 10: Market Data Persistence**

**Options:**
1. **On-chain only** - All data in contract storage (expensive, slow reads)
2. **Hybrid (Recommended)** - Critical data on-chain, metadata off-chain
3. **The Graph** - Subgraph indexing (decentralized but complex)
4. **Self-hosted DB** - PostgreSQL/SQLite (centralized but fast)

**Recommended Hybrid:**
```
ON-CHAIN (Contract):
- Pool balances (yesPool, noPool)
- User bets (mapping)
- Resolution status
- Critical timestamps

OFF-CHAIN (Database):
- Market metadata (question, description, category)
- Historical odds snapshots
- User statistics
- Leaderboards
```

**Your paper trading already uses file-based storage** - could extend that pattern.

---

## 📋 Deployment Checklist

### Phase 1: Development (Week 1-2)
- [ ] Write ParimutuelMarket.sol with safety features
- [ ] Write MarketFactory.sol
- [ ] Write OracleResolver.sol (choose manual/oracle/hybrid)
- [ ] Write comprehensive unit tests (Hardhat + Waffle)
- [ ] Test edge cases:
  - [ ] Pool imbalance (95:5 ratio)
  - [ ] Dust bets (0.0001 FTHM)
  - [ ] Concurrent bets (race conditions)
  - [ ] Reentrancy attacks
  - [ ] Integer overflow/underflow

### Phase 2: Testnet Deployment (Week 3)
- [ ] Deploy to Base Sepolia testnet
- [ ] Verify contracts on Basescan
- [ ] Create 3-5 test markets with real questions
- [ ] Invite 5-10 testers to place bets
- [ ] Test full lifecycle:
  - [ ] Market creation
  - [ ] Bet placement
  - [ ] Resolution (both YES and NO outcomes)
  - [ ] Winnings claim
  - [ ] Fee distribution
- [ ] Monitor for bugs, gas issues, UX friction

### Phase 3: Backend Integration (Week 3-4)
- [ ] Build MarketIndexer (listen to events)
- [ ] Build ResolutionService (automate resolution)
- [ ] Build API endpoints:
  - [ ] `GET /api/markets/active`
  - [ ] `GET /api/markets/:id`
  - [ ] `GET /api/users/:address/positions`
  - [ ] `POST /api/markets/create` (admin)
  - [ ] `POST /api/markets/:id/resolve` (admin/oracle)
- [ ] WebSocket integration for live odds
- [ ] Connect to Discord bot (resolution announcements)

### Phase 4: Frontend Integration (Week 4)
- [ ] Replace hardcoded markets with API calls
- [ ] Connect BettingModal to real contract
- [ ] Add Position Dashboard component
- [ ] Add Claim Winnings button
- [ ] Add Market Creation form (if permissioned)
- [ ] Test on testnet with real wallets

### Phase 5: Security Audit (Week 5-6)
**CRITICAL:** Do NOT skip this for mainnet.

**Options:**
1. **Internal Review** - Free, but risky for high-value markets
2. **Community Audit** - Post on Code4rena/Sherlock ($5k-15k)
3. **Professional Audit** - Firm like OpenZeppelin, Trail of Bits ($20k-50k)

**Minimum for Launch:**
- [ ] Static analysis (Slither, Mythril)
- [ ] Test coverage >90%
- [ ] External security review (even if informal)
- [ ] Bug bounty program ($500-5000 rewards)

### Phase 6: Mainnet Launch (Week 7+)
- [ ] Deploy to Base mainnet with PAUSED state
- [ ] Verify all contracts on Basescan
- [ ] Test with small amounts (admin wallets)
- [ ] Create first market with 100 FTHM max bet
- [ ] Gradual rollout:
  - [ ] Week 1: 1,000 FTHM max bet limit
  - [ ] Week 2: 5,000 FTHM max bet limit
  - [ ] Week 3: 10,000 FTHM max bet limit
  - [ ] Month 2: Remove limits (if no issues)

---

## 💰 Cost Estimates

### Development Costs (If DIY)
- **Smart contracts:** 40-80 hours ($0 if you do it)
- **Testing & debugging:** 20-40 hours
- **Backend services:** 20-30 hours
- **Frontend integration:** 10-20 hours
- **Total:** ~90-170 hours of dev work

### External Costs
- **Security audit:** $5,000 - $50,000 (depending on depth)
- **Oracle costs:** $0 (manual) to $2,100/month (Chainlink)
- **Testnet FTHM:** Free (you can mint)
- **Testnet ETH:** Free (Base Sepolia faucet)
- **Mainnet gas (deployment):** ~$50-200 (Base is cheap)

### Ongoing Costs
- **Server hosting:** $20-100/month (backend indexer)
- **Oracle fees:** $0-2,100/month (if using Chainlink)
- **Monitoring/alerts:** $0-50/month (optional)

---

## 🚀 Launch Strategy Options

### Option A: Minimal Viable Launch (Fastest - 4 weeks)
**Scope:**
- Manual resolution only (no oracle)
- Whitelist market creation (5-10 curated markets)
- 1,000 FTHM max bet limit
- Simple admin panel

**Pros:**
- Fast to market
- Low complexity
- Cheap to operate

**Cons:**
- Requires manual work
- Limited scalability
- Trust assumptions

**Best for:** Testing market fit, early community engagement

---

### Option B: Decentralized Launch (Robust - 8 weeks)
**Scope:**
- Chainlink oracle integration
- Permissionless market creation (with staking)
- No bet limits (only pool ratio checks)
- Multi-sig resolution for disputes

**Pros:**
- Trustless
- Scalable
- Competitive with Polymarket

**Cons:**
- Higher costs
- More complexity
- Longer timeline

**Best for:** Long-term product, serious trading volume

---

### Option C: Hybrid Launch (Recommended - 6 weeks)
**Scope:**
- Manual resolution with 48h timelock
- NFT-gated market creation
- 10,000 FTHM max bet, 90:10 ratio pause
- Staked disputes ($1000 FTHM to challenge)

**Pros:**
- Balanced risk/reward
- Manageable workload
- Can upgrade to full decentralization later

**Cons:**
- Some centralization (mitigated by timelocks)
- Moderate complexity

**Best for:** Your current setup and resources

---

## ❓ Key Questions for You

### 1. Timeline & Resources
- **How quickly do you want to launch?** (4 weeks minimal vs 8 weeks robust)
- **Are you doing the smart contract work yourself?** (If not, budget for contractor)
- **Can you dedicate time to manual resolutions?** (Or need automation)

### 2. Market Strategy
- **Who should create markets?** (Anyone, NFT holders, whitelist)
- **What categories to start with?** (Crypto, sports, politics, general)
- **How many markets at launch?** (5-10 curated vs 50+ permissionless)

### 3. Economic Model
- **Platform fee percentage?** (2%, 3%, 5%)
- **Minimum market size?** (500, 1000, 5000 FTHM)
- **Maximum bet limits?** (Absolute cap or pool-relative)
- **Creator incentives?** (0-1% creator fee)

### 4. Safety & Trust
- **Resolution method?** (Manual, oracle, hybrid)
- **Dispute mechanism?** (None, staked challenges, community vote)
- **Upgrade strategy?** (Immutable, upgradeable, time-limited admin)

### 5. Technical Decisions
- **Oracle provider?** (Chainlink, UMA, manual, hybrid)
- **Database choice?** (PostgreSQL, SQLite, The Graph)
- **Audit approach?** (Internal, community, professional)

---

## 📊 Risk Assessment

### HIGH RISK (Must Address)
🔴 **No smart contracts** - Core blocker, requires 2-4 weeks minimum
🔴 **No resolution mechanism** - Need oracle or manual system
🔴 **No safety audits** - CRITICAL for mainnet with real funds

### MEDIUM RISK (Should Address)
🟡 **Pool manipulation** - Need bet limits and imbalance checks
🟡 **Dispute handling** - Need timelock and challenge mechanism
🟡 **Gas optimization** - Base is cheap, but still optimize for UX

### LOW RISK (Can Defer)
🟢 **Advanced features** - AMM exit, secondary markets, etc.
🟢 **Full decentralization** - Can start semi-centralized
🟢 **Mobile app** - Web app sufficient for launch

---

## 🎯 Recommended Next Steps

### Immediate (This Week)
1. **Answer the key questions above** - Define your launch strategy
2. **Choose resolution method** - Manual/Oracle/Hybrid
3. **Set economic parameters** - Fees, limits, minimums
4. **Review existing code** - Familiarize with your NFT contract pattern

### Week 1-2 (Contract Development)
5. **Write ParimutuelMarket.sol** - Use your NFT contract as template
6. **Write tests** - Cover all edge cases
7. **Deploy to testnet** - Base Sepolia
8. **Create test markets** - Try full lifecycle

### Week 3-4 (Integration)
9. **Build backend indexer** - Listen to contract events
10. **Update frontend** - Connect to real contracts
11. **Internal testing** - You + team try breaking it
12. **External testing** - 5-10 trusted users

### Week 5-6 (Security & Launch)
13. **Security review** - At minimum, static analysis + peer review
14. **Deploy to mainnet (PAUSED)** - With low limits
15. **Gradual rollout** - Start with 1 market, 100 FTHM max bet
16. **Monitor & iterate** - Fix issues, adjust parameters

---

## 📞 What to Discuss Right Now

I recommend we focus the discussion on:

### 1. **Launch Timeline**
When do you want this live? This determines everything else.

### 2. **Resolution Strategy**
This is the biggest architectural decision. I can help implement any of:
- Manual with multi-sig (simplest, cheapest)
- Chainlink integration (robust, expensive)
- Hybrid approach (recommended)

### 3. **Market Controls**
Should we start permissioned (you create markets) or permissionless?

### 4. **Economic Parameters**
Let's lock in:
- Platform fee % (I suggest 3%)
- Minimum market size (I suggest 1000 FTHM)
- Maximum bet limits (I suggest 20% of pool or 10k FTHM, whichever is lower)

### 5. **Development Ownership**
Are you writing the smart contracts, or do you need me to scaffold them?

---

## 💡 My Recommendation

**For your situation (solo dev, existing infrastructure, real product), I recommend:**

**Phase 1 Launch (Week 6):**
- **Contracts:** ParimutuelMarket + MarketFactory (no oracle yet)
- **Resolution:** Manual 3/5 multi-sig (you + 4 trusted community members)
- **Market creation:** Whitelist only (you create 5-10 great markets)
- **Safety:** 90:10 ratio pause, 10k FTHM max bet, 48h resolution timelock
- **Audit:** Community review + static analysis + bug bounty ($500-2000)

**Phase 2 Expansion (Month 2-3):**
- Add Chainlink oracle for objective markets
- Open NFT-gated market creation (with staking)
- Increase bet limits based on usage
- Professional audit if TVL > $50k

**Phase 3 Full Decentralization (Month 4-6):**
- Deploy immutable final version
- Renounce upgrade admin
- Launch governance token (if desired)
- Add secondary trading markets

This balances speed, safety, and scalability.

---

**Ready to discuss specifics?** Let me know which areas you want to dive into first.
