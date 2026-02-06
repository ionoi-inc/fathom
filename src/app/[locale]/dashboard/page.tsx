"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import IntelligentDashboard from "@/components/dashboard/IntelligentDashboard";

export default function Dashboard() {
    return (
        <main className="min-h-screen bg-void-black text-white selection:bg-electric-blue selection:text-black font-sans overflow-x-hidden relative">
            <div className="fixed inset-0 z-0 pointer-events-none">
                <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
                <div className="absolute top-0 right-0 w-[50%] h-[50%] bg-purple-900/10 rounded-full blur-[150px]" />
            </div>

            <FloatingHeader />

            <div className="relative z-10 pt-24 px-6 w-full max-w-[1800px] mx-auto flex flex-col gap-8 pb-20">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-end gap-4 border-b border-white/10 pb-6">
                    <div>
                        <h1 className="text-4xl md:text-5xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-electric-blue to-white mb-2">
                            INTELLIGENCE DASHBOARD
                        </h1>
                        <p className="text-gray-400 font-mono text-sm">
                            UNIFIED SYSTEM // COPY TRADE // INTELLIGENCE // RISK ANALYSIS
                        </p>
                    </div>
                </div>

                {/* Intelligent Dashboard - No Tabs, Everything Flows Together */}
                <IntelligentDashboard />
            </div>
        </main>
    );
}
