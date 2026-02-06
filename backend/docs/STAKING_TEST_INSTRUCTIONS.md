# Staking Contract Test Instructions

## ✅ Contract Status

**The staking contract is LIVE and ready to use!**

- **Proxy Address:** `0x933D048322066a8d3Bfce85cc23E03Bef3734f72` ⭐ **USE THIS**
- **Network:** Base Mainnet
- **Basescan:** https://basescan.org/address/0x933D048322066a8d3Bfce85cc23E03Bef3734f72

---

## 🧪 Testing Options

### Option 1: Manual Testing (Recommended)

You can test the contract directly by staking FATHOM tokens:

1. **Stake Tokens:**
   - Go to your frontend or use a wallet like MetaMask
   - Connect to Base Mainnet
   - Navigate to the staking interface
   - Approve FATHOM tokens
   - Stake with a lock period (7, 30, or 90 days)

2. **Verify Staking:**
   - Check your stake on Basescan
   - View your voting power
   - Check pending fees

### Option 2: Programmatic Testing

If you add WETH to the RETAKE wallet, I can test the full flow programmatically.

**Prerequisites:**
- WETH in RETAKE wallet (`0x407e95e25c5F8a8d9b5011505c259F640B3c5d89`)
- FATHOM tokens in Fathom wallet (optional, for staking test)

**To run the test:**
```bash
cd backend
npx hardhat run scripts/test-staking-flow.cjs --network base
```

**Note:** The public RPC endpoint may be rate-limited. If you encounter rate limit errors:
- Wait a few minutes and try again
- Use a private RPC endpoint (Alchemy, Infura, etc.)
- Set `BASE_RPC_URL` in your `.env` to a private endpoint

---

## 📋 What the Test Script Does

The test script (`test-staking-flow.cjs`) will:

1. ✅ **Check Contract Configuration**
   - Verify FATHOM token address
   - Verify WETH token address
   - Verify treasury address
   - Verify fee percentages (dynamic based on MCAP tier: 7.5%/15%/33%)

2. ✅ **Check Wallet Balances**
   - RETAKE wallet WETH balance
   - Fathom wallet FATHOM balance
   - Fathom wallet WETH balance

3. ✅ **Test Staking** (if FATHOM available)
   - Approve FATHOM tokens
   - Stake 100 FATHOM for 7 days
   - Verify stake details
   - Check voting power

4. ✅ **Test Fee Distribution** (if WETH in RETAKE wallet)
   - Transfer WETH from RETAKE to Fathom wallet
   - Approve staking contract
   - Distribute 0.001 WETH as fees
   - Verify distribution (dynamic based on MCAP tier):
     - Tier 1: 7.5% to stakers, 7.5% to burn, 85% to treasury
     - Tier 2: 15% to stakers, 15% to burn, 70% to treasury
     - Tier 3: 33% to stakers, 33% to burn, 34% to treasury

5. ✅ **Check Pending Fees** (if user has stakes)
   - Calculate pending fees for user
   - Show claimable amount

---

## 🚀 Quick Start Testing

### Step 1: Add WETH to RETAKE Wallet

Send some WETH to the RETAKE wallet:
- **Address:** `0x407e95e25c5F8a8d9b5011505c259F640B3c5d89`
- **Amount:** 0.01-0.1 WETH is enough for testing

### Step 2: Run Test Script

```bash
cd backend
npx hardhat run scripts/test-staking-flow.cjs --network base
```

### Step 3: Verify Results

The script will:
- Show all balances
- Test fee distribution
- Verify percentages are correct
- Show pending fees if you have stakes

---

## 🔍 Manual Verification

You can also verify the contract manually:

### Check Contract on Basescan:
1. Go to: https://basescan.org/address/0x933D048322066a8d3Bfce85cc23E03Bef3734f72
2. Click "Contract" tab
3. Use "Read Contract" to check:
   - `fathomToken()` - Should return FATHOM address
   - `wethToken()` - Should return WETH address
   - `treasury()` - Should return treasury address
   - `totalWeightedStake()` - Current total staked

### Test Staking via Basescan:
1. Go to "Write Contract" tab
2. Connect your wallet
3. Call `stake(amount, lockPeriod)`:
   - `amount`: Amount in wei (e.g., `100000000000000000000` for 100 FATHOM)
   - `lockPeriod`: Lock period in seconds (e.g., `604800` for 7 days)

### Test Fee Distribution:
1. Ensure you have WETH in Fathom wallet
2. Approve WETH for staking contract
3. Call `distributeFeesWETH(amount)`
4. Check balances:
   - Treasury should receive 25%
   - Burn address should receive 15%
   - Staking contract should receive 60%

---

## ⚠️ Important Notes

1. **Minimum Stake:** 1 FATHOM (enforced by contract)
2. **Lock Periods:**
   - 7 days: 1.0x multiplier
   - 30 days: 1.5x multiplier
   - 90 days: 2.0x multiplier
3. **Fee Distribution:** Only WETH is distributed (not FATHOM)
4. **Rate Limits:** Public RPC may be rate-limited. Use private RPC for testing.

---

## 📞 Need Help?

If you encounter issues:
1. Check that all environment variables are set
2. Verify wallet balances
3. Check Basescan for transaction status
4. Review contract code on Basescan

---

**Ready to test!** 🚀
