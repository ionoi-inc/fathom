# Solana Wallet Keypairs

This directory contains Solana wallet keypairs for the Fathom system.

## Wallet Configuration

- **FATHM**: Token deployment wallet
- **ABYSS**: Copy trading wallet

## File Structure

Place your JSON keypair files here:
- `fathm-keypair.json` - FATHM wallet keypair
- `abyss-keypair.json` - ABYSS wallet keypair

## Security

⚠️ **IMPORTANT**:
- These files contain private keys and are in `.gitignore`
- Never commit these files to version control
- Keep backups in a secure location
- Use environment variables for production deployments

## Extracting Private Keys

To extract the private key from a JSON keypair for wallet import:

```bash
cd backend
node scripts/extract-solana-private-key.js wallets/fathm-keypair.json FATHM
node scripts/extract-solana-private-key.js wallets/abyss-keypair.json ABYSS
```

This will output:
- Public key (address)
- Private key in Base58 format (for importing into Phantom/Solflare)
- Private key in Hex format (for programmatic use)

## Importing into Wallets

1. Use the Base58 private key output
2. In Phantom/Solflare: Settings → Add/Connect Wallet → Import Private Key
3. Paste the Base58 private key

## Usage in Code

The wallets can be loaded programmatically:

```typescript
import { Keypair } from '@solana/web3.js';
import * as fs from 'fs';

const keypairData = JSON.parse(fs.readFileSync('wallets/fathm-keypair.json', 'utf-8'));
const keypair = Keypair.fromSecretKey(Uint8Array.from(keypairData));
const publicKey = keypair.publicKey.toBase58();
```

