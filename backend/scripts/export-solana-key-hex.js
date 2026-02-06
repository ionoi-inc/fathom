/**
 * Export Solana Private Key as 64-character Hex (for Phantom import)
 *
 * Usage: node export-solana-key-hex.js [FATHOM|ABYSS]
 *
 * This script reads FATHOM_SOLANA_PRIVATE_KEY or ABYSS_SOLANA_PRIVATE_KEY from .env
 * and outputs the 64-character hex format needed for Phantom wallet import.
 */

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const bs58 = require('bs58').default || require('bs58');
const { Keypair } = require('@solana/web3.js');

function exportKeyHex(agentName) {
    const envKey = agentName === 'FATHOM' ? 'FATHOM_SOLANA_PRIVATE_KEY' : 'ABYSS_SOLANA_PRIVATE_KEY';
    const privateKeyString = process.env[envKey];

    if (!privateKeyString) {
        console.error(`Error: ${envKey} not found in environment variables.`);
        console.error('Make sure .env file exists and contains the key.');
        process.exit(1);
    }

    try {
        let secretKey;

        // Parse the private key from various formats
        if (privateKeyString.includes('[')) {
            // Array format [123, 45, ...]
            const keypairArray = JSON.parse(privateKeyString);
            if (keypairArray.length === 64) {
                // Full keypair - take first 32 bytes (secret key)
                secretKey = Uint8Array.from(keypairArray.slice(0, 32));
            } else if (keypairArray.length === 32) {
                // Secret key only
                secretKey = Uint8Array.from(keypairArray);
            } else {
                throw new Error(`Invalid array length: ${keypairArray.length} (expected 32 or 64)`);
            }
        } else if (privateKeyString.startsWith('0x')) {
            // Hex format (0x...)
            const hex = privateKeyString.slice(2);
            if (hex.length !== 64) {
                throw new Error(`Invalid hex length: ${hex.length} (expected 64 characters)`);
            }
            secretKey = Uint8Array.from(Buffer.from(hex, 'hex'));
        } else {
            // Base58 format - decode to get secret key
            try {
                const decoded = bs58.decode(privateKeyString);

                // Debug: log decoded length
                console.log(`[DEBUG] Base58 decoded length: ${decoded.length} bytes`);

                if (decoded.length === 64) {
                    // Full keypair - take first 32 bytes (secret key)
                    secretKey = decoded.slice(0, 32);
                } else if (decoded.length === 32) {
                    // Secret key only
                    secretKey = decoded;
                } else {
                    // Try to handle other formats - maybe it's already a hex string without 0x
                    if (/^[0-9a-fA-F]{64}$/.test(privateKeyString)) {
                        // It's a 64-character hex string without 0x prefix
                        secretKey = Uint8Array.from(Buffer.from(privateKeyString, 'hex'));
                    } else if (/^[0-9a-fA-F]{128}$/.test(privateKeyString)) {
                        // It's a 128-character hex string (full keypair) - take first 64 chars (32 bytes)
                        secretKey = Uint8Array.from(Buffer.from(privateKeyString.slice(0, 64), 'hex'));
                    } else {
                        throw new Error(`Invalid base58 decoded length: ${decoded.length} bytes (expected 32 or 64). Key format may be unsupported.`);
                    }
                }
            } catch (bs58Error) {
                // If base58 decode fails, try other formats
                console.log(`[DEBUG] Base58 decode failed, trying other formats...`);

                // Maybe it's a hex string without 0x
                if (/^[0-9a-fA-F]{64}$/.test(privateKeyString)) {
                    secretKey = Uint8Array.from(Buffer.from(privateKeyString, 'hex'));
                } else if (/^[0-9a-fA-F]{128}$/.test(privateKeyString)) {
                    secretKey = Uint8Array.from(Buffer.from(privateKeyString.slice(0, 64), 'hex'));
                } else {
                    throw new Error(`Unable to parse private key. Format not recognized. Error: ${bs58Error.message}`);
                }
            }
        }

        // Verify it's 32 bytes
        if (secretKey.length !== 32) {
            console.error(`[DEBUG] Secret key length: ${secretKey.length} bytes`);
            throw new Error(`Invalid secret key length: ${secretKey.length} bytes (expected 32). Key format may be incorrect.`);
        }

        // Try to create keypair from secret key (32 bytes)
        // If that fails, try fromSeed
        let keypair;
        try {
            keypair = Keypair.fromSecretKey(secretKey);
        } catch (fromSecretKeyError) {
            console.log(`[DEBUG] fromSecretKey failed, trying fromSeed...`);
            try {
                keypair = Keypair.fromSeed(secretKey);
            } catch (fromSeedError) {
                throw new Error(`Failed to create keypair from secret key. fromSecretKey error: ${fromSecretKeyError.message}, fromSeed error: ${fromSeedError.message}`);
            }
        }
        const publicKey = keypair.publicKey.toBase58();

        // Get the full keypair secret key (64 bytes)
        const fullKeypairSecretKey = keypair.secretKey; // This is the 64-byte array [secret(32) + public(32)]

        // Convert to hex formats
        const hexKey32 = Buffer.from(secretKey).toString('hex'); // 64-character hex (32-byte secret)
        const hexKey64 = Buffer.from(fullKeypairSecretKey).toString('hex'); // 128-character hex (64-byte full keypair)

        // Output - Try both formats
        console.log('\n' + '='.repeat(70));
        console.log(`${agentName} Solana Private Key`);
        console.log('='.repeat(70));
        console.log(`\nPublic Key (Address):`);
        console.log(publicKey);
        console.log(`\nPRIVATE KEY FORMAT 1 (64-character hex - 32-byte secret):`);
        console.log(hexKey32);
        console.log(`\nPRIVATE KEY FORMAT 2 (128-character hex - 64-byte full keypair):`);
        console.log(hexKey64);
        console.log('\n' + '='.repeat(70));
        console.log('⚠️  SECURITY WARNING:');
        console.log('This is your private key. Keep it secure!');
        console.log('Never share it or commit it to git.');
        console.log('='.repeat(70) + '\n');

        return {
            agentName,
            publicKey,
            privateKeyHex32: hexKey32,
            privateKeyHex64: hexKey64
        };

    } catch (error) {
        console.error(`Error exporting ${agentName} private key:`, error.message);
        process.exit(1);
    }
}

// CLI usage
if (require.main === module) {
    const args = process.argv.slice(2);
    const agentName = (args[0] || 'FATHOM').toUpperCase();

    if (agentName !== 'FATHOM' && agentName !== 'ABYSS') {
        console.error('Error: Agent name must be FATHOM or ABYSS');
        console.error('Usage: node export-solana-key-hex.js [FATHOM|ABYSS]');
        process.exit(1);
    }

    exportKeyHex(agentName);
}

module.exports = { exportKeyHex };
