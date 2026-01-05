"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Gatekeeper = void 0;
const ethers_1 = require("ethers");
class Gatekeeper {
    provider;
    rules;
    constructor(rpcUrl) {
        this.provider = new ethers_1.ethers.JsonRpcProvider(rpcUrl);
        this.rules = new Map();
    }
    addRule(rule) {
        this.rules.set(rule.featureId, rule);
    }
    async checkAccess(walletAddress, featureId) {
        const rule = this.rules.get(featureId);
        if (!rule)
            return true; // Open access if no rule
        try {
            // ERC20 BalanceOf ABI
            const abi = ["function balanceOf(address owner) view returns (uint256)"];
            const contract = new ethers_1.ethers.Contract(rule.requiredTokenAddress, abi, this.provider);
            // Get balance (assuming 18 decimals for most EVM tokens, but we should handle decimals ideally)
            // For MVP, we'll assume standard 18 decimals or raw amount if specified
            const balance = await contract.balanceOf(walletAddress);
            // Convert to number for comparison (assuming rule.requiredAmount is in human readable units)
            // Warning: huge numbers might lose precision, but for gating it's usually fine
            const formattedBalance = Number(ethers_1.ethers.formatUnits(balance, 18));
            return formattedBalance >= rule.requiredAmount;
        }
        catch (error) {
            console.error(`[Gatekeeper] Check failed for ${featureId}:`, error);
            return false; // Fail safe -> Deny
        }
    }
}
exports.Gatekeeper = Gatekeeper;
