# Staker Return Summary

## Total to Return

- **FTHM:** 2,971,180,274.55 (2.97 billion)
- **WETH:** 0.00001007 (unclaimed rewards)

## Breakdown by Staker

### 1. 0x1934c902cD90AeF3a378163a97ac87e38673D498
- **Stakes:** 6
- **FTHM:** 1,763,901,269.70
- **WETH:** 0.0
- **Details:**
  - Stake 0: 1,537,422,572.99 FTHM (unlocks 2026-02-12)
  - Stake 1: 129,196,556.74 FTHM (unlocks 2026-02-12)
  - Stake 2: 1,100,670.08 FTHM (unlocks 2026-02-13)
  - Stake 3: 58,830,239.56 FTHM (unlocks 2026-02-13)
  - Stake 4: 14,083,641.70 FTHM (unlocks 2026-02-13)
  - Stake 5: 23,267,588.63 FTHM (unlocks 2026-02-14)

### 2. 0x87709024Cc323f519a89284181BD1800B851d68B
- **Stakes:** 0
- **Nothing to return** ✓

### 3. 0x0aF44F107dcb69F228C14c28e124140ad77407b5
- **Stakes:** 2
- **FTHM:** 3,245,673.31
- **WETH:** 0.0000096426
- **Details:**
  - Stake 0: 195,673.31 FTHM (unlocks 2026-01-15)
  - Stake 1: 3,050,000.00 FTHM (unlocks 2026-02-19)

### 4. 0x79022d8a4D34f7542F84358A6EF8479951cF395e
- **Stakes:** 6
- **FTHM:** 1,016,693,224.76
- **WETH:** 0.0
- **Details:**
  - Stake 0: 52,958,267.50 FTHM (unlocks 2026-01-21)
  - Stake 1: 149,218,988.02 FTHM (unlocks 2026-01-21)
  - Stake 2: 196,850,701.58 FTHM (unlocks 2026-01-25)
  - Stake 3: 196,850,701.58 FTHM (unlocks 2026-02-17)
  - Stake 4: 98,765,544.31 FTHM (unlocks 2026-02-22)
  - Stake 5: 322,049,021.78 FTHM (unlocks 2026-02-01)

### 5. 0x994CACFba4451D2728CD1C10A0B54C9dD7b1fD39
- **Stakes:** 1
- **FTHM:** 100,000.00
- **WETH:** 0.0000003119
- **Details:**
  - Stake 0: 100,000.00 FTHM (unlocks 2026-02-14)

### 6. 0x541422ACF8dcd32dD00d3b3C879C28f942f2E76D
- **Stakes:** 1
- **FTHM:** 37,647.11
- **WETH:** 0.0000001162
- **Details:**
  - Stake 0: 37,647.11 FTHM (unlocks 2026-02-15)

### 7. 0xDa141666DfC0a4Db299784e87f5426C90dBfd8e1
- **Stakes:** 1
- **FTHM:** 187,202,459.67
- **WETH:** 0.0
- **Details:**
  - Stake 0: 187,202,459.67 FTHM (unlocks 2026-02-20)

### 8. 0x8DFBdEEC8c5d4970BB5F481C6ec7f73fa1C65be5
- **Stakes:** 2
- **FTHM:** 2,231,090.10
- **WETH:** 0.0
- **Details:**
  - Active stakes returned forcefully by admin.

### 9. 0x407e95e25c5F8a8d9b5011505c259F640B3c5d89
- **Stakes:** 4
- **FTHM:** 2,406,704.90
- **WETH:** 0.0
- **Details:**
  - Active stakes returned forcefully by admin.

---

## Execution Ready

✅ Contract compiled successfully  
✅ All amounts verified  
✅ Return script updated with correct addresses  

**To execute:**
```bash
cd apps/backend
npx hardhat run scripts/execute-sunset.cjs --network base
```

This will:
1. Sunset the contract (prevent new stakes)
2. Return all FTHM + WETH to each staker
3. Verify amounts in transaction receipts
