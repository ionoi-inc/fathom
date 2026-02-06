"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
const ethers_1 = require("ethers");
const web3_js_1 = require("@solana/web3.js");
const bs58_1 = __importDefault(require("bs58"));
// Load .env from backend root
dotenv_1.default.config({ path: path_1.default.join(__dirname, '../.env') });
console.log("\n🧪 VERIFYING AGENT IDENTITIES (STRICT 4-KEY MODE)\n");
const EXPECTED = {
    FATHOM_SOL: "FATHMB8rWBekztsZgbuM1M6c4Qv58K7VERgu2RRJCprA",
    ABYSS_SOL: "ABYSSscGfHW9HKKRMBqnWum9TzAoG3z7CXoNAS7Mu2r2",
    FATHOM_EVM: "0x186b281F53e90aFfe82Eb96EC3eFA2F09Df3C5F8",
    ABYSS_EVM: "0x80eCc0586C0c7F1BC342628d96350Dc0e3994821"
};
function verifyEVM(name, keyVar, expected) {
    const pk = process.env[keyVar];
    if (!pk) {
        console.log(`❌ [${name}] Missing env var: ${keyVar}`);
        return;
    }
    try {
        const w = new ethers_1.Wallet(pk);
        const match = w.address === expected;
        console.log(`${match ? '✅' : '❌'} [${name}] ${w.address} ${match ? '(MATCH)' : `(FAIL - Expected ${expected})`}`);
    }
    catch (e) {
        console.log(`❌ [${name}] Invalid Key: ${e.message}`);
    }
}
function verifySolana(name, keyVar, expected) {
    const pk = process.env[keyVar];
    if (!pk) {
        console.log(`❌ [${name}] Missing env var: ${keyVar}`);
        return;
    }
    try {
        const secret = bs58_1.default.decode(pk);
        let kp;
        if (secret.length === 32) {
            kp = web3_js_1.Keypair.fromSeed(secret);
        }
        else {
            kp = web3_js_1.Keypair.fromSecretKey(secret);
        }
        const addr = kp.publicKey.toString();
        const match = addr === expected;
        console.log(`${match ? '✅' : '❌'} [${name}] ${addr} ${match ? '(MATCH)' : `(FAIL - Expected ${expected})`}`);
    }
    catch (e) {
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
