# FathomStaking Deployment Guide

## 📋 Pre-Deployment Checklist

### ✅ Prerequisites

1. **Environment Variables** (in `.env` or `.env.local`):
   ```bash
   FATHOM_EVM_PRIVATE_KEY=0x...          # Required: Fathom wallet private key
   BASE_RPC_URL=https://mainnet.base.org  # Optional: Defaults to mainnet
   BASESCAN_API_KEY=your_key              # Optional: For contract verification
   ```

2. **Wallet Balance**:
   - Ensure Fathom wallet has sufficient ETH for gas fees
   - Recommended: 0.01+ ETH on Base mainnet

3. **Contract Addresses** (verified):
   - FATHOM Token: `0x945320509683cfc75190684a8d258e8711353b07`
   - Treasury: `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`
   - WETH: `0x4200000000000000000000000000000000000006`

4. **Dependencies**:
   ```bash
   cd backend
   npm install
   ```

---

## 🚀 Deployment Steps

### Step 1: Verify Environment

```bash
cd backend

# Check that FATHOM_EVM_PRIVATE_KEY is set
node -e "console.log(process.env.FATHOM_EVM_PRIVATE_KEY ? '✅ Key found' : '❌ Key missing')"
```

### Step 2: Compile Contracts

```bash
npx hardhat compile
```

**Expected output:**
```
Compiled 1 Solidity file successfully
```

### Step 3: Run Tests (Optional but Recommended)

```bash
npx hardhat test test/FathomStaking.test.js
```

**Expected:** All tests passing ✅

### Step 4: Deploy to Base Mainnet

```bash
npx hardhat run scripts/deploy-staking.cjs --network base
```

**What happens:**
1. ✅ Checks wallet balance
2. ✅ Deploys UUPS proxy contract
3. ✅ Initializes with configuration
4. ✅ Validates deployment
5. ✅ Saves deployment info to multiple files
6. ✅ Verifies contract on Basescan (after 30s delay)

**Save the output!** You'll need the proxy address.

---

## 📝 Deployment Output

The script will output:

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
💰 FATHOM STAKING DEPLOYMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Deploying with account: 0x...

📋 Configuration:
  FATHOM Token: 0x945320509683cfc75190684a8d258e8711353b07
  Treasury: 0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126
  WETH Token: 0x4200000000000000000000000000000000000006

✅ Deployment Successful!
  Proxy Address: 0x... ⭐ USE THIS ADDRESS
  Implementation: 0x...

💾 Deployment info saved:
   Timestamped file: staking-deployment-TIMESTAMP.json
   Network file: base-staking.json
   Latest reference: latest-staking-deployment.json

✅ Implementation verified!
```

---

## 📁 Deployment Files Created

After deployment, these files are created in `backend/deployments/`:

1. **`staking-deployment-TIMESTAMP.json`**
   - Complete deployment record with timestamp
   - Used for audit trail

2. **`base-staking.json`**
   - Network-specific file (Base mainnet)
   - Easy reference for upgrades
   - Source of truth for Base network

3. **`latest-staking-deployment.json`**
   - Points to most recent deployment
   - Quick reference for current proxy address

---

## 🔧 Post-Deployment Configuration

### 1. Update Environment Variables

Add to `.env` or `.env.local`:

```bash
# Staking Contract (use PROXY address)
STAKING_CONTRACT_ADDRESS=0x...  # From deployment output
NEXT_PUBLIC_STAKING_CONTRACT_ADDRESS=0x...  # Same address for frontend
```

### 2. Update Frontend Constants (Optional)

Edit `src/lib/constants.ts`:

```typescript
export const FATHOM_STAKING_ADDRESS = '0x...'; // Proxy address from deployment
```

Or rely on environment variable (already configured):
```typescript
export const FATHOM_STAKING_ADDRESS = process.env.NEXT_PUBLIC_STAKING_CONTRACT_ADDRESS || '';
```

### 3. Verify on Basescan

The script automatically verifies the implementation contract. To verify the proxy:

1. Go to: `https://basescan.org/address/PROXY_ADDRESS`
2. Click "Contract" tab
3. Click "Verify and Publish"
4. Select "Proxy" as contract type
5. Enter implementation address (from deployment output)

---

## ✅ Post-Deployment Verification

### 1. Check Contract State

```bash
# Using hardhat console
npx hardhat console --network base

# In console:
const Staking = await ethers.getContractFactory("FathomStaking");
const staking = Staking.attach("PROXY_ADDRESS");

// Check configuration
await staking.fathomToken();
await staking.treasury();
await staking.wethToken();
await staking.stakerFeePercent();
await staking.treasuryFeePercent();
await staking.burnFeePercent();
```

### 2. Test Staking Flow

1. **Approve FATHOM tokens:**
   ```javascript
   const token = await ethers.getContractAt("IERC20", "0x945320509683cfc75190684a8d258e8711353b07");
   await token.approve("PROXY_ADDRESS", ethers.parseEther("1000"));
   ```

2. **Stake tokens:**
   ```javascript
   await staking.stake(ethers.parseEther("1000"), 7 * 24 * 60 * 60); // 7 days
   ```

3. **Check stake:**
   ```javascript
   await staking.userStakes("YOUR_ADDRESS", 0);
   await staking.getVotingPower("YOUR_ADDRESS");
   ```

### 3. Test Fee Distribution

```javascript
// Owner distributes WETH fees
const weth = await ethers.getContractAt("IERC20", "0x4200000000000000000000000000000000000006");
await weth.approve("PROXY_ADDRESS", ethers.parseEther("1"));
await staking.distributeFeesWETH(ethers.parseEther("1"));
```

### 4. Test Fee Claiming

```javascript
// User claims fees
await staking.connect(user).claimFees(0);
```

---

## 🔄 Upgrade Workflow (Future)

When you need to upgrade the contract:

1. **Read current proxy:**
   ```bash
   cat backend/deployments/base-staking.json | grep proxyAddress
   ```

2. **Update contract code** (maintain storage layout!)

3. **Create upgrade script** (if not exists):
   ```javascript
   const { ethers, upgrades } = require("hardhat");

   async function main() {
     const proxyAddress = "0x..."; // From base-staking.json
     const FathomStakingV2 = await ethers.getContractFactory("FathomStakingV2");
     const upgraded = await upgrades.upgradeProxy(proxyAddress, FathomStakingV2);
     console.log("Upgraded:", await upgraded.getAddress());
   }
   ```

4. **Run upgrade:**
   ```bash
   npx hardhat run scripts/upgrade-staking.cjs --network base
   ```

---

## ⚠️ Important Notes

1. **Always use PROXY address** for:
   - Frontend interactions
   - Backend services
   - Environment variables
   - Public documentation

2. **Implementation address** is only needed for:
   - Contract upgrades
   - Verification on Basescan
   - Technical debugging

3. **Never delete deployment files:**
   - They serve as audit trail
   - Needed for upgrades
   - Useful for debugging

4. **Security:**
   - Keep `FATHOM_EVM_PRIVATE_KEY` secure
   - Never commit private keys to git
   - Use `.env.local` for local development
   - Consider multisig for production ownership

---

## 🐛 Troubleshooting

### Deployment Fails

**Error: "No signers found"**
- Check `FATHOM_EVM_PRIVATE_KEY` is set in `.env`
- Verify key format (starts with `0x`)

**Error: "Insufficient funds"**
- Add ETH to Fathom wallet
- Check balance: `npx hardhat run scripts/check-balance.cjs --network base`

**Error: "Contract verification failed"**
- Wait longer (sometimes takes 60+ seconds)
- Verify manually on Basescan
- Check `BASESCAN_API_KEY` is set

### Contract Not Working

**Can't stake:**
- Check FATHOM token approval
- Verify minimum stake amount (1 FTHM)
- Check lock period is valid

**Can't distribute fees:**
- Must be owner
- Check WETH approval
- Verify `totalWeightedStake > 0`

---

## 📞 Support

If you encounter issues:
1. Check deployment logs
2. Verify environment variables
3. Check Basescan for transaction status
4. Review contract code comments

---

## ✅ Deployment Complete Checklist

- [ ] Contract deployed successfully
- [ ] Proxy address saved
- [ ] Contract verified on Basescan
- [ ] Environment variables updated
- [ ] Frontend constants updated (if needed)
- [ ] Test staking flow
- [ ] Test fee distribution
- [ ] Test fee claiming
- [ ] Backend services configured
- [ ] Documentation updated

---

---

## ✅ Current Deployment Status

**Deployed on Base Mainnet:**
- **Proxy Address:** `0x933D048322066a8d3Bfce85cc23E03Bef3734f72` ⭐ **USE THIS ADDRESS**
- **Implementation:** `0x59AD2deDd8E47617321D58dC02e200cAB44cCA27`
- **Network:** Base Mainnet (Chain ID: 8453)
- **Status:** ✅ Deployed and Verified
- **Basescan:** https://basescan.org/address/0x933D048322066a8d3Bfce85cc23E03Bef3734f72

**Configuration:**
- FATHOM Token: `0x945320509683cfc75190684a8d258e8711353b07`
- WETH Token: `0x4200000000000000000000000000000000000006`
- Treasury: `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`
- Fee Split: Dynamic based on MCAP tier (7.5%/15%/33% for burn/staking, remainder to treasury)

**Ready to deploy!** 🚀
