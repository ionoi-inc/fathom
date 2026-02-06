const crypto = require('crypto');
const { createHash } = crypto;

const privateKeyHex = '0xaeb66309a6f331551af9adce2ddc77bdbc6875c05998162e63b5929f8f537660';
// Convert hex string to buffer (remove 0x prefix)
const privateKey = Buffer.from(privateKeyHex.slice(2), 'hex');

// Replicate the broken logic
const publicKey = createHash('sha256').update(privateKey).digest();
const address = '0x' + createHash('sha256').update(publicKey).digest('hex').slice(-40);

console.log('Private Key:', privateKeyHex);
console.log('Derived Address (Broken/SHA256):', address);
console.log('Target Address:', '0x9a5a6185b742cd3c7c07899edb45d90ddd008aea');

if (address.toLowerCase() === '0x9a5a6185b742cd3c7c07899edb45d90ddd008aea'.toLowerCase()) {
    console.log('MATCH! Hypothesis confirmed: The agent used SHA256 instead of secp256k1.');
} else {
    console.log('MISMATCH! The broken logic does not explain this address.');
}
