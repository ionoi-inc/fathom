import { ethers } from 'ethers';

export interface GateRule {
    featureId: string;
    requiredTokenAddress: string;
    requiredAmount: number;
}

export class Gatekeeper {
    private provider: ethers.JsonRpcProvider;
    private rules: Map<string, GateRule>;

    constructor(rpcUrl: string) {
        this.provider = new ethers.JsonRpcProvider(rpcUrl);
        this.rules = new Map();
    }

    addRule(rule: GateRule) {
        this.rules.set(rule.featureId, rule);
    }

    async checkAccess(walletAddress: string, featureId: string): Promise<boolean> {
        const rule = this.rules.get(featureId);
        if (!rule) return true; // Open access if no rule

        try {
            // ERC20 BalanceOf ABI
            const abi = ["function balanceOf(address owner) view returns (uint256)"];
            const contract = new ethers.Contract(rule.requiredTokenAddress, abi, this.provider);

            // Get balance (assuming 18 decimals for most EVM tokens, but we should handle decimals ideally)
            // For MVP, we'll assume standard 18 decimals or raw amount if specified
            const balance: bigint = await contract.balanceOf(walletAddress);

            // Convert to number for comparison (assuming rule.requiredAmount is in human readable units)
            // Warning: huge numbers might lose precision, but for gating it's usually fine
            const formattedBalance = Number(ethers.formatUnits(balance, 18));

            return formattedBalance >= rule.requiredAmount;
        } catch (error) {
            console.error(`[Gatekeeper] Check failed for ${featureId}:`, error);
            return false; // Fail safe -> Deny
        }
    }
}
