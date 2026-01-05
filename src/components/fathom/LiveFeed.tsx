"use client";

import { BrainThought } from "@/hooks/useBrainSimulation";

interface LiveFeedProps {
    thoughts: BrainThought[];
}

export default function LiveFeed({ thoughts }: LiveFeedProps) {
    const fathomThoughts = thoughts.filter(t => t.type === 'FATHOM');

    if (fathomThoughts.length === 0) {
        return (
            <div className="h-full flex items-center justify-center text-gray-500 text-xs font-mono">
                WAITING FOR INTEL...
            </div>
        );
    }

    return (
        <div className="h-full overflow-y-auto space-y-2 p-2 custom-scrollbar">
            {fathomThoughts.map((thought) => (
                <div key={thought.id} className="bg-void-black/50 border border-electric-blue/20 p-2 rounded text-xs font-mono">
                    <div className="flex justify-between text-electric-blue mb-1">
                        <span className="font-bold">SIGNAL DETECTED</span>
                        <span className="opacity-50">{new Date(thought.timestamp).toLocaleTimeString()}</span>
                    </div>
                    <div className="text-gray-300">
                        {thought.message}
                    </div>
                    {thought.metadata && (
                        <div className="mt-1 flex gap-2 text-[10px] text-gray-500">
                            <a
                                href={`https://basescan.org/tx/${thought.metadata.txHash}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:text-white underline"
                            >
                                VIEW TX [EXT]
                            </a>
                        </div>
                    )}
                </div>
            ))}
        </div>
    );
}
