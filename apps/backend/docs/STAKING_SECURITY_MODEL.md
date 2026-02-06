# Fathom Staking Security Model

## Overview

The Fathom staking contract implements multiple security measures to prevent gaming and ensure fair fee distribution.

## Security Protections

### 1. **Fee Debt System - Prevents Last-Minute Entry Attacks**

**Problem**: Users could stake right before a fee distribution to claim rewards they didn't earn.

**Solution**: When you stake, you're assigned a `feeDebt` equal to the current `feePerWeightedStake` multiplied by your weighted stake amount.

**How it works**:
- When you stake at time T, you get: `feeDebt = (weightedAmount * feePerWeightedStake) / 1e18`
- This represents fees accumulated up to time T
- You only earn fees from distributions AFTER time T
- When claiming: `pendingFees = accumulated - feeDebt`

**Example**:
```
Time 0: Fee distribution happens, feePerWeightedStake = 100
Time 1: User stakes 1000 FTHM (1000 weighted)
        feeDebt = 1000 * 100 = 100,000
Time 4: Another fee distribution, feePerWeightedStake = 200
        accumulated = 1000 * 200 = 200,000
        pendingFees = 200,000 - 100,000 = 100,000 ✅ (only fees from time 1-4)
```

**Result**: You cannot game the system by staking right before a distribution. You only earn fees from distributions that happen AFTER you stake.

---

### 2. **Lock Period Enforcement - Prevents Early Exit Attacks**

**Problem**: Users could stake, claim fees, and immediately unstake without committing to the lock period.

**Solution**: Tokens are locked until `unlockTime = block.timestamp + lockPeriod`.

**How it works**:
- When you stake, `unlockTime` is set to `block.timestamp + lockPeriod`
- You cannot unstake until `block.timestamp >= unlockTime`
- The contract enforces this with: `require(block.timestamp >= userStake.unlockTime, "Still locked")`

**Example**:
```
User stakes with 7-day lock at timestamp 1000
unlockTime = 1000 + (7 * 24 * 60 * 60) = 1000 + 604800 = 605800

At timestamp 5000: Still locked ❌ (cannot unstake)
At timestamp 605800: Unlock time reached ✅ (can unstake)
```

**Result**: Users must commit to the full lock period. They cannot exit early to avoid the commitment.

---

### 3. **Post-Lock Period Behavior**

**Question**: Can users keep tokens staked after the lock period ends?

**Answer**: **YES** - The lock period only prevents unstaking, not keeping tokens staked.

**How it works**:
- After `unlockTime`, users can unstake anytime (no forced exit)
- Users can continue earning fees while staked
- Users can claim fees at any time (even before unlock)
- The lock period is a minimum commitment, not a maximum

**Example**:
```
User stakes with 7-day lock
After 7 days: Can unstake ✅
After 30 days: Still staked, still earning fees ✅
After 100 days: Still staked, can unstake anytime ✅
```

**Result**: Users have flexibility after the lock period while still being committed during it.

---

### 4. **Frequent Distributions vs Long Lock Periods**

**Scenario**: Fees distributed every 4 hours, but lock periods are 24+ hours.

**Question**: Does this create any security issues?

**Answer**: **NO** - The fee debt system handles this correctly.

**How it works**:
- Fee distributions happen frequently (e.g., every 4 hours)
- Lock periods are longer (e.g., 24 hours minimum)
- Fee debt captures the state at staking time
- You only earn from distributions after you stake

**Example Timeline**:
```
Hour 0:  Fee distribution #1 (feePerWeightedStake = 100)
Hour 4:  Fee distribution #2 (feePerWeightedStake = 200)
Hour 8:  Fee distribution #3 (feePerWeightedStake = 300)
Hour 12: User stakes 1000 FTHM
         feeDebt = 1000 * 300 = 300,000
Hour 16: Fee distribution #4 (feePerWeightedStake = 400)
         accumulated = 1000 * 400 = 400,000
         pendingFees = 400,000 - 300,000 = 100,000 ✅ (only from hour 12-16)
Hour 20: Fee distribution #5 (feePerWeightedStake = 500)
         accumulated = 1000 * 500 = 500,000
         pendingFees = 500,000 - 300,000 = 200,000 ✅ (from hour 12-20)
Hour 36: Lock period ends (24 hours after staking)
         User can unstake, but can also keep staked
         Still earning fees from distributions after hour 12
```

**Result**: The system works correctly regardless of distribution frequency vs lock period length.

---

## Security Guarantees

### ✅ **Last-Minute Entry Protection**
- Fee debt ensures you only earn fees from distributions after you stake
- Cannot game by staking right before a distribution
- Works with any distribution frequency

### ✅ **Early Exit Protection**
- Lock period enforced at unstake time
- Cannot unstake before `unlockTime`
- Must commit to full lock period

### ✅ **Post-Lock Flexibility**
- Can keep tokens staked after lock period
- Can unstake anytime after lock period
- Continue earning fees while staked

### ✅ **Fair Distribution**
- Fees distributed proportionally to weighted stake
- Longer locks = higher multipliers = more rewards
- No way to game the system

---

## Edge Cases Handled

### 1. **Staking During Distribution**
- If you stake in the same block as a distribution, fee debt is set BEFORE the distribution updates `feePerWeightedStake`
- You won't earn from that distribution (correct behavior)

### 2. **Multiple Stakes**
- Each stake has its own `feeDebt` calculated at staking time
- You can have multiple stakes with different lock periods
- Each earns fees independently

### 3. **Claiming Before Unlock**
- You can claim fees at any time (even before unlock)
- Lock period only affects unstaking, not claiming
- This is intentional - rewards are separate from principal

### 4. **Zero Stakers**
- If no one is staked, `distributeFeesWETH()` reverts with "No stakers"
- Prevents division by zero
- Fees can accumulate in contract until someone stakes

---

## Recommendations

1. **Documentation**: The security model is now documented in code comments
2. **Testing**: All edge cases should be tested (see `FathomStaking.test.js`)
3. **Monitoring**: Track fee distributions and stake patterns for anomalies
4. **User Education**: Explain to users that:
   - They only earn fees from distributions after they stake
   - Lock period is a minimum commitment
   - They can keep staked after lock period ends
   - They can claim fees anytime (even before unlock)

---

## Summary

The staking contract has robust security measures:
- ✅ Fee debt prevents last-minute entry attacks
- ✅ Lock periods prevent early exit attacks
- ✅ Users can keep staked after lock period
- ✅ Works correctly with frequent distributions and long lock periods
- ✅ Fair, proportional fee distribution

The system is secure and cannot be gamed by timing attacks or early exits.
