# FATHOM NFT PROFESSIONAL DEPLOYMENT GUIDE

## Overview

This guide provides step-by-step instructions for deploying the Fathom NFT contract with professional-grade practices including IPFS metadata hosting, contract verification, and post-deployment validation.

---

## Prerequisites

### 1. Environment Variables

Add to `.env.local`:

```bash
# Wallet
FATHM_EVM_PRIVATE_KEY=your_private_key_here

# RPC (optional, uses public RPC if not set)
BASE_RPC_URL=https://mainnet.base.org

# Basescan (for contract verification)
BASESCAN_API_KEY=your_basescan_api_key

# Pinata (for IPFS uploads)
PINATA_JWT=your_pinata_jwt_token
# OR
PINATA_API_KEY=your_pinata_api_key
PINATA_API_SECRET=your_pinata_secret
```

### 2. Get API Keys

- **Basescan API**: https://basescan.org/myapikey
- **Pinata IPFS**: https://pinata.cloud (free tier available)

### 3. Fund Deployer Wallet

**Testnet (Base Sepolia)**:
- Address: Check your `FATHM_EVM_PRIVATE_KEY` address
- Faucet: https://www.coinbase.com/faucets/base-ethereum-sepolia-faucet
- Need: ~0.01 ETH for deployment

**Mainnet (Base)**:
- Need: ~0.005-0.01 ETH for deployment + gas buffer

---

## Deployment Process

### Step 1: Generate Metadata

```bash
cd backend
npm run nft:generate-metadata
```

This creates 1,000 metadata JSON files in `backend/metadata/`:
- `0.json` through `999.json` (token metadata)
- `collection.json` (OpenSea collection info)

**Review the metadata** in `backend/metadata/` and customize if needed.

---

### Step 2: Upload to IPFS

#### Option A: Using Pinata (Recommended)

```bash
npm run nft:upload-ipfs
```

This will:
1. Upload `fathom-thinking-nft.png` to IPFS
2. Upload entire metadata folder to IPFS
3. Save CIDs to `backend/ipfs-cids.json`
4. Display the Base URI to use

**Save the output!** You'll need:
- Image CID: `QmXXXXXX...`
- Metadata CID: `QmYYYYYY...`
- Base URI: `ipfs://QmYYYYYY.../`

#### Option B: Manual IPFS Upload

1. Upload `public/images/fathom-thinking-nft.png` to IPFS
2. Note the image CID
3. Update `IMAGE_BASE_CID` in `generate-metadata.cjs`
4. Regenerate metadata: `npm run nft:generate-metadata`
5. Upload `backend/metadata/` folder to IPFS
6. Note the metadata folder CID

---

### Step 3: Update Deployment Script

Edit `backend/scripts/deploy-nft.cjs`:

```javascript
// Line 22 - Update with your metadata CID
const BASE_URI = "ipfs://QmYourMetadataCIDHere/";
```

Replace `PLACEHOLDER_UPDATE_AFTER_METADATA_UPLOAD` with your actual IPFS CID from Step 2.

---

### Step 4: Deploy to Testnet

```bash
npm run nft:deploy-testnet
```

**What happens:**
1. Validates wallet balance
2. Deploys UUPS upgradeable proxy
3. Validates deployment configuration
4. Saves deployment info to `backend/deployments/`
5. Waits 30 seconds for Basescan indexing
6. Verifies contract on Basescan

**Expected Output:**
```
🚀 FATHOM NFT DEPLOYMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Deploying with account: 0x950...
Account balance: 0.05 ETH

📋 Configuration:
  Payment Token: 0x9453...
  Mint Price: 1000000.0 FTHM
  Max Supply: 1000
  Treasury: 0x950...
  Base URI: ipfs://QmXXX.../

🔨 Deploying Proxy Contract...

✅ Deployment Successful!
  Proxy Address: 0xABCD...
  Implementation: 0x1234...

🔍 Validating Deployment...
✅ All validations passed!

💾 Deployment info saved to: deployment-1234567890.json

⏳ Waiting 30 seconds before verification...
🔐 Verifying Implementation Contract...
✅ Implementation verified!

🎉 DEPLOYMENT COMPLETE!
```

---

### Step 5: Validate Testnet Deployment

#### A. Check Basescan

Visit: `https://sepolia.basescan.org/address/PROXY_ADDRESS`

Verify:
- ✅ Contract is verified (green checkmark)
- ✅ Proxy contract shows correct implementation
- ✅ Read contract functions are accessible

#### B. Test Contract Functions

Using Basescan "Read Contract" tab:
1. `mintPrice()` → Should return `1000000000000000000000000` (1M tokens with 18 decimals)
2. `maxSupply()` → Should return `1000`
3. `treasury()` → Should return `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`
4. `paymentToken()` → Should return `0x945320509683cfc75190684a8d258e8711353b07`
5. `tokenURI(0)` → Should return `ipfs://YOUR_CID/0.json`

#### C. Test Metadata

Visit: `https://ipfs.io/ipfs/YOUR_METADATA_CID/0.json`

Should display:
```json
{
  "name": "Fathom Collective #0",
  "description": "...",
  "image": "ipfs://YOUR_IMAGE_CID/fathom-thinking-nft.png",
  "attributes": [...]
}
```

#### D. Test Minting (Optional)

1. Get testnet FATHOM tokens
2. Approve NFT contract to spend tokens
3. Call `mint(1)` function
4. Verify NFT appears in wallet

---

### Step 6: Update Frontend

Edit `src/lib/constants.ts`:

```typescript
export const NFT_CONTRACT_ADDRESS = '0xYOUR_DEPLOYED_PROXY_ADDRESS';
```

Test the mint page at: `http://localhost:3000/mint`

---

### Step 7: Deploy to Mainnet

⚠️ **CRITICAL: Only proceed if testnet deployment is fully validated!**

1. **Double-check configuration**:
   - Metadata CID is correct
   - Base URI is correct in deploy script
   - Treasury address is correct
   - Mint price is correct (1M FTHM = 1e24 wei)

2. **Ensure mainnet wallet has ETH**:
   - Need ~0.01 ETH for deployment + buffer
   - Address: `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`

3. **Deploy**:
   ```bash
   npm run nft:deploy-mainnet
   ```

4. **Verify on Basescan**:
   - Visit: `https://basescan.org/address/PROXY_ADDRESS`
   - Verify contract is verified
   - Test all read functions

5. **Update Frontend**:
   ```typescript
   export const NFT_CONTRACT_ADDRESS = '0xYOUR_MAINNET_PROXY_ADDRESS';
   ```

6. **Test Minting**:
   - Visit: `https://fathomtheabyss.xyz/mint`
   - Connect wallet
   - Ensure 1M+ FATHOM balance
   - Approve spending
   - Mint NFT
   - Verify NFT appears in wallet

---

## Post-Deployment

### Update BaseURI (If Needed)

If you need to change the metadata URI after deployment:

```bash
npx hardhat console --network base  # or baseSepolia
```

```javascript
const nft = await ethers.getContractAt("FathomNFT", "PROXY_ADDRESS");
await nft.setBaseURI("ipfs://NEW_CID/");
```

### OpenSea Integration

**Testnet**:
- Visit: https://testnets.opensea.io/assets/base-sepolia/PROXY_ADDRESS/0
- Metadata should load automatically within 15 minutes

**Mainnet**:
- Visit: https://opensea.io/assets/base/PROXY_ADDRESS/0
- Request indexing if needed: https://opensea.io/collection/YOUR_COLLECTION/edit

### Contract Upgrade (Future)

Since this is a UUPS upgradeable contract:

```bash
npx hardhat run scripts/upgrade-nft.cjs --network base
```

(You'll need to create this script when upgrades are needed)

---

## Security Checklist

Before mainnet deployment, verify:

- [ ] Private keys are secured (never commit to git)
- [ ] Treasury address is correct
- [ ] Mint price is correct (1M FTHM = 1e24 wei)
- [ ] Max supply is correct (1000)
- [ ] Payment token address is correct
- [ ] Metadata is immutably stored on IPFS
- [ ] Contract is verified on Basescan
- [ ] All test mints work correctly on testnet
- [ ] Burn mechanism works (50% to 0x...dEaD)
- [ ] Treasury receives 50% correctly
- [ ] Owner functions are restricted (onlyOwner)
- [ ] Reentrancy guards are in place

---

## Troubleshooting

### "Insufficient funds for gas"
- Fund the deployer wallet with more ETH

### "Verification failed"
- Wait longer (sometimes Basescan is slow)
- Try manual verification on Basescan
- Ensure BASESCAN_API_KEY is set

### "Metadata not loading"
- Wait 15-30 minutes for IPFS propagation
- Try different gateways: `gateway.pinata.cloud`, `cloudflare-ipfs.com`
- Verify CID is correct

### "Image not displaying"
- Check image CID in metadata JSON
- Verify image uploaded to IPFS correctly
- Test direct IPFS link

---

## Deployment Artifacts

All deployment info is saved to:
- `backend/deployments/deployment-TIMESTAMP.json` - Full deployment record
- `backend/ipfs-cids.json` - IPFS CIDs
- `backend/.openzeppelin/` - OpenZeppelin upgrade state

**Backup these files!** You'll need them for upgrades and auditing.

---

## Support

If you encounter issues:
1. Check deployment logs in `backend/deployments/`
2. Verify contract on Basescan
3. Test individual functions manually
4. Check IPFS gateway status

---

## Summary

**Testnet Deployment:**
```bash
npm run nft:generate-metadata
npm run nft:upload-ipfs
# Update BASE_URI in deploy script
npm run nft:deploy-testnet
# Validate everything works
```

**Mainnet Deployment:**
```bash
# After successful testnet validation
npm run nft:deploy-mainnet
# Update frontend constants
# Test minting on production
```

✅ **Production-ready deployment complete!**
