# Contract Deployment Address Tracking

This directory contains all deployed contract addresses and deployment information.

## 📁 File Structure

### Master Tracking File (⭐ START HERE)
- **`all-contracts.json`** - **MASTER FILE** with all contracts in one place
  - NFT Proxy & Implementation
  - Faucet Proxy & Implementation
  - Token & Treasury addresses
  - Explorer links and configuration
  - **This is the single source of truth for all contract addresses**

### Network-Specific Files (Primary Locations)
- **`base-nft.json`** - NFT contract deployment on Base Mainnet
- **base-faucet.json** - Faucet contract deployment on Base Mainnet
- **baseSepolia-nft.json`** - NFT contract deployment on Base Sepolia (testnet)
- **baseSepolia-faucet.json`** - Faucet contract deployment on Base Sepolia (testnet)

These are the **PRIMARY** locations for contract addresses. Always check these files first.

### Reference Files
- **`latest-deployment.json`** - Quick reference to the most recent deployment
  - Automatically updated after each deployment
  - Contains proxy address and basic config
  - Useful for quick lookups

### Historical Files
- **`deployment-{timestamp}.json`** - Timestamped backups of all deployments
  - Created for every deployment
  - Useful for tracking deployment history
  - Never delete these - they're your audit trail

## 🔍 Finding Contract Addresses

### ⭐ EASIEST: Use Master File
```bash
# View all contracts at once
cat deployments/all-contracts.json

# Or use jq (if installed)
cat deployments/all-contracts.json | jq '.base.nft.proxy'
cat deployments/all-contracts.json | jq '.base.faucet.proxy'
```

### For NFT Contract:
```bash
# Read from master file (recommended)
cat deployments/all-contracts.json | grep -A 2 '"nft"'

# Or from network-specific file
cat deployments/base-nft.json | grep proxyAddress
```

### For Faucet Contract:
```bash
# Read from master file (recommended)
cat deployments/all-contracts.json | grep -A 2 '"faucet"'

# Or from network-specific file
cat deployments/base-faucet.json | grep fathomFaucet
```

## 📝 Updating Addresses

### Frontend Constants (`src/lib/constants.ts`)

**NFT Contract:**
```typescript
export const NFT_CONTRACT_ADDRESS = '0x...'; // Use PROXY address
```

**Faucet Contract:**
```typescript
export const FAUCET_CONTRACT_ADDRESS = '0x...'; // Use PROXY address
```

**Auto-update (recommended):**
```bash
# NFT
node scripts/post-deployment-update.cjs --update-frontend

# Faucet (manual update required)
# Edit src/lib/constants.ts directly
```

### Environment Variables (`.env` or `.env.local`)

For upgrade scripts and backend usage:
```env
# NFT Contract (for upgrade scripts)
NFT_PROXY_ADDRESS=0x...

# Faucet Contract (for upgrade scripts)
FAUCET_PROXY_ADDRESS=0x...
```

## ⚠️ Important Notes

1. **Always use PROXY addresses** for:
   - Frontend interactions
   - User-facing features
   - Environment variables
   - Public documentation

2. **Implementation addresses** are only needed for:
   - Contract upgrades
   - Verification on Basescan
   - Technical debugging

3. **Network-specific files** are the source of truth:
   - `base-nft.json` for Base Mainnet NFT
   - `base-faucet.json` for Base Mainnet Faucet
   - Upgrade scripts automatically read from these files

4. **Never delete deployment files**:
   - They serve as an audit trail
   - Useful for tracking changes over time
   - May be needed for verification or debugging

## 🔄 Upgrade Workflow

When upgrading contracts:

1. **Read current proxy address:**
   ```bash
   # From network-specific file
   cat deployments/base-nft.json | grep proxyAddress
   ```

2. **Run upgrade script:**
   ```bash
   # Scripts automatically read from network-specific files
   npx hardhat run scripts/upgrade-nft.cjs --network base
   ```

3. **New deployment info saved:**
   - Updated in network-specific file
   - New timestamped backup created
   - `latest-deployment.json` updated

## 📊 Current Deployments

### Base Mainnet
See `all-contracts.json` for the complete list. Quick reference:

- **NFT Contract (Proxy):** `0x9013308B750Cf645d4730F2Aeff8A5c55fD2723E`
  - Implementation: `0x68C8cac7e81E4cE75a95C5b5A1E3C9b89E6Fd58b`
  - Frontend: `src/lib/constants.ts` → `NFT_CONTRACT_ADDRESS`

- **Faucet Contract (Proxy):** `0x0E7Bb36b5E846344451c74662480A5083625Ea18`
  - Implementation: `0x15698267EeFe844d3017679FaC6c9d7ffa381772`
  - Frontend: `.env.local` → `NEXT_PUBLIC_FAUCET_CONTRACT_ADDRESS`

- **FATHOM Token:** `0x945320509683cfc75190684a8d258e8711353b07`

- **Treasury:** `0x950161c6aEFd6da1BcF48dddfbDB3503bDcA8126`

### Base Sepolia (Testnet)
- See `baseSepolia-*.json` files for testnet deployments

## 🛠️ Scripts Reference

### Deployment Scripts
- `npm run nft:deploy-mainnet` - Deploy NFT to Base Mainnet
- `npm run faucet:deploy-mainnet` - Deploy Faucet to Base Mainnet
- Both automatically update `all-contracts.json`

### Verification Scripts
- `npm run verify:all` - Verify all contracts (NFT + Faucet implementations) on Basescan
- Requires `BASESCAN_API_KEY` or `ETHERSCAN_API_KEY` in `.env`

### Post-Deployment Scripts
- `node scripts/post-deployment-update.cjs` - Track NFT addresses and update frontend
- `node scripts/post-deployment-update.cjs --update-frontend` - Auto-update frontend constants

### Upgrade Scripts
- `npx hardhat run scripts/upgrade-nft.cjs --network base` - Upgrade NFT contract
- Upgrade scripts automatically read proxy address from network-specific files

## 🔗 Explorer Links

All deployment files include explorer links:
- Base Mainnet: https://basescan.org
- Base Sepolia: https://sepolia.basescan.org

Example:
```json
{
  "explorer": {
    "proxy": "https://basescan.org/address/0x...",
    "implementation": "https://basescan.org/address/0x..."
  }
}
```

## 📞 Support

If you need to find or update contract addresses:
1. Check network-specific files first (`base-*.json`)
2. Check `latest-deployment.json` for quick reference
3. Use `post-deployment-update.cjs` for frontend updates
4. All addresses are also printed in deployment script output

