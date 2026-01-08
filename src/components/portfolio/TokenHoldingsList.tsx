"use client";

import { useState } from "react";
import { TokenAsset } from "@/hooks/usePortfolio";
import TheIncinerator from "@/components/portfolio/TheIncinerator";

interface TokenHoldingsListProps {
    tokens: TokenAsset[];
    loading?: boolean;
    title?: string;
    className?: string;
    onRefresh?: () => void;
}

export default function TokenHoldingsList({
    tokens,
    loading = false,
    title = "TOKEN HOLDINGS",
    className = "",
    onRefresh
}: TokenHoldingsListProps) {
    const [tokenBurning, setTokenBurning] = useState<TokenAsset | null>(null);
    const [showTrash, setShowTrash] = useState(false);

    const filteredTokens = tokens.filter(t => {
        // Filter by Trash (Low Value) unless toggled
        // Always show ETH/USDC/FTHM regardless of value
        const isImportant = ['native-base-eth', 'USDC', 'FTHM'].includes(t.symbol) ||
            ['USDC', 'native-base-eth'].includes(t.mint);

        // DUST THRESHOLD: $1.00
        if (!showTrash && !isImportant && (t.valueUsd || 0) < 1.00) return false;

        return true;
    });

    return (
        <>
            <div className={`bg-white/5 rounded-xl border border-white/10 p-4 backdrop-blur-sm flex flex-col h-full ${className}`}>
                <div className="flex items-center justify-between mb-4 flex-shrink-0">
                    <h3 className="text-sm font-mono text-gray-400 uppercase">{title}</h3>
                    <div className="flex gap-2">
                        {/* Trash Toggle */}
                        <button
                            onClick={() => setShowTrash(!showTrash)}
                            className={`px-2 py-1 text-[10px] font-mono rounded border transition-colors flex items-center gap-1 ${showTrash
                                    ? 'bg-red-900/40 border-red-500 text-red-200'
                                    : 'bg-transparent border-white/10 text-gray-500 hover:text-white'
                                }`}
                            title={showTrash ? "Hide Dust (< $1.00)" : "Show Dust (< $1.00)"}
                        >
                            {showTrash ? 'HIDE DUST' : 'SHOW DUST'}
                        </button>
                    </div>
                </div>

                {loading ? (
                    <div className="flex items-center justify-center p-4 text-xs font-mono text-gray-500 animate-pulse flex-grow">
                        LOADING...
                    </div>
                ) : filteredTokens.length > 0 ? (
                    <div className="flex flex-col gap-2 overflow-y-auto flex-grow min-h-0 custom-scrollbar pr-1">
                        {filteredTokens.map((token) => (
                            <div
                                key={token.mint} // Ensure mint is unique via prefix if collision possible
                                className="group flex justify-between items-center p-3 bg-white/5 rounded-lg border border-white/5 hover:bg-white/10 transition-colors cursor-pointer flex-shrink-0 relative overflow-hidden"
                            >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <div className="relative flex-shrink-0">
                                        {token.image ? (
                                            <img
                                                src={token.image}
                                                alt={token.symbol}
                                                className="w-8 h-8 rounded-full"
                                                onError={(e) => {
                                                    (e.target as HTMLImageElement).style.display = "none";
                                                }}
                                            />
                                        ) : (
                                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-electric-blue to-purple-600 flex items-center justify-center text-white text-xs font-bold">
                                                {token.symbol[0]?.toUpperCase() || "?"}
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex flex-col min-w-0">
                                        <span className="font-mono text-sm font-semibold truncate">{token.symbol}</span>
                                        {token.valueUsd !== undefined && (
                                            <span className="font-mono text-xs text-gray-500 truncate">
                                                ${token.valueUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </span>
                                        )}
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    <span className="font-mono text-sm text-electric-blue flex-shrink-0 whitespace-nowrap">
                                        {token.amount.toLocaleString(undefined, { maximumFractionDigits: 4 })}
                                    </span>

                                    {/* Burn Button */}
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setTokenBurning(token);
                                        }}
                                        className="opacity-0 group-hover:opacity-100 transition-opacity p-2 hover:bg-red-500/20 rounded-full text-red-500 hover:text-red-400"
                                        title={token.chain === 'EVM' ? "Send to Abyss (Dead Address)" : "Incinerate Token"}
                                    >
                                        🔥
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="text-center p-4 text-gray-500 text-sm font-mono flex-grow flex items-center justify-center">
                        NO TOKENS FOUND
                    </div>
                )}
            </div>

            {tokenBurning && (
                <TheIncinerator
                    token={tokenBurning}
                    onClose={() => setTokenBurning(null)}
                    onSuccess={() => {
                        setTokenBurning(null);
                        if (onRefresh) onRefresh();
                    }}
                />
            )}
        </>
    );
}
