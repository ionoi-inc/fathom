"use client";

import React, { useState } from "react";
// Import shared type or define compatible one
import { TransactionRecord } from "@/hooks/usePortfolio";

interface TransactionHistoryProps {
    transactions?: TransactionRecord[];
    className?: string;
}

const TIME_FILTERS = ["24h", "7d", "30d", "ALL"] as const;
type TimeFilter = typeof TIME_FILTERS[number];

export default function TransactionHistory({ transactions = [], className = "" }: TransactionHistoryProps) {
    const [timeFilter, setTimeFilter] = useState<TimeFilter>("ALL");

    const handleExport = () => {
        console.log("Exporting transactions...", transactions);
    };

    const getTypeColor = (type: string) => {
        switch (type) {
            case 'SWAP': return "bg-green-500/20 text-green-500";
            case 'TRANSFER': return "bg-blue-500/20 text-blue-500";
            case 'UNKNOWN': return "bg-gray-500/20 text-gray-500";
            default: return "bg-gray-500/20 text-gray-500";
        }
    };

    const getExplorerUrl = (tx: TransactionRecord) => {
        if (tx.chain === 'SOL') {
            return `https://solscan.io/tx/${tx.signature}`;
        }
        // Fallback for EVM (defaults to Etherscan mainnet for now, ideally depends on chainId)
        return `https://etherscan.io/tx/${tx.signature}`;
    };

    const getChainIcon = (chain: 'SOL' | 'EVM' | undefined): React.ReactElement => {
        const chainType = chain ?? 'EVM';
        if (chainType === 'SOL') return <div className="w-4 h-4 rounded-full bg-[#9945FF] mr-2" title="Solana" />;
        return <div className="w-4 h-4 rounded-full bg-[#627EEA] mr-2" title="EVM" />;
    };

    return (
        <div className={`bg-white/5 rounded-xl border border-white/10 backdrop-blur-sm overflow-hidden ${className}`}>
            {/* Header ... */}
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
                <h3 className="text-sm font-mono text-gray-400 uppercase">TRANSACTION HISTORY</h3>
                {/* ... filters ... */}
                <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                        {TIME_FILTERS.map((filter) => (
                            <button
                                key={filter}
                                onClick={() => setTimeFilter(filter)}
                                className={`px-3 py-1 text-xs font-mono rounded transition-colors ${timeFilter === filter
                                    ? "bg-electric-blue/20 text-electric-blue border border-electric-blue/50"
                                    : "text-gray-500 hover:text-white border border-white/10"
                                    }`}
                            >
                                {filter}
                            </button>
                        ))}
                    </div>
                </div>
            </div>
            {transactions.length > 0 ? (
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-white/10">
                                <th className="text-left p-4 text-xs font-mono text-gray-500 uppercase">Chain / Date</th>
                                <th className="text-left p-4 text-xs font-mono text-gray-500 uppercase">Signature</th>
                                <th className="text-left p-4 text-xs font-mono text-gray-500 uppercase">Type</th>
                                <th className="text-right p-4 text-xs font-mono text-gray-500 uppercase">Status</th>
                                <th className="text-right p-4 text-xs font-mono text-gray-500 uppercase">View</th>
                            </tr>
                        </thead>
                        <tbody>
                            {transactions.map((tx, index) => (
                                <tr key={index} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                                    <td className="p-4 font-mono text-sm flex items-center">
                                        {getChainIcon(tx.chain)}
                                        <span className="text-xs text-gray-400">{tx.date}</span>
                                    </td>
                                    <td className="p-4 font-mono text-sm text-white">
                                        {tx.signature.slice(0, 8)}...
                                    </td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded text-xs font-mono font-semibold ${getTypeColor(tx.type)}`}>
                                            {tx.type}
                                        </span>
                                    </td>
                                    <td className="p-4 text-right font-mono text-sm">
                                        <span className={tx.status === 'SUCCESS' ? "text-green-500" : "text-red-500"}>
                                            {tx.status}
                                        </span>
                                    </td>
                                    <td className="p-4 text-right font-mono text-sm">
                                        <a
                                            href={getExplorerUrl(tx)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-electric-blue hover:underline"
                                        >
                                            ↗
                                        </a>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="p-8 text-center text-gray-500 text-sm font-mono">
                    NO TRANSACTIONS FOUND
                </div>
            )}
        </div>
    );
}

