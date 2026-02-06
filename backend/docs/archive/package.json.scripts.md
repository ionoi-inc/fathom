# Recommended NPM Scripts to Add

Add these to `backend/package.json` under `"scripts"`:

```json
{
  "scripts": {
    "node": "hardhat node",
    "deploy:local": "hardhat run scripts/deploy-local.cjs --network localhost",
    "deploy:sepolia": "hardhat run scripts/deploy-prediction-market.cjs --network baseSepolia",
    "deploy:mainnet": "hardhat run scripts/deploy-prediction-market.cjs --network base",
    "console:local": "hardhat console --network localhost",
    "console:sepolia": "hardhat console --network baseSepolia",
    "test": "hardhat test",
    "test:local": "hardhat test --network localhost",
    "compile": "hardhat compile",
    "accounts": "hardhat run scripts/start-local-testnet.cjs --network localhost"
  }
}
```

Then you can use:

```bash
# Start local node
npm run node

# Deploy to local (in another terminal)
npm run deploy:local

# View test accounts
npm run accounts

# Interactive console
npm run console:local
```
