# 📋 DEPLOYMENT ADDRESS TRACKING GUIDE

This guide explains how addresses are tracked and how to find them for updates and upgrades.

---

## 🗂️ DEPLOYMENT ARTIFACTS

After deployment, addresses are saved in multiple places:

### 1. **Deployment JSON Files**
Location: `backend/deployments/deployment-TIMESTAMP.json`

Contains:
- `proxyAddress` - **This is the main contract address (use this everywhere)**
- `implementationAddress` - Internal implementation (changes on upgrades)
- `deployer` - Wallet that deployed
- `config` - All deployment configuration (mint price, treasury, etc.)
- `timestamp` - When deployed

**Example:**
```json
{
  "proxyAddress": "0xABC123...",
  "implementationAddress": "0xDEF456...",
  "config": {
    "mintPrice": "2000000000000000000000000",
    "maxSupply": "1000",
    "treasury": "0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126"
  }
}
```

### 2. **Latest Deployment Reference**
Location: `backend/deployments/latest-deployment.json`

Created by: `node scripts/post-deployment-update.cjs`

Contains:
- `proxyAddress` - Always points to most recent deployment
- `implementationAddress` - Current implementation
- `deploymentFile` - Which deployment file it came from
- `config` - Current configuration

**This is the easiest way to find your proxy address!**

### 3. **OpenZeppelin Upgrade State**
Location: `backend/.openzeppelin/unknown-8453.json` (Base mainnet)

Contains:
- Proxy addresses per network
- Implementation addresses
- Admin addresses

---

## 🔄 POST-DEPLOYMENT WORKFLOW

### After Deployment:

1. **Run the post-deployment helper:**
   ```bash
   cd backend
   node scripts/post-deployment-update.cjs
   ```

   This will:
   - ✅ Find latest deployment JSON
   - ✅ Create/update `latest-deployment.json`
   - ✅ Show instructions for frontend update
   - ✅ Prepare for future upgrades

2. **Update Frontend Constants:**

   Edit: `src/lib/constants.ts`
   ```typescript
   export const NFT_CONTRACT_ADDRESS = '0xYourProxyAddress'; // From deployment output
   ```

3. **Save for Upgrades:**

   Add to `.env` (optional, but recommended):
   ```bash
   NFT_PROXY_ADDRESS=0xYourProxyAddress
   ```

---

## 🔍 FINDING ADDRESSES

### Method 1: Check Latest Deployment (Easiest)
```bash
cat backend/deployments/latest-deployment.json
# Or on Windows:
type backend\deployments\latest-deployment.json
```

### Method 2: Check Latest Deployment File
```bash
# Find most recent deployment file
ls -t backend/deployments/deployment-*.json | head -1
# On Windows PowerShell:
Get-ChildItem backend\deployments\deployment-*.json | Sort-Object LastWriteTime -Descending | Select-Object -First 1
```

### Method 3: Use Post-Deployment Script
```bash
node scripts/post-deployment-update.cjs
```

### Method 4: Check OpenZeppelin Files
```bash
cat backend/.openzeppelin/unknown-8453.json
```

---

## 🔄 UPGRADING THE CONTRACT

When you need to upgrade:

1. **Proxy address is required** - Get it from:
   - `latest-deployment.json` (automatic)
   - Environment variable `NFT_PROXY_ADDRESS`
   - Latest deployment file

2. **Run upgrade script:**
   ```bash
   # If latest-deployment.json exists, it will auto-detect
   npx hardhat run scripts/upgrade-nft.cjs --network base

   # Or set explicitly
   export NFT_PROXY_ADDRESS=0xYourProxyAddress
   npx hardhat run scripts/upgrade-nft.cjs --network base
   ```

3. **Upgrade saves to:**
   - `backend/deployments/upgrades/upgrade-TIMESTAMP.json`
   - Contains old and new implementation addresses

**Important:** Proxy address NEVER changes on upgrade. Only implementation changes.

---

## 📝 IMPORTANT ADDRESSES

### What Addresses Matter?

1. **Proxy Address** (NFT_CONTRACT_ADDRESS)
   - ⭐ **THIS IS THE MAIN CONTRACT ADDRESS**
   - Use this in frontend, dApps, listings
   - **NEVER CHANGES** (even on upgrades)
   - Format: `0x...` (standard Ethereum address)

2. **Implementation Address**
   - Internal implementation contract
   - Changes on each upgrade
   - You rarely need this
   - Only needed for verification

3. **Treasury Address**
   - Where mint proceeds go
   - Set during deployment
   - Can be changed by owner
   - Current: `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`

---

## ✅ ADDRESS VERIFICATION CHECKLIST

After deployment, verify:

- [ ] Proxy address saved in `latest-deployment.json`
- [ ] Frontend `NFT_CONTRACT_ADDRESS` updated
- [ ] `NFT_PROXY_ADDRESS` added to `.env` (for upgrades)
- [ ] Contract verified on Basescan
- [ ] Test contract functions:
  - `mintPrice()` returns correct value
  - `maxSupply()` returns 1000
  - `treasury()` returns correct address
  - `tokenURI(0)` returns metadata URL

---

## 🆘 TROUBLESHOOTING

### "Can't find proxy address"
```bash
# Run the helper script
node scripts/post-deployment-update.cjs

# Or manually check latest deployment
cat backend/deployments/latest-deployment.json
```

### "Upgrade script can't find address"
1. Set environment variable: `export NFT_PROXY_ADDRESS=0x...`
2. Or ensure `latest-deployment.json` exists
3. Or manually pass in deployment file path

### "Lost deployment files"
- Check Basescan: Proxy address is on-chain
- Check OpenZeppelin files: `.openzeppelin/unknown-8453.json`
- Search git history if committed

---

## 📦 WHAT TO BACKUP

**Critical files to backup after deployment:**

1. `backend/deployments/deployment-*.json` - Full deployment record
2. `backend/deployments/latest-deployment.json` - Easy reference
3. `backend/.openzeppelin/` - Upgrade state (entire directory)
4. `backend/ipfs-cids.json` - IPFS metadata CIDs

**Store these safely!** You'll need them for upgrades and auditing.

---

## 🎯 QUICK REFERENCE

**Find proxy address:**
```bash
node scripts/post-deployment-update.cjs
```

**Update frontend:**
```bash
# Edit src/lib/constants.ts
# Set NFT_CONTRACT_ADDRESS to proxy address
```

**Future upgrade:**
```bash
# Proxy address auto-detected from latest-deployment.json
npx hardhat run scripts/upgrade-nft.cjs --network base
```

---

**Everything is tracked automatically. Just run `post-deployment-update.cjs` after deployment!**

