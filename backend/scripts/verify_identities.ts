
import dotenv from 'dotenv';
import path from 'path';
import { Wallet } from 'ethers';
import { Keypair } from '@solana/web3.js';
import bs58 from 'bs58';

// Load .env from backend root
dotenv.config({ path: path.join(__dirname, '../.env') });

console.log("\n🧪 VERIFYING AGENT IDENTITIES (STRICT 4-KEY MODE)\n");

const EXPECTED = {
    FATHOM_SOL: "FATHMB8rWBekztsZgbuM1M6c4Qv58K7VERgu2RRJCprA",
    ABYSS_SOL: "ABYSSscGfHW9HKKRMBqnWum9TzAoG3z7CXoNAS7Mu2r2",
    FATHOM_EVM: "0x186b281F53e90aFfe82Eb96EC3eFA2F09Df3C5F8",
    ABYSS_EVM: "0x80eCc0586C0c7F1BC342628d96350Dc0e3994821"
};

function verifyEVM(name: string, keyVar: string, expected: string) {
    const pk = process.env[keyVar];
    if (!pk) {
        console.log(`❌ [${name}] Missing env var: ${keyVar}`);
        return;
    }
    try {
        const w = new Wallet(pk);
        const match = w.address === expected;
        console.log(`${match ? '✅' : '❌'} [${name}] ${w.address} ${match ? '(MATCH)' : `(FAIL - Expected ${expected})`}`);
    } catch (e: any) {
        console.log(`❌ [${name}] Invalid Key: ${e.message}`);
    }
}

function verifySolana(name: string, keyVar: string, expected: string) {
    const pk = process.env[keyVar];
    if (!pk) {
        console.log(`❌ [${name}] Missing env var: ${keyVar}`);
        return;
    }
    try {
        const secret = bs58.decode(pk);
        let kp;
        if (secret.length === 32) {
            kp = Keypair.fromSeed(secret);
        } else {
            kp = Keypair.fromSecretKey(secret);
        }
        const addr = kp.publicKey.toString();
        const match = addr === expected;
        console.log(`${match ? '✅' : '❌'} [${name}] ${addr} ${match ? '(MATCH)' : `(FAIL - Expected ${expected})`}`);
    } catch (e: any) {
        console.log(`❌ [${name}] Invalid Key: ${e.message}`);
    }
}

// 1. SOLANA
verifySolana("FATHOM (SOL)", "FATHOM_SOLANA_PRIVATE_KEY", EXPECTED.FATHOM_SOL);
verifySolana("ABYSS (SOL)", "ABYSS_SOLANA_PRIVATE_KEY", EXPECTED.ABYSS_SOL);

// 2. EVM
verifyEVM("FATHOM (EVM)", "FATHOM_EVM_PRIVATE_KEY", EXPECTED.FATHOM_EVM);
verifyEVM("ABYSS (EVM)", "ABYSS_EVM_PRIVATE_KEY", EXPECTED.ABYSS_EVM);

console.log("\nDone.");
