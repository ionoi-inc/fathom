"use client";

import { useState, useRef, useEffect } from "react";
import { toast } from "sonner";
import { useBrainData } from "@/hooks/useBrainSimulation";

import { useLocale } from 'next-intl';

type Persona = "ARCHITECT" | "HUNTER";

export default function DualPersonaChat() {
    const locale = useLocale();
    const [activePersona, setActivePersona] = useState<Persona>("ARCHITECT");
    const [input, setInput] = useState("");
    const [isSending, setIsSending] = useState(false);

    // Mute States (Deaf Mode)
    const [isArchitectMuted, setIsArchitectMuted] = useState(false);
    const [isHunterMuted, setIsHunterMuted] = useState(false);

    const { thoughts, addThought } = useBrainData();
    const scrollRef = useRef<HTMLDivElement>(null);

    // Auto-scroll to bottom of active chat
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [thoughts, activePersona]);

    const handleSend = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!input.trim()) return;

        // Determine Targets
        const targets: string[] = [];
        if (!isArchitectMuted) targets.push("ARCHITECT");
        if (!isHunterMuted) targets.push("HUNTER");

        if (targets.length === 0) {
            toast.error("Both links severed. Unmute at least one channel.");
            return;
        }

        const message = input;
        setInput("");
        setIsSending(true);

        // Optimistic Update
        addThought({
            id: `temp-${Date.now()}`,
            timestamp: Date.now(),
            type: "USER",
            message: message,
            confidence: 1.0
        });

        try {
            await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message,
                    targetPersona: targets.length > 1 ? 'BOTH' : targets[0],
                    language: locale
                })
            });
            // Client-side echo not needed if optimistic update is used
        } catch (err) {
            console.error(err);
            toast.error("Transmission Failed");
        } finally {
            setIsSending(false);
        }
    };

    // Filter thoughts/messages based on persona
    // In a real app, backend would tag messages with persona source.
    // For now, we simulate basic filtering or just show all in shared log context,
    // but the UI implies separation.
    const displayThoughts = thoughts.filter(t => {
        if (t.type === "USER") return true;
        // Simple heuristic for demo:
        // "ANALYSIS" -> Architect
        // "EXECUTION" / "DECISION" -> Hunter
        if (activePersona === "ARCHITECT") return t.type === "ANALYSIS" || t.type === "IDLE";
        return t.type === "EXECUTION" || t.type === "DECISION";
    });

    // Toggle Helper
    const toggleMute = (e: React.MouseEvent, persona: Persona) => {
        e.stopPropagation(); // Prevent ensuring focus
        if (persona === "ARCHITECT") setIsArchitectMuted(!isArchitectMuted);
        else setIsHunterMuted(!isHunterMuted);
    };

    return (
        <div className="flex flex-col h-full bg-void-black/50 rounded-xl border border-white/10 overflow-hidden backdrop-blur-sm relative">

            {/* Split View (Hidden for Sidebar usage - future expansion can re-enable) */}
            <div className="hidden">
                {/* ... content preserved but hidden ... */}
            </div>

            {/* Unified Tabbed View (Best for Sidebar) */}
            <div className="flex flex-col h-full">
                <div className="flex border-b border-white/10 shrink-0">
                    <button
                        onClick={() => setActivePersona("ARCHITECT")}
                        className={`flex-1 py-3 text-xs font-mono font-bold transition-all duration-300 ${activePersona === "ARCHITECT"
                            ? "bg-electric-blue/10 text-electric-blue border-b-2 border-electric-blue"
                            : "text-gray-500 hover:text-gray-300"
                            }`}
                    >
                        ARCHITECT
                    </button>
                    <button
                        onClick={() => setActivePersona("HUNTER")}
                        className={`flex-1 py-3 text-xs font-mono font-bold transition-all duration-300 ${activePersona === "HUNTER"
                            ? "bg-burn-orange/10 text-burn-orange border-b-2 border-burn-orange"
                            : "text-gray-500 hover:text-gray-300"
                            }`}
                    >
                        HUNTER
                    </button>
                </div>

                <div
                    className={`flex-grow overflow-y-auto p-4 space-y-3 custom-scrollbar transition-colors duration-500 ${activePersona === "ARCHITECT" ? "bg-blue-900/5" : "bg-red-900/5"
                        }`}
                >
                    {/* Intro/Welcome Message */}
                        <div className="text-center py-4 opacity-50">
                            <div className={`w-12 h-12 mx-auto rounded-full mb-2 ${activePersona === "ARCHITECT" ? "bg-electric-blue animate-pulse" : "bg-burn-orange animate-bounce"
                                }`} />
                            <p className="text-xs font-mono text-gray-400">
                                {activePersona === "ARCHITECT"
                                    ? "SYSTEM ONLINE. PROTOCOLS ACTIVE."
                                    : "HUNTING GROUNDS. SCANNING FOR ALPHA."}
                            </p>
                        </div>

                        {/* Reverse order to show Oldest -> Newest (Chat flow) and distinguish User messages */}
                        {[...displayThoughts].reverse().map((t) => (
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
                                    <span className={`text-[10px] font-mono uppercase ${activePersona === "ARCHITECT" ? "text-electric-blue" : "text-burn-orange"
                                        }`}>
                                        {activePersona} // {new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                    <div className={`p-3 rounded-lg text-sm max-w-[90%] border ${activePersona === "ARCHITECT"
                                        ? "bg-electric-blue/10 border-electric-blue/20 text-white"
                                        : "bg-burn-orange/10 border-burn-orange/20 text-white"
                                        }`}>
                                        {t.message}
                                    </div>
                                </div>
                            )
                        ))}
                        <div ref={scrollRef} />
                    </div>
                )}
            </div>

            {/* Input Area */}
            <div className="p-3 border-t border-white/10 bg-void-black/80">
                <form onSubmit={handleSend} className="flex gap-2">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder={activePersona === "ARCHITECT" ? "Query system parameters..." : "Command trade execution..."}
                        className={`w-full bg-black/50 border rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-opacity-100 transition-colors font-mono ${activePersona === "ARCHITECT"
                            ? "border-white/20 focus:border-electric-blue placeholder:text-blue-500/30"
                            : "border-white/20 focus:border-burn-orange placeholder:text-orange-500/30"
                            }`}
                        disabled={isSending}
                    />
                    <button
                        type="submit"
                        disabled={isSending}
                        className={`px-4 py-2 rounded text-xs font-bold transition-all ${activePersona === "ARCHITECT"
                            ? "bg-electric-blue/20 hover:bg-electric-blue/30 text-electric-blue"
                            : "bg-burn-orange/20 hover:bg-burn-orange/30 text-burn-orange"
                            }`}
                    >
                        {isSending ? "..." : "SEND"}
                    </button>
                </form>
            </div>
        </div>
    );
}
