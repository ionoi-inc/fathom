import { useEffect, useState } from 'react';
import { CuratorSignal, useCurators } from '@/hooks/useCurators';

interface CuratorSignalsFeedProps {
    wallet: string;
}

export default function CuratorSignalsFeed({ wallet }: CuratorSignalsFeedProps) {
    const { fetchCuratorSignals } = useCurators();
    const [signals, setSignals] = useState<CuratorSignal[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            const data = await fetchCuratorSignals(wallet);
            setSignals(data);
            setLoading(false);
        };
        load();
    }, [wallet, fetchCuratorSignals]);

    if (loading) {
        return <div className="p-4 text-center text-gray-500 text-xs animate-pulse">Loading signals...</div>;
    }

    if (signals.length === 0) {
        return <div className="p-8 text-center text-gray-500 text-sm">No recent signals found.</div>;
    }

    return (
        <div className="space-y-2">
            {signals.map((signal, idx) => (
                <div key={signal.id || idx} className="p-3 bg-gray-900/30 border border-white/5 hover:bg-gray-900/50 transition-colors rounded">
                    <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                            <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${signal.action === 'BUY'
                                    ? 'bg-green-500/10 text-green-400 border border-green-500/20'
                                    : 'bg-red-500/10 text-red-400 border border-red-500/20'
                                }`}>
                                {signal.action}
                            </span>
                            <span className="font-mono text-white font-bold">{signal.token}</span>
                        </div>
                        <span className="text-[10px] text-gray-500 font-mono">
                            {new Date(signal.timestamp).toLocaleDateString()}
                        </span>
                    </div>

                    <div className="flex justify-between items-end">
                        <div className="text-xs text-gray-400">
                            Entry: <span className="text-white">${signal.price.toFixed(4)}</span>
                        </div>
                        {signal.status === 'CLOSED' && signal.outcome ? (
                            <div className={`text-xs font-mono font-bold ${signal.outcome.pnl >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                                {signal.outcome.pnl >= 0 ? '+' : ''}{signal.outcome.roi.toFixed(2)}%
                            </div>
                        ) : (
                            <span className="text-[10px] text-electric-blue uppercase tracking-wider">Active</span>
                        )}
                    </div>
                </div>
            ))}
        </div>
    );
}
