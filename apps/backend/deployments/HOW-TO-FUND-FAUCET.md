# How to Fund the Faucet

## ✅ Easiest Method: Send Directly from Your Wallet

The faucet contract accepts direct transfers - no special function needed!

### Send FATHOM Tokens:
1. Open your wallet (MetaMask, etc.)
2. Make sure you're on **Base Mainnet** (Chain ID: 8453)
3. Send FATHOM tokens to the faucet address:
   ```
   [Your Faucet Address]
   ```
4. That's it! The tokens will be held by the contract automatically.

### Send ETH:
1. Open your wallet
2. Make sure you're on **Base Mainnet**
3. Send ETH to the faucet address:
   ```
   [Your Faucet Address]
   ```
4. The contract's `receive()` function will automatically accept it.

## 📊 Check Balance

After sending, verify the faucet received the funds:
- **Basescan**: https://basescan.org/address/[Your Faucet Address]
- Look for:
  - **Token Balance**: FATHOM tokens held
  - **ETH Balance**: ETH held

## 🔧 Optional: Use Funding Script

If you prefer using a script (not required):

```bash
npm run faucet:fund -- --address=0xYourFaucetAddress --tokens=10000000 --eth=1
```

This does the same thing as sending directly, just automated.

## 💡 Recommended Amounts

- **FATHOM Tokens**: 10M+ (enough for ~100 claims)
- **ETH**: 1+ ETH (enough for ~100,000 claims at $0.02 each)

## ⚠️ Important Notes

1. **Always send to the PROXY address** (not implementation)
2. **Double-check the address** before sending
3. **Start with a small test amount** if unsure
4. **The contract holds the funds** - they're safe and ready for claims

## 🎯 That's It!

Once funded, users can immediately start claiming from the faucet. No additional setup needed!

