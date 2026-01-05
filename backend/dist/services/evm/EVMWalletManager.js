"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EVMWalletManager = void 0;
const viem_1 = require("viem");
const accounts_1 = require("viem/accounts");
const chains_1 = require("viem/chains");
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
// Load .env
dotenv_1.default.config({ path: path_1.default.join(__dirname, '../../../.env') });
class EVMWalletManager {
    static instance;
    publicClient;
    walletClient;
    account = null;
    constructor() {
        // Initialize Clients
        const rpcUrl = process.env.BASE_RPC_URL || 'https://mainnet.base.org';
        this.publicClient = (0, viem_1.createPublicClient)({
            chain: chains_1.base,
            transport: (0, viem_1.http)(rpcUrl)
        });
        // Initialize Wallet if PK exists (Prioritize ABYSS/Hunter for Execution)
        const pk = process.env.ABYSS_EVM_PRIVATE_KEY;
        if (pk) {
            // Ensure 0x prefix
            const formattedPk = pk.startsWith('0x') ? pk : `0x${pk}`;
            this.account = (0, accounts_1.privateKeyToAccount)(formattedPk);
            this.walletClient = (0, viem_1.createWalletClient)({
                account: this.account,
                chain: chains_1.base,
                transport: (0, viem_1.http)(rpcUrl)
            });
            console.log(`[EVM] Wallet Initialized: ${this.account.address}`);
        }
        else {
            console.warn("[EVM] No EVM_PRIVATE_KEY found. Read-only mode.");
        }
    }
    static getInstance() {
        if (!EVMWalletManager.instance) {
            EVMWalletManager.instance = new EVMWalletManager();
        }
        return EVMWalletManager.instance;
    }
    getAddress() {
        return this.account?.address || null;
    }
}
exports.EVMWalletManager = EVMWalletManager;
