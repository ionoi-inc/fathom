import { createPublicClient, http, getContract, formatEther } from 'viem';
import { base } from 'viem/chains';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../../.env') });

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
] as const;

export class VaultService {
    private client;
    private vaultAddress: `0x${string}`;

    constructor() {
        this.client = createPublicClient({
            chain: base,
            transport: http(process.env.BASE_RPC_URL)
        });

        const addr = process.env.VAULT_ADDRESS;
        if (!addr) console.log("[VaultService] VAULT_ADDRESS missing (vault features disabled)");
        this.vaultAddress = (addr as `0x${string}`) || '0x0000000000000000000000000000000000000000';
    }

    public async getVaultStats() {
        if (this.vaultAddress === '0x0000000000000000000000000000000000000000') {
            return { error: 'Vault Not Configured' };
        }

        try {
            const contract = getContract({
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
                ethBalance: formatEther(assets[0]),
                activeTokens: assets[1],
                tokenBalances: assets[2].map(b => b.toString()),
                sharePrice: formatEther(sharePrice),
                totalShares: formatEther(totalShares)
            };
        } catch (e) {
            console.error("[VaultService] Read Failed", e);
            return { error: 'Failed to read vault' };
        }
    }

    public async getUserBalance(userAddress: string) {
        if (this.vaultAddress === '0x0000000000000000000000000000000000000000') return "0";
        try {
            const contract = getContract({
                address: this.vaultAddress,
                abi: VAULT_ABI,
                client: this.client
            });
            const bal = await contract.read.balanceOf([userAddress as `0x${string}`]);
            return formatEther(bal);
        } catch (e) {
            return "0";
        }
    }
}
