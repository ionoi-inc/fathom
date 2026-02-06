# Staking Fee Distribution - Security Model

## 🔐 Security-First Architecture

Based on your security requirements, the system has been redesigned with a **two-wallet architecture**:

### Key Security Principle

**Your Fathom wallet private key is ONLY used for final distribution to the staking contract. It is NEVER used for claiming rewards from external sources.**

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                     REWARD SOURCES                          │
├─────────────────────────────────────────────────────────────┤
│  Uniswap LP Fees  │  Agent Profits  │  Prediction Markets   │
└─────────┬───────────────────┬────────────────────┬──────────┘
          │                   │                    │
          │ (Anyone can      │ (Anyone can        │ (Direct to
          │  trigger claim)  │  trigger)          │  Fathom wallet)
          │                   │                    │
          └───────────────────┴────────────────────┘
                              │
                ┌─────────────▼──────────────┐
                │      FATHOM WALLET         │
                │   (Your secure wallet)     │
                │  Receives all rewards      │
                └─────────────┬──────────────┘
                              │
                  (Backend monitors balance)
                              │
                ┌─────────────▼──────────────┐
                │  StakingFeeDistributor     │
                │  - Detects balance changes │
                │  - Calculates % to stakers │
                │  - Uses private key HERE   │
                └─────────────┬──────────────┘
                              │
                 ┌────────────▼──────────────┐
                 │   FathomStaking.sol       │
                 │  distributeFees()         │
                 └────────────┬──────────────┘
                              │
         ┌────────────────────┼──────────────────┐
         │                    │                  │
    ┌────▼─────┐      ┌──────▼──────┐     ┌────▼─────┐
    │ Stakers  │      │  Treasury   │     │   Burn   │
    │  (60%)   │      │   (25%)     │     │  (15%)   │
    └──────────┘      └─────────────┘     └──────────┘
```

---

## How It Works

### 1. **Reward Claiming (NO PRIVATE KEY NEEDED)**

For LP fees from Uniswap:
- **Anyone** can call `collect()` on the Uniswap NFT position
- The call specifies `recipient = FATHOM_WALLET`
- Rewards go directly to your Fathom wallet
- **Your private key is NOT exposed during claiming**

Example (frontend or anyone can trigger):
```typescript
// Uniswap V3 Position Manager
const params = {
  tokenId: YOUR_NFT_POSITION_ID,
  recipient: FATHOM_WALLET_ADDRESS,  // Always send to Fathom wallet
  amount0Max: MAX_UINT128,
  amount1Max: MAX_UINT128
};

await positionManager.collect(params);
```

### 2. **Balance Monitoring**

The backend tracks your Fathom wallet balance:

```typescript
// Every hour (configurable)
const currentBalance = await fathomToken.balanceOf(FATHOM_WALLET);
const increase = currentBalance - lastKnownBalance;

if (increase > 0) {
  console.log(`Detected ${increase} FTHM from claims/profits`);
  // Record as pending claim
  distributor.recordPendingClaim('lp', increase.toString());
}
```

### 3. **Distribution (PRIVATE KEY USED HERE)**

When you're ready to distribute, the backend uses your private key:

```typescript
// Manual trigger via API or auto-trigger
await stakingDistributor.distributeLPFees(amount);

// This:
// 1. Calculates % to stakers (e.g., 50% of LP fees)
// 2. Approves staking contract (if needed)
// 3. Calls distributeFees() using FATHOM_EVM_PRIVATE_KEY
// 4. Records transaction in history
```

---

## Security Benefits

### ✅ Benefits of This Model

1. **Private key isolation**
   - Only used for controlled distribution
   - Never exposed during claiming process
   - Only one trusted backend has access

2. **Flexible claiming**
   - Anyone can trigger LP fee claims
   - You can trigger manually
   - Frontend can have a "Claim Fees" button for users
   - Claims always go to your wallet

3. **Manual control**
   - You decide when to distribute
   - Can review balances before distributing
   - Can adjust percentages before distribution
   - Full audit trail in JSON files

4. **Separation of concerns**
   - Claiming = public operation, rewards to treasury
   - Distribution = private operation, from treasury to stakers

---

## Operational Workflow

### Initial Setup

1. **Deploy staking contract**
```bash
npx hardhat run scripts/deploy-staking.cjs --network base
```

2. **Add to .env**
```bash
STAKING_CONTRACT_ADDRESS=0x...  # From deployment
```

3. **Start backend**
```bash
npm run dev
```

Backend automatically:
- Initializes StakingFeeDistributor
- Loads current Fathom wallet balance
- Starts balance monitoring (every hour)

### Daily Operations

#### Option A: Automatic (Recommended for Testing)

1. Fees get claimed to Fathom wallet (by you or anyone)
2. Backend detects balance increase
3. Backend records as pending claim
4. Backend logs: "New funds detected, ready for distribution"
5. **You manually trigger distribution** via API when ready

#### Option B: Manual (Recommended for Production)

1. You claim LP fees manually whenever you want
2. You check balance: `GET /api/staking/distribution/balance-check`
3. You trigger distribution: `POST /api/staking/distribution/distribute-all-pending`
4. Backend uses private key to send to staking contract

---

## API Reference

### Check Fathom Wallet Balance Increase

```bash
GET /api/staking/distribution/balance-check
```

**Response:**
```json
{
  "increase": "5000000000000000000000",
  "increaseFormatted": "5000.0"
}
```

### Record Pending Claim Manually

```bash
POST /api/staking/distribution/record-pending
Content-Type: application/json

{
  "source": "lp",
  "amount": "5000000000000000000000"
}
```

### View Pending Claims

```bash
GET /api/staking/distribution/stats
```

**Response:**
```json
{
  "pendingClaims": 2,
  "pendingClaimsList": [
    {
      "source": "lp",
      "amount": "5000000000000000000000",
      "timestamp": 1234567890
    }
  ]
}
```

### Distribute All Pending Claims

```bash
POST /api/staking/distribution/distribute-all-pending
```

**Response:**
```json
{
  "success": 2,
  "failed": 0,
  "txHashes": [
    "0x123...",
    "0x456..."
  ]
}
```

### Distribute Specific Amount

```bash
POST /api/staking/distribution/distribute-lp-fees
Content-Type: application/json

{
  "fees": "5000000000000000000000"
}
```

---

## Configuration Files

### backend/data/staking-fee-config.json

```json
{
  "lpFeePercent": 50,
  "agentTradingPercent": 30,
  "predictionMarketPercent": 100,
  "minDistributionAmount": "1000",
  "checkIntervalSeconds": 3600
}
```

**What it means:**
- **lpFeePercent: 50** → Send 50% of LP fees to stakers, keep 50% in Fathom wallet
- **agentTradingPercent: 30** → Send 30% of agent profits to stakers
- **predictionMarketPercent: 100** → Send 100% of market fees to stakers
- **minDistributionAmount: 1000** → Don't distribute if less than 1K FTHM
- **checkIntervalSeconds: 3600** → Check balance every hour

### backend/data/pending-claims.json

Tracks claims waiting for distribution:

```json
{
  "pending": [
    {
      "source": "lp",
      "amount": "5000000000000000000000",
      "timestamp": 1234567890
    }
  ]
}
```

### backend/data/distribution-history.json

Complete audit trail:

```json
{
  "distributions": [
    {
      "timestamp": 1234567890,
      "source": "lp",
      "totalAmount": "5000000000000000000000",
      "distributedToStakers": "2500000000000000000000",
      "keptInTreasury": "2500000000000000000000",
      "txHash": "0x123..."
    }
  ]
}
```

---

## Example: LP Fee Claim Flow

### Step 1: Anyone Triggers Claim

Frontend code (or you manually):

```typescript
// No private key needed!
const uniswapPositionManager = new ethers.Contract(
  UNISWAP_POSITION_MANAGER_ADDRESS,
  POSITION_MANAGER_ABI,
  provider  // Read-only provider, no signer needed
);

// Claim fees to Fathom wallet
const tx = await uniswapPositionManager.connect(anyWallet).collect({
  tokenId: YOUR_NFT_POSITION_ID,
  recipient: FATHOM_WALLET_ADDRESS,  // Always your wallet
  amount0Max: ethers.MaxUint128,
  amount1Max: ethers.MaxUint128
});

await tx.wait();
console.log('Fees claimed to Fathom wallet!');
```

### Step 2: Backend Detects Increase

```
[StakingFeeDistributor] Running periodic check...
[StakingFeeDistributor] Detected balance increase: 5000.0 FTHM
[StakingFeeDistributor] Recorded pending lp claim: 5000.0 FTHM
[StakingFeeDistributor] Funds ready for manual distribution
```

### Step 3: You Trigger Distribution

```bash
curl -X POST http://localhost:3001/api/staking/distribution/distribute-all-pending
```

Backend response:
```
[StakingFeeDistributor] Processing 1 pending claims...
[StakingFeeDistributor] Distributing lp fees from Fathom wallet:
  Total amount: 5000.0 FTHM
  To stakers (50%): 2500.0 FTHM
  Kept in treasury: 2500.0 FTHM
[StakingFeeDistributor] Calling distributeFees() from Fathom wallet...
[StakingFeeDistributor] Distribution successful!
  Tx hash: 0x123...
[StakingFeeDistributor] Distribution complete: 1 success, 0 failed
```

---

## Security Checklist

### ✅ Private Key Protection

- [x] Private key only in `.env` file
- [x] `.env` in `.gitignore`
- [x] Private key only used for controlled distribution
- [x] Never exposed during reward claiming
- [x] Only trusted backend has access

### ✅ Claim Security

- [x] Claims always go to Fathom wallet (hardcoded recipient)
- [x] Anyone can trigger claims (no security risk)
- [x] No private key needed for claiming

### ✅ Distribution Security

- [x] Manual approval required (or configured auto-trigger)
- [x] Minimum thresholds prevent dust attacks
- [x] Complete audit trail in JSON files
- [x] Balance checks before distribution
- [x] Insufficient balance errors handled

### ✅ Operational Security

- [x] Config file for adjusting percentages
- [x] Pending claims tracked separately
- [x] Distribution history logged
- [x] API endpoints for monitoring
- [x] Graceful error handling

---

## Production Recommendations

1. **Use environment-specific configs**
   - Testnet: Auto-distribute for testing
   - Mainnet: Manual distribution only

2. **Set up monitoring alerts**
   - Alert on large balance increases
   - Alert on failed distributions
   - Daily distribution summary

3. **Regular audits**
   - Review `distribution-history.json` weekly
   - Verify percentages in config
   - Check pending claims don't accumulate

4. **Backup private key securely**
   - Hardware wallet for production
   - Or use multisig for distribution
   - Consider upgrading to Gnosis Safe

5. **Rate limiting**
   - Add rate limits to distribution endpoints
   - Prevent rapid distribution calls
   - Implement cooldown periods

---

## FAQ

**Q: What if someone malicious triggers an LP claim?**
A: No problem! The recipient is hardcoded to your Fathom wallet. They can't redirect funds elsewhere.

**Q: Can I change the LP fee percentage after deployment?**
A: Yes! Use `POST /api/staking/distribution/update-config` with `source: "lp"` and new `percent`.

**Q: How do I know if there are pending claims?**
A: Check `GET /api/staking/distribution/stats` - shows `pendingClaimsList`.

**Q: Can I manually distribute without using the API?**
A: Yes! Use ethers.js or hardhat console to call `distributeFees()` directly on the staking contract.

**Q: What happens if distribution fails?**
A: The pending claim remains in the list. Fix the issue (usually insufficient balance) and retry.

**Q: Can I disable auto-checking?**
A: Yes, call `stakingDistributor.stop()` in the backend or comment out the `.start()` call.

---

## Summary

**Your security concerns are addressed:**

1. ✅ **Private key only used for final distribution** (from Fathom wallet → staking contract)
2. ✅ **LP claims don't require your private key** (anyone can trigger, rewards to your wallet)
3. ✅ **You control when distribution happens** (manual trigger via API)
4. ✅ **Complete audit trail** (all distributions logged with tx hashes)
5. ✅ **Configurable percentages** (adjust without redeploying)
6. ✅ **Balance monitoring** (automatic detection of new funds)

**Ready to deploy when you are!**
