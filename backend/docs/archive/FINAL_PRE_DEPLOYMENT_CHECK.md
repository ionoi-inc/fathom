# 🚨 FINAL PRE-DEPLOYMENT VERIFICATION CHECKLIST
**DO NOT DEPLOY until ALL items are verified ✅**

## ✅ CRITICAL CONFIGURATION VALUES

### Contract Deployment Settings (`scripts/deploy-nft.cjs`)

- [x] **PAYMENT_TOKEN**: `0x945320509683cfc75190684a8d258e8711353b07` (FATHOM on Base)
- [x] **MINT_PRICE**: `parseEther("2000000")` = 2,000,000 FTHM (2M FTHM) ✅
- [x] **MAX_SUPPLY**: `1000` NFTs
- [x] **TREASURY**: `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126` (FATHM Agent EVM Address)
- [x] **BASE_URI**: `ipfs://bafkreibjitb5ewgyitwqkt7ja4nxhuwhtgmpoidmgpgkcgasltvujxxuze`

### Frontend Constants (`src/lib/constants.ts`)

- [x] **NFT_MINT_PRICE**: `2_000_000` (2M FTHM) ✅
- [x] **TREASURY_WALLET_ADDRESS**: `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126` ✅

### Metadata (`backend/metadata/metadata.json`)

- [x] **Description**: "An early adopter badge for the Fathom autonomous trading network. A limited edition collectible for supporters of the Fathom ecosystem." ✅
- [x] **Mint Cost Attribute**: "2M FTHM" ✅
- [x] **Edition Attribute**: "Early Adopter" ✅
- [x] **Image CID**: `bafybeicgpzrbfhkdhev6xw7xa22b37v3uqrwbmyto7nftrit5uubj46dry`

### IPFS Status

- [x] **Image uploaded**: ✅ CID `bafybeicgpzrbfhkdhev6xw7xa22b37v3uqrwbmyto7nftrit5uubj46dry`
- [x] **Metadata uploaded**: ✅ CID `bafkreibjitb5ewgyitwqkt7ja4nxhuwhtgmpoidmgpgkcgasltvujxxuze`
- [x] **Test metadata URL**: https://ipfs.io/ipfs/bafkreibjitb5ewgyitwqkt7ja4nxhuwhtgmpoidmgpgkcgasltvujxxuze
- [x] **Test image URL**: https://ipfs.io/ipfs/bafybeicgpzrbfhkdhev6xw7xa22b37v3uqrwbmyto7nftrit5uubj46dry

---

## ✅ CONTRACT VERIFICATION

### Security Features

- [x] **UUPS Upgradeable**: ✅ Contract CAN be upgraded after deployment
- [x] **Reentrancy Protection**: ✅ `nonReentrant` modifier on mint function
- [x] **Owner-Only Upgrades**: ✅ `_authorizeUpgrade` protected by `onlyOwner`
- [x] **Burn Split**: ✅ 50% to burn address, 50% to treasury
- [x] **Max Supply Enforcement**: ✅ Hardcoded to 1000, cannot exceed

### Mint Logic

- [x] **Mint Price**: 2M FTHM per NFT (contract will use value from `initialize`)
- [x] **Payment Flow**: User approves → Contract receives → Split 50/50 → Mint NFT
- [x] **Burn Address**: `0x000000000000000000000000000000000000dEaD`
- [x] **Treasury Address**: `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`

---

## ✅ ENVIRONMENT & WALLET

### Environment Variables

- [x] **FATHOM_EVM_PRIVATE_KEY**: ✅ Set in `.env`
- [x] **PINATA credentials**: ✅ Set (for future metadata updates if needed)
- [ ] **BASESCAN_API_KEY**: ⚠️ Not set (contract verification may fail, but can verify manually)

### Wallet Requirements

- [ ] **FATHM wallet funded**: ⚠️ Verify wallet has at least 0.01 ETH on Base Mainnet
- [ ] **Wallet address matches**: ⚠️ Verify private key derives to expected address
  - Expected FATHM address (verify): Check by running `npx tsx scripts/verify_current_addresses.ts`

---

## ⚠️ CRITICAL FINAL CHECKS (Do these NOW)

### 1. Verify Wallet Balance
```bash
# Check Base mainnet balance for deployer wallet
# Visit: https://basescan.org/address/YOUR_FATHM_ADDRESS
# Ensure: At least 0.01 ETH for deployment + gas buffer
```

### 2. Verify Treasury Address
```
Expected: 0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126
Verify: This is your FATHM wallet address (the deployer)
```

### 3. Verify Mint Price Math
```
2,000,000 FTHM = 2,000,000 * 10^18 wei = 2000000000000000000000000 wei
Contract receives: 2M FTHM
  → Burn: 1M FTHM (50%)
  → Treasury: 1M FTHM (50%)
```

### 4. Verify BASE_URI Format
```
Current: ipfs://bafkreibjitb5ewgyitwqkt7ja4nxhuwhtgmpoidmgpgkcgasltvujxxuze
Format: ipfs://CID (points directly to metadata.json file)
Contract tokenURI: Returns BASE_URI directly (no tokenId append)
```

### 5. Test Metadata URL
- Open in browser: https://ipfs.io/ipfs/bafkreibjitb5ewgyitwqkt7ja4nxhuwhtgmpoidmgpgkcgasltvujxxuze
- Verify JSON loads correctly
- Verify image URL in metadata is correct
- Verify description says "early adopter badge"

---

## ✅ DEPLOYMENT COMMAND

**When ready, run:**
```bash
cd backend
npm run nft:deploy-mainnet
```

**What will happen:**
1. Deploys UUPS proxy contract
2. Initializes with: paymentToken, mintPrice (2M), maxSupply (1000), treasury, baseURI
3. Validates all values match deployment script
4. Saves deployment info to `deployments/deployment-TIMESTAMP.json`
5. Attempts to verify contract on Basescan (may fail if BASESCAN_API_KEY not set)

---

## ✅ POST-DEPLOYMENT CHECKLIST

After deployment succeeds:

1. **Save proxy address** from deployment output
2. **Verify contract on Basescan** (if auto-verify failed, verify manually)
3. **Test contract read functions**:
   - `mintPrice()` → Should return `2000000000000000000000000` (2M with 18 decimals)
   - `maxSupply()` → Should return `1000`
   - `treasury()` → Should return `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`
   - `paymentToken()` → Should return `0x945320509683cfc75190684a8d258e8711353b07`
   - `tokenURI(0)` → Should return the BASE_URI
4. **Update frontend**:
   - Edit `src/lib/constants.ts`
   - Update `NFT_CONTRACT_ADDRESS` with proxy address
5. **Test metadata**: Visit tokenURI in browser, verify it loads
6. **Optional test mint**: Mint 1 NFT, verify treasury receives 1M, burn receives 1M

---

## 🚨 FINAL CONFIRMATION

**Before deploying, confirm:**

- [ ] I have verified wallet has sufficient ETH (0.01+ ETH)
- [ ] I have verified FATHM wallet address matches expected treasury address
- [ ] I have confirmed mint price is 2M FTHM (not 1M)
- [ ] I have confirmed metadata description is correct ("early adopter badge")
- [ ] I have tested metadata URL loads correctly
- [ ] I understand contract is upgradeable if issues are found
- [ ] I understand 50% goes to burn, 50% goes to treasury
- [ ] I have reviewed all configuration values above

**Only proceed when ALL items are checked ✅**

---

## 📝 DEPLOYMENT ARTIFACTS

After deployment, save these files:
- `backend/deployments/deployment-TIMESTAMP.json` - Full deployment record
- `backend/.openzeppelin/` - OpenZeppelin upgrade state
- `backend/ipfs-cids.json` - IPFS CIDs

**Backup these files! You'll need them for upgrades.**

---

## 🆘 IF SOMETHING GOES WRONG

1. **Contract is upgradeable** - Bugs can be fixed via UUPS upgrade
2. **Owner can update**:
   - `setBaseURI()` - Fix metadata if needed
   - `setMintPrice()` - Adjust price if needed
   - `setTreasury()` - Update treasury if needed
3. **Cannot change**: Max supply (hardcoded to 1000)

---

**Ready to deploy? Run: `npm run nft:deploy-mainnet`**

