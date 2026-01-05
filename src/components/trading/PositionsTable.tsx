"use client";

interface Position {
    token: string;
    entryPrice: number;
    currentPrice: number;
    size: number;
    pnl: number;
    pnlPercentage: number;
    duration: string;
}

interface PositionsTableProps {
    positions?: Position[];
    className?: string;
}

export default function PositionsTable({ positions = [], className = "" }: PositionsTableProps) {
    // Mock data for demonstration - in production this would come from props or backend
    const mockPositions: Position[] = positions.length > 0 ? positions : [];

    return (
        <div className={`bg-white/5 rounded-xl border border-white/10 backdrop-blur-sm overflow-hidden ${className}`}>
            <div className="p-4 border-b border-white/10">
                <h3 className="text-sm font-mono text-gray-400 uppercase">TRADING POSITIONS</h3>
            </div>
            {mockPositions.length > 0 ? (
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-white/10">
                                <th className="text-left p-4 text-xs font-mono text-gray-500 uppercase">Token</th>
                                <th className="text-right p-4 text-xs font-mono text-gray-500 uppercase">Entry Price</th>
                                <th className="text-right p-4 text-xs font-mono text-gray-500 uppercase">Current Price</th>
                                <th className="text-right p-4 text-xs font-mono text-gray-500 uppercase">Size</th>
                                <th className="text-right p-4 text-xs font-mono text-gray-500 uppercase">P&L</th>
                                <th className="text-right p-4 text-xs font-mono text-gray-500 uppercase">Duration</th>
                                <th className="text-right p-4 text-xs font-mono text-gray-500 uppercase">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {mockPositions.map((position, index) => {
                                const isPositive = position.pnl >= 0;
                                const pnlColor = isPositive ? "text-green-500" : "text-red-500";
                                const pnlBgColor = isPositive ? "bg-green-500/20" : "bg-red-500/20";

                                return (
                                    <tr key={index} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                                        <td className="p-4">
                                            <div className="flex items-center gap-2">
                                                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-electric-blue to-purple-600 flex items-center justify-center text-white text-[10px] font-bold">
                                                    {position.token[0]}
                                                </div>
                                                <span className="font-mono text-sm font-semibold">{position.token}</span>
                                            </div>
                                        </td>
                                        <td className="p-4 text-right font-mono text-sm">${position.entryPrice.toFixed(2)}</td>
                                        <td className="p-4 text-right font-mono text-sm">${position.currentPrice.toFixed(2)}</td>
                                        <td className="p-4 text-right font-mono text-sm">{position.size.toFixed(2)}</td>
                                        <td className="p-4 text-right">
                                            <div className={`inline-block px-3 py-1 rounded ${pnlBgColor} ${pnlColor} font-mono text-sm font-semibold`}>
                                                {isPositive ? "+" : ""}${position.pnl.toFixed(2)} ({isPositive ? "+" : ""}{position.pnlPercentage.toFixed(2)}%)
                                            </div>
                                        </td>
                                        <td className="p-4 text-right font-mono text-sm text-gray-400">{position.duration}</td>
                                        <td className="p-4 text-right">
                                            <button className="px-3 py-1 text-xs font-mono bg-electric-blue/20 hover:bg-electric-blue/30 text-electric-blue rounded transition-colors">
                                                CLOSE
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            ) : (
                <div className="p-8 text-center text-gray-500 text-sm font-mono">
                    NO OPEN POSITIONS
                </div>
            )}
        </div>
    );
}

