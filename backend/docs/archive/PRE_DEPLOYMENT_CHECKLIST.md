# FATHOM NFT PRE-DEPLOYMENT CHECKLIST

## ✅ Environment Setup

### API Keys & Credentials
- [ ] `FATHM_EVM_PRIVATE_KEY` set in `.env.local`
- [ ] `BASESCAN_API_KEY` obtained and set (https://basescan.org/myapikey)
- [ ] `PINATA_JWT` or `PINATA_API_KEY` obtained and set (https://pinata.cloud)
- [ ] Deployer wallet funded with ETH
  - Testnet: 0.01 ETH minimum
  - Mainnet: 0.01 ETH minimum

### Contract Configuration Review
- [ ] Mint price: **1,000,000 FTHM** (verified in `deploy-nft.cjs`)
- [ ] Max supply: **1,000 NFTs** (verified in `deploy-nft.cjs`)
- [ ] Treasury address: `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`
- [ ] Payment token: `0x945320509683cfc75190684a8d258e8711353b07` (FATHOM on Base)
- [ ] Burn address: `0x000000000000000000000000000000000000dEaD`
- [ ] 50/50 split verified in contract (line 56-57)

---

## ✅ Metadata Preparation

### Generate Metadata
```bash
cd backend
npm run nft:generate-metadata
```

- [ ] Metadata generated in `backend/metadata/`
- [ ] Review `metadata/0.json` - verify structure
- [ ] Review `metadata/collection.json` - verify collection info
- [ ] Customize attributes if needed in `generate-metadata.cjs`
- [ ] Verify collection name: "Fathom Collective"
- [ ] Verify royalty: 5% (500 basis points)

### Upload to IPFS
```bash
npm run nft:upload-ipfs
```

- [ ] Image uploaded successfully
- [ ] Image CID saved: `QmXXXXXX...`
- [ ] Metadata folder uploaded successfully
- [ ] Metadata CID saved: `QmYYYYYY...`
- [ ] `ipfs-cids.json` file created
- [ ] Test image URL: `https://ipfs.io/ipfs/IMAGE_CID`
- [ ] Test metadata URL: `https://ipfs.io/ipfs/METADATA_CID/0.json`
- [ ] Metadata JSON displays correctly
- [ ] Image loads in metadata JSON

### Update Deployment Script
- [ ] Edit `scripts/deploy-nft.cjs` line 22
- [ ] Replace `PLACEHOLDER_UPDATE_AFTER_METADATA_UPLOAD`
- [ ] With: `ipfs://YOUR_METADATA_CID/`
- [ ] Verify trailing slash is present

---

## ✅ Contract Security Audit

### Code Review
- [ ] Review `contracts/FathomNFT.sol` for typos
- [ ] Verify `mintPrice` parameter in initialize
- [ ] Verify `maxSupply` parameter in initialize
- [ ] Verify `treasury` parameter in initialize
- [ ] Verify `baseTokenURI` parameter in initialize
- [ ] Check burn logic (line 63)
- [ ] Check treasury transfer logic (line 64)
- [ ] Verify `onlyOwner` modifiers on admin functions
- [ ] Check reentrancy guards on `mint()` function
- [ ] Verify UUPS upgradeability authorization

### Test Compilation
```bash
npx hardhat compile
```

- [ ] Contract compiles without errors
- [ ] No warnings about pragma versions
- [ ] OpenZeppelin imports resolve correctly

---

## ✅ Testnet Deployment

### Pre-Deploy
- [ ] Testnet wallet has sufficient ETH
- [ ] Network set to `baseSepolia` in command
- [ ] BASE_URI updated with IPFS CID
- [ ] Review deployment script one more time

### Deploy to Testnet
```bash
npm run nft:deploy-testnet
```

- [ ] Deployment successful
- [ ] Proxy address received
- [ ] Implementation address received
- [ ] Deployment info saved to `deployments/`
- [ ] Contract verification succeeded

### Post-Deploy Validation
- [ ] Visit proxy on Basescan Sepolia
- [ ] Contract shows "Verified" badge
- [ ] Read `mintPrice()` → Returns `1000000000000000000000000`
- [ ] Read `maxSupply()` → Returns `1000`
- [ ] Read `treasury()` → Returns correct address
- [ ] Read `paymentToken()` → Returns FATHOM address
- [ ] Read `tokenURI(0)` → Returns correct IPFS URI
- [ ] Visit tokenURI URL → JSON displays correctly
- [ ] Image in JSON loads correctly

### Test Minting (Optional but Recommended)
- [ ] Get testnet FATHOM tokens
- [ ] Approve NFT contract for 1M FATHOM
- [ ] Call `mint(1)` function
- [ ] Transaction succeeds
- [ ] NFT appears in wallet
- [ ] Treasury receives 500k FATHOM
- [ ] Burn address receives 500k FATHOM
- [ ] NFT metadata displays correctly in wallet

---

## ✅ Frontend Integration (Testnet)

### Update Constants
- [ ] Edit `src/lib/constants.ts`
- [ ] Update `NFT_CONTRACT_ADDRESS` with proxy address
- [ ] Verify `NFT_MINT_PRICE` is `1_000_000`
- [ ] Verify `TREASURY_WALLET_ADDRESS` is correct

### Test Frontend
```bash
npm run dev
```

- [ ] Navigate to `/mint` page
- [ ] NFT image displays correctly
- [ ] Mint price shows "1M FTHM"
- [ ] Connect wallet works
- [ ] Balance check works
- [ ] Approve transaction can be initiated
- [ ] Mint transaction can be initiated
- [ ] Success state shows after mint
- [ ] Transaction hash links work

---

## ✅ Pre-Mainnet Final Checks

### Security
- [ ] Private keys never committed to git
- [ ] `.env.local` in `.gitignore`
- [ ] No hardcoded secrets in code
- [ ] All admin functions protected by `onlyOwner`
- [ ] Reentrancy guards in place
- [ ] No arithmetic overflow issues (using Solidity 0.8.22)

### Configuration
- [ ] IPFS metadata immutable (no plans to change)
- [ ] Image CID permanent (pinned on Pinata)
- [ ] Metadata CID permanent (pinned on Pinata)
- [ ] Treasury address is correct (FATHM Agent wallet)
- [ ] Mint price is final (1M FATHOM)
- [ ] Max supply is final (1,000 NFTs)
- [ ] Contract name is correct ("Fathom Collective")
- [ ] Contract symbol is correct ("FTHM_NFT")

### Testnet Validation Complete
- [ ] Testnet deployment 100% functional
- [ ] All read functions return expected values
- [ ] Mint function works correctly
- [ ] Treasury receives 50% correctly
- [ ] Burn address receives 50% correctly
- [ ] Frontend integration works
- [ ] OpenSea testnet displays NFT correctly

---

## ✅ Mainnet Deployment

### Final Pre-Deploy
- [ ] **PAUSE**: Review entire checklist above
- [ ] **PAUSE**: Triple-check all addresses
- [ ] **PAUSE**: Verify IPFS metadata is correct
- [ ] Mainnet wallet has 0.01+ ETH
- [ ] `BASE_RPC_URL` set (optional, for faster RPC)
- [ ] Backup all deployment files from testnet
- [ ] Take a deep breath ☕

### Deploy to Mainnet
```bash
npm run nft:deploy-mainnet
```

- [ ] Deployment successful
- [ ] Proxy address received and saved
- [ ] Implementation address received and saved
- [ ] Deployment JSON saved to `deployments/`
- [ ] Contract verification succeeded
- [ ] No errors in deployment logs

### Immediate Post-Deploy
- [ ] Visit proxy on Basescan mainnet
- [ ] Contract shows "Verified" badge
- [ ] Validate all read functions (same as testnet)
- [ ] Update frontend `constants.ts` with mainnet address
- [ ] Deploy frontend to production
- [ ] Test mint page on production domain

### Final Validation
- [ ] Mint NFT on mainnet (owner test)
- [ ] Verify NFT appears in wallet
- [ ] Verify treasury received 500k FATHOM
- [ ] Verify burn address received 500k FATHOM
- [ ] Check NFT on OpenSea mainnet
- [ ] Test minting from user perspective
- [ ] Monitor first 5-10 public mints
- [ ] Announce to community 🎉

---

## 📋 Emergency Contacts

**If deployment fails:**
1. Check deployment logs in `backend/deployments/`
2. Verify all environment variables are set
3. Check wallet balance
4. Review Basescan for revert reasons
5. Check Hardhat error messages

**Contract Issues:**
- UUPS upgrade available if critical bugs found
- Owner can update baseURI if metadata needs fixing
- Owner can update mint price if needed
- Cannot increase max supply (hardcoded)

---

## 📝 Post-Deployment Tasks

After successful mainnet deployment:

- [ ] Update documentation with final addresses
- [ ] Announce deployment to community
- [ ] Share OpenSea collection link
- [ ] Monitor contract events
- [ ] Set up event monitoring (optional)
- [ ] Create upgrade procedures document (for future)
- [ ] Archive deployment artifacts
- [ ] Update project README with NFT info

---

## 🎯 Success Criteria

**Deployment is successful when:**
- ✅ Contract deployed and verified on Basescan
- ✅ All configuration parameters are correct
- ✅ Test mint completes successfully
- ✅ 50/50 split works correctly
- ✅ Metadata loads on IPFS
- ✅ OpenSea displays NFT correctly
- ✅ Frontend mint page works
- ✅ First public mint succeeds

**You're ready to deploy when:**
- ✅ Every checkbox above is checked
- ✅ Testnet deployment is 100% functional
- ✅ You've tested the full mint flow
- ✅ IPFS metadata is permanent and correct
- ✅ You're confident in the configuration

---

Good luck! 🚀
