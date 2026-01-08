# Fathom Staking System - Complete Guide

## Overview

The Fathom Staking System allows FTHM token holders to stake their tokens and earn:
1. **Fee distribution** from various protocol revenue sources
2. **Governance voting power** based on weighted stake

**Key Design Principles:**
- **Time-based bonuses only** - No amount-based tiers
- **Multiple stakes per user** - Stake different amounts with different lock periods
- **Automated fee distribution** - Backend service handles fee claiming and distribution
- **Configurable percentages** - Adjust how much of each revenue source goes to stakers

---

## Table of Contents

1. [Contract Architecture](#contract-architecture)
2. [Staking Mechanics](#staking-mechanics)
3. [Fee Distribution System](#fee-distribution-system)
4. [Deployment Guide](#deployment-guide)
5. [Integration Guide](#integration-guide)
6. [API Reference](#api-reference)
7. [Frontend Integration](#frontend-integration)

---

## Contract Architecture

### FathomStaking.sol

**Type:** UUPS Upgradeable Proxy
**Network:** Base Mainnet
**Token:** FTHM (0x945320509683cfc75190684a8d258e8711353b07)

**Key Features:**
- Time-locked staking with multipliers
- Proportional fee distribution
- Governance voting power calculation
- Multiple stakes per user
- Emergency pause capability

**Lock Periods & Multipliers:**
- **7 days** → 1x multiplier
- **30 days** → 1.5x multiplier
- **90 days** → 2x multiplier

**Fee Split (Internal):**
- 60% to stakers (proportional to weighted stake)
- 25% to treasury
- 15% burned

---

## Staking Mechanics

### How to Stake

1. **Approve FTHM tokens** to staking contract
2. **Choose lock period** (7, 30, or 90 days)
3. **Stake any amount** (no minimum)
4. **Receive weighted stake** = amount × multiplier

**Example:**
```solidity
// Stake 10,000 FTHM for 90 days
// Weighted stake = 10,000 × 2.0 = 20,000

fathomToken.approve(stakingAddress, 10000 * 10**18);
stakingContract.stake(10000 * 10**18, LOCK_90_DAYS);
```

### Multiple Stakes

Users can create multiple stakes with different lock periods:

```solidity
// Stake #1: 5,000 FTHM for 7 days (5,000 weighted)
stakingContract.stake(5000 * 10**18, LOCK_7_DAYS);

// Stake #2: 10,000 FTHM for 90 days (20,000 weighted)
stakingContract.stake(10000 * 10**18, LOCK_90_DAYS);

// Total weighted stake: 25,000
// Total voting power: 25,000
```

### Unstaking

- Can only unstake after lock period expires
- Unclaimed fees can still be claimed after unstaking
- Each stake is tracked independently

```solidity
// After 90 days
stakingContract.unstake(stakeIndex);
```

### Claiming Fees

**Claim from single stake:**
```solidity
stakingContract.claimFees(stakeIndex);
```

**Claim from all stakes:**
```solidity
stakingContract.claimAllFees();
```

### Voting Power

Voting power = sum of all weighted stakes:

```javascript
const votingPower = await stakingContract.getVotingPower(userAddress);
```

---

## Fee Distribution System

### Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                   Revenue Sources                            │
├─────────────────────────────────────────────────────────────┤
│  LP Fees (50%)  │  Agent Profits (30%)  │  Markets (100%)   │
└────────┬────────────────────┬──────────────────┬─────────────┘
         │                    │                  │
         └────────────────────┴──────────────────┘
                              │
                 ┌────────────▼──────────────┐
                 │  StakingFeeDistributor    │
                 │  (Backend Service)        │
                 └────────────┬──────────────┘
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

### StakingFeeDistributor Service

**Backend service** that automates fee distribution:

1. **Claims LP fees** from Uniswap pools
2. **Tracks agent trading profits**
3. **Tracks prediction market fees**
4. **Calculates configurable percentage** for each source
5. **Calls distributeFees()** on staking contract

**Configurable Percentages:**
- **LP fees** → 50% to stakers (default)
- **Agent profits** → 30% to stakers (default)
- **Prediction markets** → 100% to stakers (default)

### Configuration File

Location: `backend/data/staking-fee-config.json`

```json
{
  "lpFeePercent": 50,
  "agentTradingPercent": 30,
  "predictionMarketPercent": 100,
  "minDistributionAmount": "1000",
  "checkIntervalSeconds": 3600
}
```

### Distribution History

Tracked in: `backend/data/distribution-history.json`

```json
{
  "distributions": [
    {
      "timestamp": 1234567890,
      "source": "lp",
      "totalClaimed": "10000000000000000000000",
      "distributedToStakers": "5000000000000000000000",
      "keptInTreasury": "5000000000000000000000",
      "txHash": "0x..."
    }
  ]
}
```

---

## Deployment Guide

### Prerequisites

```bash
# Install dependencies
cd backend
npm install

# Set environment variables
FATHOM_EVM_PRIVATE_KEY=0x...
FATHOM_TOKEN=0x945320509683cfc75190684a8d258e8711353b07
TREASURY_ADDRESS=0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126
BASE_RPC_URL=https://mainnet.base.org
BASESCAN_API_KEY=your_basescan_key
```

### Deploy Staking Contract

```bash
# Deploy to Base mainnet
npx hardhat run scripts/deploy-staking.cjs --network base
```

**Output:**
```
Deploying FathomStaking...
  FATHOM Token: 0x945320509683cfc75190684a8d258e8711353b07
  Treasury: 0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126

FathomStaking deployed!
  Proxy: 0x...
  Implementation: 0x...

Validating deployment...
  ✓ FATHOM Token address correct
  ✓ Treasury address correct
  ✓ Fee percentages correct (60/25/15)
  ✓ Lock periods configured
  ✓ Multipliers configured

Verifying contract on Basescan...
  ✓ Contract verified

Deployment saved to: deployments/base/FathomStaking.json
```

### Update Environment

Add staking contract address to `.env`:

```bash
STAKING_CONTRACT_ADDRESS=0x...  # From deployment output
```

### Start Backend

The StakingFeeDistributor will automatically initialize on backend startup:

```bash
cd backend
npm run dev
```

**Console output:**
```
[StakingFeeDistributor] Initialized
  Wallet: 0x...
  Staking contract: 0x...
  LP fee %: 50%
  Agent trading %: 30%
  Prediction market %: 100%
[StakingFeeDistributor] Started automatic distribution (every 3600s)
```

---

## Integration Guide

### Backend Integration

#### Distribute Agent Trading Profits

When your agent makes profitable trades:

```typescript
import { StakingFeeDistributor } from './services/StakingFeeDistributor';

// After profitable trade
const profitInWei = ethers.parseEther("1000"); // 1,000 FTHM profit

const txHash = await stakingDistributor.distributeAgentProfits(profitInWei.toString());
console.log(`Distributed agent profits: ${txHash}`);
```

#### Distribute Prediction Market Fees

When prediction markets collect fees:

```typescript
// After market resolution
const feesInWei = ethers.parseEther("500"); // 500 FTHM fees

const txHash = await stakingDistributor.distributePredictionMarketFees(feesInWei.toString());
console.log(`Distributed prediction fees: ${txHash}`);
```

#### Manual LP Fee Claim

Trigger manual LP fee claiming:

```typescript
const txHash = await stakingDistributor.claimAndDistributeLPFees();

if (txHash) {
    console.log(`LP fees claimed and distributed: ${txHash}`);
} else {
    console.log('No LP fees to claim');
}
```

#### Update Configuration

Adjust fee percentages:

```typescript
// Set LP fees to 60% to stakers
stakingDistributor.updateFeePercent('lp', 60);

// Set agent profits to 40% to stakers
stakingDistributor.updateFeePercent('agent', 40);

// Set prediction market fees to 100% to stakers
stakingDistributor.updateFeePercent('prediction', 100);
```

---

## API Reference

### GET /api/staking/distribution/stats

Get distribution statistics.

**Response:**
```json
{
  "config": {
    "lpFeePercent": 50,
    "agentTradingPercent": 30,
    "predictionMarketPercent": 100,
    "minDistributionAmount": "1000",
    "checkIntervalSeconds": 3600
  },
  "totalDistributions": 150,
  "totalDistributed": "125000.5",
  "last24hDistributions": 12,
  "last24hDistributed": "5000.0",
  "recentDistributions": [...]
}
```

### POST /api/staking/distribution/update-config

Update fee distribution percentages.

**Request:**
```json
{
  "source": "lp",
  "percent": 60
}
```

**Response:**
```json
{
  "success": true,
  "source": "lp",
  "percent": 60
}
```

### POST /api/staking/distribution/distribute-agent-profits

Distribute agent trading profits to stakers.

**Request:**
```json
{
  "profit": "1000000000000000000000"
}
```

**Response:**
```json
{
  "success": true,
  "txHash": "0x..."
}
```

### POST /api/staking/distribution/distribute-prediction-fees

Distribute prediction market fees to stakers.

**Request:**
```json
{
  "fees": "500000000000000000000"
}
```

**Response:**
```json
{
  "success": true,
  "txHash": "0x..."
}
```

### POST /api/staking/distribution/claim-lp-fees

Manually trigger LP fee claiming and distribution.

**Response:**
```json
{
  "success": true,
  "txHash": "0x..."
}
```

---

## Frontend Integration

### Contract ABIs

Create `src/contracts/FathomStaking.json`:

```json
{
  "address": "0x...",
  "abi": [
    "function stake(uint256 amount, uint256 lockPeriod) external",
    "function unstake(uint256 stakeIndex) external",
    "function claimFees(uint256 stakeIndex) external",
    "function claimAllFees() external",
    "function getUserStakes(address user) external view returns (tuple[])",
    "function getVotingPower(address user) external view returns (uint256)",
    "function pendingFees(address user, uint256 stakeIndex) external view returns (uint256)",
    "function totalWeightedStake() external view returns (uint256)",
    "function feePerWeightedStake() external view returns (uint256)"
  ]
}
```

### React Hook Example

```typescript
import { useContract, useSigner } from 'wagmi';
import FathomStaking from '@/contracts/FathomStaking.json';

export function useStaking() {
  const { data: signer } = useSigner();

  const stakingContract = useContract({
    address: FathomStaking.address,
    abi: FathomStaking.abi,
    signerOrProvider: signer,
  });

  const stake = async (amount: string, lockPeriod: number) => {
    const tx = await stakingContract.stake(
      ethers.parseEther(amount),
      lockPeriod
    );
    await tx.wait();
    return tx.hash;
  };

  const unstake = async (stakeIndex: number) => {
    const tx = await stakingContract.unstake(stakeIndex);
    await tx.wait();
    return tx.hash;
  };

  const claimFees = async (stakeIndex: number) => {
    const tx = await stakingContract.claimFees(stakeIndex);
    await tx.wait();
    return tx.hash;
  };

  const getUserStakes = async (address: string) => {
    return await stakingContract.getUserStakes(address);
  };

  const getVotingPower = async (address: string) => {
    return await stakingContract.getVotingPower(address);
  };

  return {
    stake,
    unstake,
    claimFees,
    getUserStakes,
    getVotingPower,
  };
}
```

### Staking UI Component

```tsx
import { useState } from 'react';
import { useStaking } from '@/hooks/useStaking';
import { useAccount } from 'wagmi';

const LOCK_7_DAYS = 7 * 24 * 60 * 60;
const LOCK_30_DAYS = 30 * 24 * 60 * 60;
const LOCK_90_DAYS = 90 * 24 * 60 * 60;

export function StakingForm() {
  const { address } = useAccount();
  const { stake } = useStaking();
  const [amount, setAmount] = useState('');
  const [lockPeriod, setLockPeriod] = useState(LOCK_7_DAYS);

  const handleStake = async () => {
    try {
      const txHash = await stake(amount, lockPeriod);
      console.log('Staked:', txHash);
    } catch (error) {
      console.error('Staking failed:', error);
    }
  };

  return (
    <div className="staking-form">
      <h2>Stake FTHM</h2>

      <input
        type="number"
        placeholder="Amount"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />

      <select
        value={lockPeriod}
        onChange={(e) => setLockPeriod(Number(e.target.value))}
      >
        <option value={LOCK_7_DAYS}>7 Days (1x)</option>
        <option value={LOCK_30_DAYS}>30 Days (1.5x)</option>
        <option value={LOCK_90_DAYS}>90 Days (2x)</option>
      </select>

      <button onClick={handleStake}>Stake</button>
    </div>
  );
}
```

---

## Testing

### Run Contract Tests

```bash
cd backend
npx hardhat test test/FathomStaking.test.js
```

**Expected output:**
```
  FathomStaking
    Deployment
      ✓ Should set the correct FATHOM token address
      ✓ Should set the correct treasury address
      ...
    Staking with 7-day lock
      ✓ Should allow staking with 7-day lock period
      ✓ Should calculate correct weighted amount
      ...
    Fee distribution
      ✓ Should distribute fees correctly
      ✓ Should allow users to claim pending rewards
      ...

  50 passing (5s)
```

### Manual Testing Flow

1. **Deploy contracts** to testnet
2. **Mint test FTHM** to your wallet
3. **Stake tokens** with different lock periods
4. **Distribute test fees** via API
5. **Claim fees** after distribution
6. **Unstake** after lock period
7. **Verify balances** throughout

---

## Security Considerations

### Contract Security

✅ **Reentrancy protection** - NonReentrant modifier on all state-changing functions
✅ **Integer overflow protection** - Solidity 0.8.x built-in checks
✅ **Access control** - Onlyowner for critical functions
✅ **Upgradeability** - UUPS pattern with storage gap
✅ **Pause mechanism** - Emergency pause capability
✅ **Fee validation** - Percentages must sum to 100%

### Backend Security

✅ **Private key protection** - Stored in .env, never committed
✅ **API validation** - Input validation on all endpoints
✅ **Error handling** - Graceful error handling with logging
✅ **Rate limiting** - Consider adding rate limits for production

### Best Practices

1. **Test extensively** before mainnet deployment
2. **Start with small amounts** for initial distributions
3. **Monitor distribution history** for anomalies
4. **Keep private keys secure** in production
5. **Use multisig** for contract ownership in production
6. **Audit contracts** before handling significant value

---

## Troubleshooting

### Contract not deploying

**Issue:** Deployment transaction fails
**Solution:** Check gas price, RPC URL, and wallet balance

### Distribution failing

**Issue:** `distributeFees()` reverts
**Solution:** Ensure wallet has approved tokens and has sufficient balance

### Staking fails

**Issue:** `stake()` reverts
**Solution:** Check token approval and lock period validity

### Fees not accumulating

**Issue:** Users see zero pending fees
**Solution:** Verify distributions are happening via `/api/staking/distribution/stats`

---

## Mainnet Deployment Checklist

- [ ] All tests passing
- [ ] Contracts audited (recommended)
- [ ] Environment variables configured
- [ ] Treasury address verified
- [ ] Deploy FathomStaking contract
- [ ] Verify contract on Basescan
- [ ] Update STAKING_CONTRACT_ADDRESS in .env
- [ ] Test small stake on mainnet
- [ ] Test small fee distribution
- [ ] Monitor first 24 hours closely
- [ ] Document contract addresses
- [ ] Set up monitoring alerts

---

## Support & Resources

- **Contract:** FathomStaking.sol
- **Backend Service:** StakingFeeDistributor.ts
- **Tests:** FathomStaking.test.js
- **Deployment:** deploy-staking.cjs
- **Documentation:** This file

For questions or issues, check the deployment logs and distribution history files in `backend/data/`.
