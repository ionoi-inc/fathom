/**
 * Extract Private Key from Solana JSON Keypair
 *
 * Usage: node extract-solana-private-key.js <keypair-file.json> [wallet-name]
 *
 * This script reads a Solana JSON keypair file and extracts:
 * 1. The public key (address)
 * 2. The private key in base58 format (for wallet import)
 * 3. The private key in hex format (for programmatic use)
 */

const fs = require('fs');
const path = require('path');
const { Keypair } = require('@solana/web3.js');

// bs58 v6 uses default export
const bs58 = require('bs58').default || require('bs58');

function extractPrivateKey(keypairPath, walletName = 'wallet') {
    try {
        // Read the JSON keypair file
        const keypairData = JSON.parse(fs.readFileSync(keypairPath, 'utf-8'));

        // Validate it's a keypair array (64 bytes = 32 bytes secret + 32 bytes public)
        if (!Array.isArray(keypairData) || keypairData.length !== 64) {
            throw new Error('Invalid keypair format. Expected array of 64 numbers.');
        }

        // Create Keypair from the array
        const keypair = Keypair.fromSecretKey(Uint8Array.from(keypairData));

        // Extract public key
        const publicKey = keypair.publicKey.toBase58();

        // Extract private key (first 32 bytes of the keypair array)
        const secretKey = Uint8Array.from(keypairData.slice(0, 32));
        const privateKeyBase58 = bs58.encode(secretKey);
        const privateKeyHex = Buffer.from(secretKey).toString('hex');

        // Full keypair in Base58 (for some wallet imports that need the full 64-byte array)
        const fullKeypairBase58 = bs58.encode(Uint8Array.from(keypairData));

        // Output results
        console.log('\n' + '='.repeat(60));
        console.log(`Wallet: ${walletName.toUpperCase()}`);
        console.log('='.repeat(60));
        console.log(`Public Key (Address): ${publicKey}`);
        console.log(`\nPrivate Key (Base58 - Secret Key Only - for most wallets):`);
        console.log(privateKeyBase58);
        console.log(`\nFull Keypair (Base58 - 64 bytes - for some wallet imports):`);
        console.log(fullKeypairBase58);
        console.log(`\nPrivate Key (Hex - for programmatic use):`);
        console.log(`0x${privateKeyHex}`);
        console.log(`\nKeypair Array (JSON - for programmatic use):`);
        console.log(JSON.stringify(keypairData));
        console.log('='.repeat(60));
        console.log('\n⚠️  SECURITY WARNING:');
        console.log('Keep your private keys secure! Never share them or commit them to git.');
        console.log('='.repeat(60) + '\n');

        return {
            walletName,
            publicKey,
            privateKeyBase58,
            privateKeyHex: `0x${privateKeyHex}`,
            secretKey: Array.from(secretKey) // For saving if needed
        };

    } catch (error) {
        console.error('Error extracting private key:', error.message);
        process.exit(1);
    }
}

// CLI usage
if (require.main === module) {
    const args = process.argv.slice(2);

    if (args.length < 1) {
        console.error('Usage: node extract-solana-private-key.js <keypair-file.json> [wallet-name]');
        console.error('\nExample:');
        console.error('  node extract-solana-private-key.js ../wallets/fathm-keypair.json FATHM');
        process.exit(1);
    }

    const keypairPath = path.resolve(args[0]);
    const walletName = args[1] || path.basename(keypairPath, '.json');

    if (!fs.existsSync(keypairPath)) {
        console.error(`Error: Keypair file not found: ${keypairPath}`);
        process.exit(1);
    }

    extractPrivateKey(keypairPath, walletName);
}

module.exports = { extractPrivateKey };

