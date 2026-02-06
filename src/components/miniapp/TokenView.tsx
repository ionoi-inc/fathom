'use client';

import { FATHOM_TOKEN_ADDRESS } from '@/lib/constants';
import { useState } from 'react';

export function TokenView() {
    const [copied, setCopied] = useState(false);

    const handleCopyCA = async () => {
        try {
            await navigator.clipboard.writeText(FATHOM_TOKEN_ADDRESS);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    };

    const handleOpenClanker = async () => {
        // Open Clanker miniapp within Farcaster
        try {
            const { sdk } = await import('@farcaster/miniapp-sdk');
            // Open the Clanker miniapp
            await sdk.actions.openUrl({
                url: 'https://farcaster.xyz/miniapps/qKUP9wamkuFf/clanker'
            });
        } catch (error) {
            // Fallback to external link
            window.open('https://clanker.world/clanker/0x945320509683cFC75190684A8D258e8711353B07', '_blank');
        }
    };

    return (
        <div className="flex flex-col gap-4 py-4">
            {/* Token Card - Simplified */}
            <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-xl">
                {/* Token Header */}
                <div className="flex items-center justify-center gap-3 mb-4">
                    <div className="w-12 h-12 rounded-full bg-electric-blue/20 flex items-center justify-center border border-electric-blue/30">
                        <span className="text-lg font-black text-electric-blue">F</span>
                    </div>
                    <div>
                        <h2 className="text-lg font-black text-white">FATHOM</h2>
                        <p className="text-[10px] text-gray-500 font-mono">Base Network</p>
                    </div>
                </div>

                {/* Contract Address */}
                <div className="bg-white/5 rounded-xl p-3 border border-white/10 mb-4">
                    <div className="text-[10px] text-gray-500 uppercase tracking-widest mb-1 text-center">Contract Address</div>
                    <div className="text-xs font-mono text-gray-300 text-center break-all">
                        {FATHOM_TOKEN_ADDRESS}
                    </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3">
                    <button
                        onClick={handleCopyCA}
                        className={`flex-1 py-3 px-4 rounded-xl font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300 flex items-center justify-center gap-2 ${
                            copied
                                ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                                : 'bg-white/5 hover:bg-white/10 text-white border border-white/10'
                        }`}
                    >
                        {copied ? (
                            <>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                Copied!
                            </>
                        ) : (
                            <>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                </svg>
                                Copy CA
                            </>
                        )}
                    </button>

                    <button
                        onClick={handleOpenClanker}
                        className="flex-1 py-3 px-4 rounded-xl font-bold font-mono text-sm tracking-wider uppercase transition-all duration-300 bg-electric-blue hover:bg-electric-blue/80 text-black flex items-center justify-center gap-2"
                    >
                        <span>🔗</span>
                        Clanker
                    </button>
                </div>
            </div>
        </div>
    );
}
