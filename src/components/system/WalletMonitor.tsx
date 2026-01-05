"use client";

import { useEffect, useState } from "react";

interface Wallet {
    name: string;
    publicKey: string;
    purpose: string;
    balance: number;
    recentTransactions: any[];
    balanceHistory: any[];
}

export default function WalletMonitor() {
    const [wallets, setWallets] = useState<Wallet[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchWallets = async () => {
            try {
                const response = await fetch('/api/wallets/solana');
                if (response.ok) {
                    const data = await response.json();
                    setWallets(data.wallets || []);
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
        const interval = setInterval(fetchWallets, 30000); // Poll every 30 seconds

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
            ) : wallets.length === 0 ? (
                <p className="text-gray-400">No wallets configured</p>
            ) : (
                <div className="space-y-4">
                    {wallets.map((wallet) => (
                        <div key={wallet.name} className="bg-black/40 border border-white/10 p-4 rounded">
                            <div className="flex items-center justify-between mb-3">
                                <div>
                                    <h3 className="text-lg font-bold text-white">{wallet.name}</h3>
                                    <p className="text-xs text-gray-400 uppercase">{getPurposeLabel(wallet.purpose)}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-2xl font-bold text-green-400">{wallet.balance.toFixed(4)}</p>
                                    <p className="text-xs text-gray-400">SOL</p>
                                </div>
                            </div>

                            <div className="mt-3 pt-3 border-t border-white/10">
                                <p className="text-xs text-gray-400 font-mono break-all">
                                    {wallet.publicKey.slice(0, 8)}...{wallet.publicKey.slice(-8)}
                                </p>
                            </div>

                            {wallet.recentTransactions && wallet.recentTransactions.length > 0 && (
                                <div className="mt-3 pt-3 border-t border-white/10">
                                    <p className="text-xs text-gray-400 mb-2">Recent Transactions</p>
                                    <p className="text-xs text-gray-500">Transaction history coming soon</p>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

