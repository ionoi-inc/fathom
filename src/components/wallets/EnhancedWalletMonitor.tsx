"use client";

import { useEffect, useState } from "react";
import { formatEther } from "viem";
import { erc20Abi, formatUnits } from "viem";
import { useReadContract } from "wagmi";
import { base } from "wagmi/chains";
import { FATHOM_TOKEN_ADDRESS, RETAKE_WALLET_ADDRESS, FATHOM_EVM_ADDRESS, FATHOM_STAKING_ADDRESS, WETH_ADDRESS, BURN_ADDRESS } from "@/lib/constants";

interface WalletData {
    address?: string; // EVM
    publicKey?: string; // Solana
    purpose: string;
    balance: number;
    ethBalance?: number;
    fthmBalance?: number;
    wethBalance?: number;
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

interface RetakeWalletData {
    address: string;
    ethBalance: number;
    wethBalance: number;
    fthmBalance: number;
}

interface TreasurySummary {
    totalSOL: number;
    totalETH: number;
    totalWETH: number;
    totalFATHOM: number;
    retakeWETH: number;
    stakingWETH: number;
    burnWETH: number;
}

export default function EnhancedWalletMonitor() {
    const [agentWallets, setAgentWallets] = useState<WalletResponse | null>(null);
    const [retakeWallet, setRetakeWallet] = useState<RetakeWalletData | null>(null);
    const [treasurySummary, setTreasurySummary] = useState<TreasurySummary | null>(null);
    const [loading, setLoading] = useState(true);

    // Read Retake wallet balances
    const { data: retakeETH } = useReadContract({
        address: WETH_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [RETAKE_WALLET_ADDRESS as `0x${string}`],
        chainId: base.id,
    });

    const { data: retakeFATHOM } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [RETAKE_WALLET_ADDRESS as `0x${string}`],
        chainId: base.id,
    });

    // Read Staking contract WETH
    const { data: stakingWETH } = useReadContract({
        address: WETH_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [FATHOM_STAKING_ADDRESS as `0x${string}`],
        chainId: base.id,
    });

    // Read Burn address WETH
    const { data: burnWETH } = useReadContract({
        address: WETH_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [BURN_ADDRESS as `0x${string}`],
        chainId: base.id,
    });

    // Read Fathom EVM wallet balances
    const { data: fathomETH } = useReadContract({
        address: WETH_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [FATHOM_EVM_ADDRESS as `0x${string}`],
        chainId: base.id,
    });

    const { data: fathomFATHOM } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: [FATHOM_EVM_ADDRESS as `0x${string}`],
        chainId: base.id,
    });

    useEffect(() => {
        const fetchWallets = async () => {
            try {
                // Fetch agent wallets (Solana + EVM)
                const response = await fetch('/api/wallets/all');
                let walletData: WalletResponse | null = null;
                if (response.ok) {
                    walletData = await response.json();
                    setAgentWallets(walletData);
                }

                // Calculate Retake wallet data
                const retakeWETHBalance = retakeETH ? Number(formatUnits(retakeETH as bigint, 18)) : 0;
                const retakeFATHOMBalance = retakeFATHOM ? Number(formatUnits(retakeFATHOM as bigint, 18)) : 0;

                setRetakeWallet({
                    address: RETAKE_WALLET_ADDRESS,
                    ethBalance: 0, // Would need provider.getBalance
                    wethBalance: retakeWETHBalance,
                    fthmBalance: retakeFATHOMBalance,
                });

                // Calculate treasury summary
                const stakingWETHBalance = stakingWETH ? Number(formatUnits(stakingWETH as bigint, 18)) : 0;
                const burnWETHBalance = burnWETH ? Number(formatUnits(burnWETH as bigint, 18)) : 0;
                const fathomWETHBalance = fathomETH ? Number(formatUnits(fathomETH as bigint, 18)) : 0;
                const fathomFATHOMBalance = fathomFATHOM ? Number(formatUnits(fathomFATHOM as bigint, 18)) : 0;

                if (walletData) {
                    setTreasurySummary({
                        totalSOL: walletData.totals?.sol || 0,
                        totalETH: walletData.totals?.eth || 0,
                        totalWETH: retakeWETHBalance + stakingWETHBalance + burnWETHBalance + fathomWETHBalance,
                        totalFATHOM: fathomFATHOMBalance + retakeFATHOMBalance,
                        retakeWETH: retakeWETHBalance,
                        stakingWETH: stakingWETHBalance,
                        burnWETH: burnWETHBalance,
                    });
                }
            } catch (error) {
                console.error("Failed to fetch wallets:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchWallets();
        const interval = setInterval(fetchWallets, 300000); // Poll every 5 minutes
        return () => clearInterval(interval);
    }, [retakeETH, retakeFATHOM, stakingWETH, burnWETH, fathomETH, fathomFATHOM]);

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

    if (loading) {
        return (
            <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 border border-green-500/30 p-6 rounded-lg">
                <div className="text-center py-8">
                    <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-green-400"></div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Treasury Summary */}
            {treasurySummary && (
                <div className="bg-gradient-to-br from-purple-500/10 to-blue-500/10 border border-purple-500/30 p-6 rounded-lg">
                    <h2 className="text-2xl font-bold text-purple-400 mb-6">TREASURY SUMMARY</h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="bg-black/40 border border-white/10 p-4 rounded">
                            <p className="text-xs text-gray-400 uppercase mb-2">Total SOL</p>
                            <p className="text-2xl font-bold text-[#9945FF]">{treasurySummary.totalSOL.toFixed(4)}</p>
                        </div>
                        <div className="bg-black/40 border border-white/10 p-4 rounded">
                            <p className="text-xs text-gray-400 uppercase mb-2">Total ETH</p>
                            <p className="text-2xl font-bold text-[#627EEA]">{treasurySummary.totalETH.toFixed(4)}</p>
                        </div>
                        <div className="bg-black/40 border border-white/10 p-4 rounded">
                            <p className="text-xs text-gray-400 uppercase mb-2">Total WETH</p>
                            <p className="text-2xl font-bold text-yellow-400">{treasurySummary.totalWETH.toFixed(6)}</p>
                        </div>
                        <div className="bg-black/40 border border-white/10 p-4 rounded">
                            <p className="text-xs text-gray-400 uppercase mb-2">Total FATHOM</p>
                            <p className="text-2xl font-bold text-electric-blue">
                                {(treasurySummary.totalFATHOM / 1_000_000).toFixed(2)}M
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {/* Agent Wallets */}
            <div className="bg-gradient-to-br from-green-500/10 to-emerald-500/10 border border-green-500/30 p-6 rounded-lg">
                <h2 className="text-2xl font-bold text-green-400 mb-6">AGENT WALLETS</h2>
                {!agentWallets || agentWallets.agents.length === 0 ? (
                    <p className="text-gray-400">No wallets configured</p>
                ) : (
                    <div className="space-y-6">
                        {agentWallets.agents.map((agent) => (
                            <div key={agent.name} className="space-y-2">
                                <h3 className="text-sm font-bold text-green-400/80 uppercase tracking-widest border-b border-green-500/20 pb-1">
                                    {agent.name}
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                                                            {(agent.evm.fthmBalance / 1_000_000).toFixed(2)}M FATHOM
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
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Retake Wallet */}
            {retakeWallet && (
                <div className="bg-gradient-to-br from-orange-500/10 to-red-500/10 border border-orange-500/30 p-6 rounded-lg">
                    <h2 className="text-2xl font-bold text-orange-400 mb-6">RETAKE WALLET</h2>
                    <div className="bg-black/40 border border-white/10 p-4 rounded">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <p className="text-xs text-gray-400 uppercase mb-1">Treasury / Fee Wallet</p>
                                <p className="text-xs font-mono text-gray-500 truncate">{retakeWallet.address}</p>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <p className="text-xs text-gray-400 uppercase mb-1">WETH</p>
                                <p className="text-xl font-bold text-yellow-400">{retakeWallet.wethBalance.toFixed(6)}</p>
                            </div>
                            <div>
                                <p className="text-xs text-gray-400 uppercase mb-1">FATHOM</p>
                                <p className="text-xl font-bold text-electric-blue">
                                    {(retakeWallet.fthmBalance / 1_000_000).toFixed(2)}M
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* System Wallets */}
            <div className="bg-gradient-to-br from-gray-500/10 to-slate-500/10 border border-gray-500/30 p-6 rounded-lg">
                <h2 className="text-2xl font-bold text-gray-400 mb-6">SYSTEM WALLETS</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-black/40 border border-white/10 p-4 rounded">
                        <p className="text-xs text-gray-400 uppercase mb-2">Staking Contract</p>
                        <p className="text-sm font-bold text-purple-400">
                            {stakingWETH ? Number(formatUnits(stakingWETH as bigint, 18)).toFixed(6) : '0.000000'} WETH
                        </p>
                        <p className="text-xs font-mono text-gray-500 mt-1 truncate">{FATHOM_STAKING_ADDRESS}</p>
                    </div>
                    <div className="bg-black/40 border border-white/10 p-4 rounded">
                        <p className="text-xs text-gray-400 uppercase mb-2">Burn Address</p>
                        <p className="text-sm font-bold text-red-400">
                            {burnWETH ? Number(formatUnits(burnWETH as bigint, 18)).toFixed(6) : '0.000000'} WETH
                        </p>
                        <p className="text-xs font-mono text-gray-500 mt-1 truncate">{BURN_ADDRESS}</p>
                    </div>
                    <div className="bg-black/40 border border-white/10 p-4 rounded">
                        <p className="text-xs text-gray-400 uppercase mb-2">Fathom EVM</p>
                        <p className="text-sm font-bold text-blue-400">
                            {fathomETH ? Number(formatUnits(fathomETH as bigint, 18)).toFixed(6) : '0.000000'} WETH
                        </p>
                        {fathomFATHOM && (
                            <p className="text-xs text-electric-blue mt-1">
                                {(Number(formatUnits(fathomFATHOM as bigint, 18)) / 1_000_000).toFixed(2)}M FATHOM
                            </p>
                        )}
                        <p className="text-xs font-mono text-gray-500 mt-1 truncate">{FATHOM_EVM_ADDRESS}</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
