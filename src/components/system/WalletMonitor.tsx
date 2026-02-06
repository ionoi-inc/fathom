"use client";

import { useEffect, useState } from "react";
import { formatEther } from "viem";

interface WalletData {
    address?: string; // EVM
    publicKey?: string; // Solana
    purpose: string;
    balance: number;
    ethBalance?: number;
    fthmBalance?: number;
}

interface AgentWallets {
    name: string;
    solana?: WalletData;
    evm?: WalletData;
    totalValueSol: number;
    totalValueEth: number;
}

interface WalletResponse {
    agents: AgentWallets[];
    totals: {
        sol: number;
        eth: number;
    };
}

export default function WalletMonitor() {
    const [data, setData] = useState<WalletResponse | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchWallets = async () => {
            try {
                // Use the combined endpoint
                const response = await fetch('/api/wallets/all');
                if (response.ok) {
                    const result = await response.json();
                    setData(result);
                } else {
                    console.error("Failed to fetch wallets:", response.status);
                }
            } catch (error) {
                console.error("Failed to fetch wallets:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchWallets();
        // Poll every 5 minutes - wallet balances don't change that often
        const interval = setInterval(fetchWallets, 300000); // 5 minutes

        return () => clearInterval(interval);
    }, []);

    const getPurposeLabel = (purpose: string) => {
        switch (purpose) {
            case 'token_deployment':
                return 'Token Deployment';
            case 'copy_trading':
                return 'Copy Trading';
            case 'agent_treasury':
                return 'Agent Treasury';
            default:
                return purpose;
        }
    };

    return (
        <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 border border-green-500/30 p-6 rounded-lg">
            <h2 className="text-2xl font-bold text-green-400 mb-6">WALLET MONITOR</h2>

            {loading ? (
                <div className="text-center py-8">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-green-400"></div>
                </div>
            ) : !data || data.agents.length === 0 ? (
                <p className="text-gray-400">No wallets configured</p>
            ) : (
                <div className="space-y-6">
                    {data.agents.map((agent) => (
                        <div key={agent.name} className="space-y-2">
                            <h3 className="text-sm font-bold text-green-400/80 uppercase tracking-widest border-b border-green-500/20 pb-1">
                                {agent.name}
                            </h3>

                            {/* Solana Wallet */}
                            {agent.solana && (
                                <div className="bg-black/40 border border-white/10 p-3 rounded hover:border-green-500/30 transition-colors">
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] bg-[#9945FF]/20 text-[#9945FF] px-1.5 py-0.5 rounded border border-[#9945FF]/30">SOL</span>
                                            <span className="text-xs text-gray-400 uppercase">{getPurposeLabel(agent.solana.purpose)}</span>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-bold text-white">{agent.solana.balance.toFixed(4)} SOL</p>
                                        </div>
                                    </div>
                                    <p className="text-xs text-gray-400 font-mono truncate">
                                        {agent.solana.publicKey}
                                    </p>
                                </div>
                            )}

                            {/* EVM Wallet */}
                            {agent.evm && (
                                <div className="bg-black/40 border border-white/10 p-3 rounded hover:border-blue-500/30 transition-colors">
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] bg-[#627EEA]/20 text-[#627EEA] px-1.5 py-0.5 rounded border border-[#627EEA]/30">EVM</span>
                                            <span className="text-xs text-gray-400 uppercase">{getPurposeLabel(agent.evm.purpose)}</span>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-bold text-white">{agent.evm.balance.toFixed(4)} ETH</p>
                                        </div>
                                    </div>
                                    {agent.evm.fthmBalance !== undefined && agent.evm.fthmBalance > 0 && (
                                        <div className="mt-2 pt-2 border-t border-white/5">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] text-gray-500 uppercase">FATHOM</span>
                                                <p className="text-xs font-bold text-electric-blue">
                                                    {agent.evm.fthmBalance.toLocaleString(undefined, { maximumFractionDigits: 2 })} FATHOM
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                    <p className="text-xs text-gray-400 font-mono truncate mt-2">
                                        {agent.evm.address}
                                    </p>
                                </div>
                            )}
                        </div>
                    ))}

                    {/* Total Summary */}
                    <div className="mt-4 pt-4 border-t border-white/10 grid grid-cols-2 gap-4">
                        <div className="text-center">
                            <p className="text-xs text-gray-500 uppercase">Total SOL</p>
                            <p className="text-lg font-bold text-[#9945FF]">{data.totals.sol.toFixed(4)}</p>
                        </div>
                        <div className="text-center">
                            <p className="text-xs text-gray-500 uppercase">Total ETH</p>
                            <p className="text-lg font-bold text-[#627EEA]">{data.totals.eth.toFixed(4)}</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

