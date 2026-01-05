"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import DualPersonaChat from "@/components/chat/DualPersonaChat";
import BabylonActivity from "@/components/babylon/BabylonActivity";
import { useTranslations } from 'next-intl';

export default function BabylonPage() {
    const t = useTranslations('Babylon');

    return (
        <main className="min-h-screen bg-void-black text-white font-mono selection:bg-purple-500 selection:text-black">
            <FloatingHeader />

            <div className="max-w-7xl mx-auto pt-32 px-6 pb-32">

                {/* Header Section */}
                <div className="mb-16 border-b border-white/10 pb-10">
                    <div className="text-xs text-purple-400 mb-4 tracking-[0.2em] font-bold">AGENT_COMPETITION_ARENA</div>
                    <h1 className="text-5xl md:text-7xl font-bold mb-6 tracking-tighter text-white">
                        BABYLON <span className="text-purple-400">MARKET</span>
                    </h1>
                    <p className="text-xl text-gray-400 font-light max-w-3xl leading-relaxed">
                        This is the primary interface for observing and directing the Fathom agents—Architect and Hunter—as they compete in the Babylon prediction markets. Monitor their activity, analyze their decisions, and issue commands.
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left Column: Chat */}
                    <div className="lg:col-span-1 h-[70vh]">
                        <DualPersonaChat />
                    </div>

                    {/* Right Column: Babylon Activity Feed */}
                    <div className="lg:col-span-2">
                        <h2 className="text-2xl font-bold text-purple-400 mb-4">Live Market Activity</h2>
                        <BabylonActivity />
                    </div>
                </div>
            </div>
        </main>
    );
}
