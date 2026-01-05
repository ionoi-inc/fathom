"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AGENT_CONFIG = exports.AbyssWallet = exports.FathomWallet = void 0;
const ethers_1 = require("ethers");
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
dotenv_1.default.config({ path: path_1.default.join(__dirname, '../../../.env') });
const RPC_URL = process.env.BASE_RPC_URL || process.env.RPC_URL || 'https://mainnet.base.org';
const provider = new ethers_1.JsonRpcProvider(RPC_URL);
// FATHOM (Architect) - Protocol Management
const FATHOM_PK = process.env.FATHOM_EVM_PRIVATE_KEY;
exports.FathomWallet = FATHOM_PK ? new ethers_1.Wallet(FATHOM_PK, provider) : null;
// ABYSS (Hunter) - Trade Execution
const ABYSS_PK = process.env.ABYSS_EVM_PRIVATE_KEY;
exports.AbyssWallet = ABYSS_PK ? new ethers_1.Wallet(ABYSS_PK, provider) : null;
exports.AGENT_CONFIG = {
    rpc: RPC_URL,
    fathomAddress: exports.FathomWallet ? exports.FathomWallet.address : '0x0000000000000000000000000000000000000000',
    abyssAddress: exports.AbyssWallet ? exports.AbyssWallet.address : '0x0000000000000000000000000000000000000000'
};
