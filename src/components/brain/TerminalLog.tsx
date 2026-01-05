"use client";

import { useEffect, useRef } from "react";
import clsx from "clsx";
import { type BrainThought, type WalletAction } from "@/hooks/useBrainSimulation";

interface TerminalLogProps {
    thoughts: BrainThought[];
    actions: WalletAction[];
}

export default function TerminalLog({ thoughts, actions }: TerminalLogProps) {
    const scrollRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to top of list (assuming newest first)
    // Actually, for a terminal, usually newest is at bottom?
    // Let's stick to newest at top for this UI design to avoid jumping.

    return (
        <div className="flex flex-col h-full w-full max-w-md bg-void-black/80 border border-white/10 p-4 font-mono text-xs rounded-lg backdrop-blur-md overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-8 bg-gradient-to-b from-void-black to-transparent z-10" />

            <div className="overflow-y-auto pr-2 space-y-2 no-scrollbar" ref={scrollRef}>
                {thoughts.map((thought) => (
                    <div key={thought.id} className="flex gap-2 text-electric-blue/80 animate-in fade-in slide-in-from-left-2 duration-300">
                        <span className="opacity-50">[{new Date(thought.timestamp).toLocaleTimeString()}]</span>
                        <span className={clsx(
                            "font-bold",
                            thought.type === "DECISION" && "text-white",
                            thought.type === "ANALYSIS" && "text-electric-blue",
                            thought.type === "IDLE" && "text-gray-500"
                        )}>
                            {">"} {thought.type}:
                        </span>
                        <span>{thought.message}</span>
                    </div>
                ))}

                {/* Interleave actions or show separately? 
            For now, let's keep thoughts focused. 
            Actions are rare and high priority. */}
            </div>

            <div className="absolute bottom-0 left-0 w-full h-8 bg-gradient-to-t from-void-black to-transparent z-10" />
        </div>
    );
}
