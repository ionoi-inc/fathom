"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const ethers_1 = require("ethers");
const fs = __importStar(require("fs"));
const FATHOM_PFK = "0xYOUR_PRIVATE_KEY_HERE";
const ABYSS_PFK = "0xYOUR_PRIVATE_KEY_HERE";
async function main() {
    console.log("---------------------------------------------------");
    console.log("   AGNET IDENTITY DERIVATION (EVM / BASE)          ");
    console.log("---------------------------------------------------");
    try {
        const fathomWallet = new ethers_1.Wallet(FATHOM_PFK);
        const abyssWallet = new ethers_1.Wallet(ABYSS_PFK);
        const output = `
[FATHOM - ARCHITECT]
Private Key (Hex): ${FATHOM_PFK}
EVM Address:       ${fathomWallet.address}

[ABYSS - HUNTER]
Private Key (Hex): ${ABYSS_PFK}
EVM Address:       ${abyssWallet.address}
`;
        console.log(output);
        fs.writeFileSync('derived_identities.txt', output);
        console.log("Written to derived_identities.txt");
    }
    catch (error) {
        console.error("Error deriving wallets:", error);
    }
}
main();
