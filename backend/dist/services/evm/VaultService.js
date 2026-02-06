"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.VaultService = void 0;
const viem_1 = require("viem");
const chains_1 = require("viem/chains");
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
dotenv_1.default.config({ path: path_1.default.join(__dirname, '../../../.env') });
const VAULT_ABI = [
    {
        name: 'totalAssets',
        type: 'function',
        stateMutability: 'view',
        inputs: [],
        outputs: [
            { name: 'ethBalance', type: 'uint256' },
            { name: 'tokens', type: 'address[]' },
            { name: 'tokenBalances', type: 'uint256[]' }
        ]
    },
    {
        name: 'getSharePrice',
        type: 'function',
        stateMutability: 'view',
        inputs: [],
        outputs: [{ name: 'price', type: 'uint256' }]
    },
    {
        name: 'totalShares',
        type: 'function',
        stateMutability: 'view',
        inputs: [],
        outputs: [{ name: '', type: 'uint256' }]
    },
    {
        name: 'balanceOf',
        type: 'function',
        stateMutability: 'view',
        inputs: [{ name: '', type: 'address' }],
        outputs: [{ name: '', type: 'uint256' }]
    }
];
class VaultService {
    client;
    vaultAddress;
    constructor() {
        this.client = (0, viem_1.createPublicClient)({
            chain: chains_1.base,
            transport: (0, viem_1.http)(process.env.BASE_RPC_URL)
        });
        const addr = process.env.VAULT_ADDRESS;
        if (!addr)
            console.log("[VaultService] VAULT_ADDRESS missing (vault features disabled)");
        this.vaultAddress = addr || '0x0000000000000000000000000000000000000000';
    }
    async getVaultStats() {
        if (this.vaultAddress === '0x0000000000000000000000000000000000000000') {
            return { error: 'Vault Not Configured' };
        }
        try {
            const contract = (0, viem_1.getContract)({
                address: this.vaultAddress,
                abi: VAULT_ABI,
                client: this.client
            });
            const [assets, sharePrice, totalShares] = await Promise.all([
                contract.read.totalAssets(),
                contract.read.getSharePrice(),
                contract.read.totalShares()
            ]);
            return {
                ethBalance: (0, viem_1.formatEther)(assets[0]),
                activeTokens: assets[1],
                tokenBalances: assets[2].map(b => b.toString()),
                sharePrice: (0, viem_1.formatEther)(sharePrice),
                totalShares: (0, viem_1.formatEther)(totalShares)
            };
        }
        catch (e) {
            console.error("[VaultService] Read Failed", e);
            return { error: 'Failed to read vault' };
        }
    }
    async getUserBalance(userAddress) {
        if (this.vaultAddress === '0x0000000000000000000000000000000000000000')
            return "0";
        try {
            const contract = (0, viem_1.getContract)({
                address: this.vaultAddress,
                abi: VAULT_ABI,
                client: this.client
            });
            const bal = await contract.read.balanceOf([userAddress]);
            return (0, viem_1.formatEther)(bal);
        }
        catch (e) {
            return "0";
        }
    }
}
exports.VaultService = VaultService;
