"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import PaperTradingDashboard from "@/components/trading/PaperTradingDashboard";

export default function PaperTradingPage() {
    return (
        <main className="min-h-screen bg-void-black text-white relative overflow-hidden font-sans">
            {/* Background Ambience */}
            <div className="fixed inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-void-black to-void-black -z-10" />
            <div className="fixed inset-0 bg-[url('/grid.svg')] opacity-10 bg-center -z-10" />

            <FloatingHeader />

            <div className="container mx-auto px-6 py-20 pt-32">
                <PaperTradingDashboard />
            </div>
        </main>
    );
}
