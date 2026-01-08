"use client";

import { useState, useEffect } from 'react';
import CopyButton from '@/components/ui/CopyButton';
import { BASE_EXPLORER_URL } from '@/lib/constants';
import { SOLANA_EXPLORER_URL } from '@/lib/constants';

interface SolanaWallet {
    publicKey: string;
    purpose: string;
    balance: number;
}

interface EvmWallet {
    address: string;
    purpose: string;
    balance: number;
    ethBalance?: number;
    fthmBalance?: number;
}

interface AgentWalletData {
    name: string;
    solana?: SolanaWallet;
    evm?: EvmWallet;
    totalValueSol: number;
    totalValueEth: number;
}

interface WalletsData {
    agents: AgentWalletData[];
    totals: {
        sol: number;
        eth: number;
    };
}

interface PriceData {
    sol: number;
    eth: number;
}

export default function AgentWallets() {
    const [walletsData, setWalletsData] = useState<WalletsData | null>(null);
    const [loading, setLoading] = useState(true);
    const [prices, setPrices] = useState<PriceData>({ sol: 0, eth: 0 });
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchWallets();
        fetchPrices();
        // Refresh every 5 minutes - wallet balances don't need constant updates
        const interval = setInterval(() => {
            fetchWallets();
            fetchPrices();
        }, 300000); // 5 minutes
        return () => clearInterval(interval);
    }, []);

    const fetchWallets = async () => {
        try {
            const response = await fetch('/api/wallets/all');
            if (response.ok) {
                const data = await response.json();
                setWalletsData(data);
                setError(null);
            } else {
                setError('Failed to fetch wallets');
            }
        } catch (error) {
            console.error('[AgentWallets] Failed to fetch wallets:', error);
            setError('Failed to connect to backend');
        } finally {
            setLoading(false);
        }
    };

    const fetchPrices = async () => {
        try {
            // Simple price fetching - in production would use a proper price API
            // For now, use CoinGecko API (free tier)
            const response = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=solana,ethereum&vs_currencies=usd', {
                cache: 'no-store',
            });
            if (response.ok) {
                const data = await response.json();
                setPrices({
                    sol: data.solana?.usd || 0,
                    eth: data.ethereum?.usd || 0,
                });
            }
        } catch (error) {
            // Silently fail - prices are optional
            console.warn('[AgentWallets] Failed to fetch prices:', error);
        }
    };

    const getPurposeLabel = (purpose: string) => {
        switch (purpose) {
            case 'token_deployment': return 'Token Deployment';
            case 'copy_trading': return 'Copy Trading';
            case 'agent_treasury': return 'Agent Treasury';
            default: return purpose;
        }
    };

    const formatAddress = (address: string) => {
        return `${address.slice(0, 6)}...${address.slice(-4)}`;
    };

    const calculateTotalUsd = () => {
        if (!walletsData || !prices.sol || !prices.eth) return 0;
        return (walletsData.totals.sol * prices.sol) + (walletsData.totals.eth * prices.eth);
    };

    if (loading) {
        return (
            <div className="bg-void-black border border-white/10 rounded-lg p-6">
                <div className="flex items-center gap-3">
                    <div className="w-4 h-4 border-2 border-electric-blue border-t-transparent rounded-full animate-spin"></div>
                    <div className="text-gray-400 font-mono text-sm">Loading agent wallets...</div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-void-black border border-red-500/20 rounded-lg p-6">
                <div className="text-red-400 font-mono text-sm mb-2">⚠️ {error}</div>
                <button
                    onClick={fetchWallets}
                    className="text-xs font-mono text-electric-blue hover:text-electric-blue/80 transition-colors"
                >
                    Retry
                </button>
            </div>
        );
    }

    if (!walletsData || walletsData.agents.length === 0) {
        return (
            <div className="bg-void-black border border-white/10 rounded-lg p-6">
                <div className="text-gray-400 font-mono text-sm">No wallets configured</div>
            </div>
        );
    }

    const totalUsd = calculateTotalUsd();

    return (
        <div className="bg-void-black border border-white/10 rounded-lg p-6 space-y-6">
            {/* Header with Totals */}
            <div className="flex items-center justify-between flex-wrap gap-4">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                    <span className="text-electric-blue">AGENT WALLETS</span>
                </h3>
                {walletsData.totals && (
                    <div className="flex items-center gap-4 text-xs font-mono">
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                            <span className="text-purple-400">
                                {walletsData.totals.sol.toFixed(4)} SOL
                            </span>
                            {prices.sol > 0 && (
                                <span className="text-gray-500">
                                    (${(walletsData.totals.sol * prices.sol).toFixed(2)})
                                </span>
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                            <span className="text-blue-400">
                                {walletsData.totals.eth.toFixed(4)} ETH
                            </span>
                            {prices.eth > 0 && (
                                <span className="text-gray-500">
                                    (${(walletsData.totals.eth * prices.eth).toFixed(2)})
                                </span>
                            )}
                        </div>
                        {totalUsd > 0 && (
                            <div className="pl-4 border-l border-white/10">
                                <span className="text-white font-bold">
                                    ${totalUsd.toFixed(2)} USD
                                </span>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Agent Wallets Grid */}
            <div className="grid grid-cols-1 gap-4">
                {walletsData.agents.map((agent) => {
                    const agentUsd = (agent.totalValueSol * (prices.sol || 0)) + (agent.totalValueEth * (prices.eth || 0));
                    return (
                        <div
                            key={agent.name}
                            className="bg-black/40 border border-white/5 rounded-lg p-4 hover:border-electric-blue/30 transition-colors"
                        >
                            {/* Agent Header */}
                            <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
                                <div className="font-bold text-electric-blue font-mono text-lg">
                                    {agent.name}
                                </div>
                                <div className="flex items-center gap-3 text-xs font-mono">
                                    {agent.totalValueSol > 0 && (
                                        <div className="flex items-center gap-1">
                                            <div className="w-1.5 h-1.5 rounded-full bg-purple-500"></div>
                                            <span className="text-purple-400">
                                                {agent.totalValueSol.toFixed(4)} SOL
                                            </span>
                                        </div>
                                    )}
                                    {agent.totalValueEth > 0 && (
                                        <div className="flex items-center gap-1">
                                            <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
                                            <span className="text-blue-400">
                                                {agent.totalValueEth.toFixed(4)} ETH
                                            </span>
                                        </div>
                                    )}
                                    {agentUsd > 0 && (
                                        <span className="text-gray-400 pl-2 border-l border-white/10">
                                            ${agentUsd.toFixed(2)}
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Wallets Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {/* Solana Wallet */}
                                {agent.solana && (
                                    <div className="bg-white/5 border border-purple-500/20 rounded p-3">
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                                                <span className="text-xs font-bold text-purple-400 uppercase tracking-wider">Solana</span>
                                            </div>
                                            <span className="text-[10px] text-gray-500 px-1.5 py-0.5 bg-white/5 rounded">
                                                {getPurposeLabel(agent.solana.purpose)}
                                            </span>
                                        </div>
                                        <div className="space-y-2">
                                            <div>
                                                <div className="text-[10px] text-gray-500 mb-1">Address</div>
                                                <div className="flex items-center gap-2">
                                                    <CopyButton
                                                        text={agent.solana.publicKey}
                                                        address={agent.solana.publicKey}
                                                        className="px-2 py-1 text-xs"
                                                    />
                                                    <a
                                                        href={`${SOLANA_EXPLORER_URL}/account/${agent.solana?.publicKey || ''}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-gray-500 hover:text-purple-400 transition-colors"
                                                        title="View on Solscan"
                                                    >
                                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                                        </svg>
                                                    </a>
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-[10px] text-gray-500 mb-1">Balance</div>
                                                <div className="flex items-baseline gap-2">
                                                    <div className="font-mono text-sm text-white font-bold">
                                                        {agent.solana.balance.toFixed(4)} SOL
                                                    </div>
                                                    {prices.sol > 0 && (
                                                        <div className="font-mono text-xs text-gray-400">
                                                            ${(agent.solana.balance * prices.sol).toFixed(2)}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* EVM Wallet */}
                                {agent.evm && (
                                    <div className="bg-white/5 border border-blue-500/20 rounded p-3">
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="flex items-center gap-2">
                                                <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                                                <span className="text-xs font-bold text-blue-400 uppercase tracking-wider">Base (EVM)</span>
                                            </div>
                                            <span className="text-[10px] text-gray-500 px-1.5 py-0.5 bg-white/5 rounded">
                                                {getPurposeLabel(agent.evm.purpose)}
                                            </span>
                                        </div>
                                        <div className="space-y-2">
                                            <div>
                                                <div className="text-[10px] text-gray-500 mb-1">Address</div>
                                                <div className="flex items-center gap-2">
                                                    <CopyButton
                                                        text={agent.evm.address}
                                                        address={agent.evm.address}
                                                        className="px-2 py-1 text-xs"
                                                    />
                                                    <a
                                                        href={`${BASE_EXPLORER_URL}/address/${agent.evm.address}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-gray-500 hover:text-blue-400 transition-colors"
                                                        title="View on Basescan"
                                                    >
                                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                                        </svg>
                                                    </a>
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-[10px] text-gray-500 mb-1">Balance</div>
                                                <div className="flex items-baseline gap-2">
                                                    <div className="font-mono text-sm text-white font-bold">
                                                        {agent.evm.balance.toFixed(4)} ETH
                                                    </div>
                                                    {prices.eth > 0 && (
                                                        <div className="font-mono text-xs text-gray-400">
                                                            ${(agent.evm.balance * prices.eth).toFixed(2)}
                                                        </div>
                                                    )}
                                                </div>
                                                {agent.evm.fthmBalance !== undefined && agent.evm.fthmBalance > 0 && (
                                                    <div className="mt-2 pt-2 border-t border-white/5">
                                                        <div className="flex items-baseline gap-2">
                                                            <div className="text-[10px] text-gray-500">FTHM</div>
                                                            <div className="font-mono text-xs text-electric-blue font-bold">
                                                                {agent.evm.fthmBalance.toLocaleString(undefined, { maximumFractionDigits: 2 })} FTHM
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* No Wallets Message */}
                            {!agent.solana && !agent.evm && (
                                <div className="text-center py-4 text-gray-500 text-xs">
                                    No wallets configured
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
