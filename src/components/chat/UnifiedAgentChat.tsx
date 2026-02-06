"use client";

import { useState, useRef, useEffect } from "react";
import { toast } from "sonner";
import { useBrainData } from "@/hooks/useBrainSimulation";
import { useLocale } from 'next-intl';

export default function UnifiedAgentChat() {
    const locale = useLocale();
    const [input, setInput] = useState("");
    const [isSending, setIsSending] = useState(false);

    const { thoughts, addThought } = useBrainData();
    const scrollRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [thoughts]);

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim()) return;

        const message = input;
        setInput("");
        setIsSending(true);

        // Optimistic Update
        addThought({
            id: `user-${Date.now()}`,
            type: "USER",
            message,
            timestamp: Date.now(),
            confidence: 1.0,
        });

        try {
            const response = await fetch(`/api/brain/chat`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    message,
                    locale,
                }),
            });

            if (!response.ok) {
                throw new Error("Failed to send message");
            }

            const data = await response.json();
            if (data.thought) {
                addThought(data.thought);
            }
        } catch (error) {
            console.error("Chat error:", error);
            toast.error("Failed to send message");
        } finally {
            setIsSending(false);
        }
    };

    // Filter thoughts to show all (no persona filtering)
    const displayThoughts = thoughts.filter(t => t.type !== "IDLE" || thoughts.length === 0);

    return (
        <div className="h-full flex flex-col bg-black/40 border border-white/10 rounded-xl overflow-hidden">
            {/* Header */}
            <div className="px-4 py-3 border-b border-white/10 bg-white/5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div className="w-3 h-3 bg-electric-blue rounded-full animate-pulse" />
                    <span className="text-sm font-mono font-bold text-electric-blue">SYSTEM ONLINE</span>
                </div>
                <span className="text-xs font-mono text-gray-500">UNIFIED AGENT</span>
            </div>

            {/* Messages */}
            <div className="flex-grow overflow-y-auto p-4 space-y-3 custom-scrollbar bg-void-black/50">
                {displayThoughts.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center text-gray-500">
                        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-electric-blue/10 flex items-center justify-center">
                            <div className="w-8 h-8 bg-electric-blue rounded-full animate-pulse" />
                        </div>
                        <p className="text-sm font-mono">SYSTEM ONLINE</p>
                        <p className="text-xs mt-2">Query system parameters...</p>
                    </div>
                ) : (
                    <>
                        {[...displayThoughts].reverse().map((t) =>
                            t.type === "USER" ? (
                                <div key={t.id} className="flex flex-col gap-1 items-end animate-in fade-in slide-in-from-right-2">
                                    <span className="text-[10px] font-mono text-gray-500">
                                        YOU // {new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                    <div className="p-3 rounded-lg text-sm max-w-[90%] bg-white/10 border border-white/20 text-indigo-100">
                                        {t.message}
                                    </div>
                                </div>
                            ) : (
                                <div key={t.id} className="flex flex-col gap-1 items-start animate-in fade-in slide-in-from-left-2 duration-300">
                                    <span className="text-[10px] font-mono uppercase text-electric-blue">
                                        AGENT // {new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                    <div className="p-3 rounded-lg text-sm max-w-[90%] border bg-electric-blue/10 border-electric-blue/20 text-white">
                                        {t.message}
                                    </div>
                                </div>
                            )
                        )}
                        <div ref={scrollRef} />
                    </>
                )}
            </div>

            {/* Input Area */}
            <div className="p-3 border-t border-white/10 bg-void-black/80">
                <form onSubmit={handleSend} className="flex gap-2">
                    <input
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        disabled={isSending}
                        placeholder="Query system parameters..."
                        className="flex-1 bg-black/50 border border-white/10 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-electric-blue transition-colors font-mono"
                    />
                    <button
                        type="submit"
                        disabled={isSending || !input.trim()}
                        className="px-4 py-2 rounded text-xs font-bold transition-all bg-electric-blue/20 text-electric-blue border border-electric-blue/50 hover:bg-electric-blue/30 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {isSending ? 'SENDING...' : 'SEND'}
                    </button>
                </form>
            </div>
        </div>
    );
}
