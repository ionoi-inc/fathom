# 🚀 MAINNET DEPLOYMENT - READY CHECKLIST

## ✅ Contract Status

- **Contract is UPGRADEABLE** ✅
  - Uses UUPS (Universal Upgradeable Proxy Standard)
  - Protected by `_authorizeUpgrade` (onlyOwner)
  - Can be upgraded if bugs are found

- **Contract Configuration** ✅
  - Payment Token: `0x945320509683cfc75190684a8d258e8711353b07` (FATHOM on Base)
  - Mint Price: 1,000,000 FTHM
  - Max Supply: 1,000 NFTs
  - Treasury: `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`
  - Burn Split: 50% to burn address, 50% to treasury

## ✅ Configuration Updates Made

1. **WalletContextProvider** ✅
   - Removed Base Sepolia testnet
   - Only Base Mainnet (8453) configured

2. **Frontend Constants** ✅
   - NFT_CONTRACT_ADDRESS set to placeholder (will update after deployment)
   - All other constants verified

3. **Deployment Script** ✅
   - Ready for mainnet deployment
   - Includes validation checks
   - Auto-verifies contract on Basescan

## 📋 PRE-DEPLOYMENT CHECKLIST

### Before You Fund the Wallet

Run the pre-deployment check:
```bash
cd backend
npm run nft:pre-deploy-check
```

This will verify:
- ✅ Environment variables are set
- ✅ Wallet has sufficient balance
- ✅ Connected to Base Mainnet (8453)
- ✅ Contract compiles
- ✅ Deployment script configuration is correct
- ✅ Contract is upgradeable
- ✅ BASE_URI is set (not placeholder)

### Required Environment Variables

Make sure these are in `.env.local`:
```bash
FATHM_EVM_PRIVATE_KEY=your_private_key_here
BASESCAN_API_KEY=your_basescan_api_key_here
BASE_RPC_URL=https://mainnet.base.org  # Optional, for faster RPC
```

### Required Wallet Balance

- **Minimum**: 0.01 ETH on Base Mainnet
- **Recommended**: 0.02 ETH (for gas buffer)

### Metadata Setup (If Not Done)

1. Generate metadata:
```bash
npm run nft:generate-metadata
```

2. Upload to IPFS:
```bash
npm run nft:upload-ipfs
```

3. Update `scripts/deploy-nft.cjs` line 22:
   - Replace `PLACEHOLDER_UPDATE_AFTER_METADATA_UPLOAD`
   - With: `ipfs://YOUR_METADATA_CID/`

## 🚀 DEPLOYMENT STEPS

### Step 1: Pre-Deployment Check
```bash
cd backend
npm run nft:pre-deploy-check
```

**DO NOT PROCEED** if there are any errors!

### Step 2: Fund Wallet
- Send at least 0.01 ETH to your deployer wallet on Base Mainnet
- Verify balance: Check on Basescan

### Step 3: Deploy
```bash
npm run nft:deploy-mainnet
```

### Step 4: Post-Deployment

1. **Save the proxy address** from deployment output
2. **Update frontend constants**:
   - Edit `src/lib/constants.ts`
   - Update `NFT_CONTRACT_ADDRESS` with the proxy address

3. **Verify on Basescan**:
   - Visit: `https://basescan.org/address/PROXY_ADDRESS`
   - Should show "Verified" badge

4. **Test Contract**:
   - Read `mintPrice()` → Should return `1000000000000000000000000`
   - Read `maxSupply()` → Should return `1000`
   - Read `treasury()` → Should return `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`

## ⚠️ IMPORTANT NOTES

1. **Contract is Upgradeable**: If bugs are found, you can upgrade via UUPS
2. **Treasury Address**: Double-check `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126` is correct
3. **Mint Price**: 1M FTHM is final (can be changed by owner later if needed)
4. **Max Supply**: 1,000 NFTs is hardcoded and cannot be increased
5. **BASE_URI**: Must be set before deployment (IPFS CID)

## 🎯 Success Criteria

Deployment is successful when:
- ✅ Pre-deployment check passes
- ✅ Contract deploys without errors
- ✅ Contract verifies on Basescan
- ✅ All read functions return expected values
- ✅ Frontend constants updated
- ✅ Ready for first mint

## 📞 If Something Goes Wrong

1. Check deployment logs in `backend/deployments/`
2. Verify all environment variables
3. Check wallet balance on Basescan
4. Review error messages in console
5. Contract is upgradeable, so bugs can be fixed if needed

---

**You're ready when:**
- ✅ Pre-deployment check passes
- ✅ Wallet is funded
- ✅ BASE_URI is set
- ✅ You've reviewed all configuration

Good luck! 🚀










