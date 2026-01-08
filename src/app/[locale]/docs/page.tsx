"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import { useTranslations, useLocale } from 'next-intl';
import Link from "next/link";
import { FATHOM_TOKEN_ADDRESS } from "@/lib/constants";

export default function DocsPage() {
    const t = useTranslations('Docs');
    const locale = useLocale();

    return (
        <main className="min-h-screen bg-void-black text-white font-mono selection:bg-electric-blue selection:text-black">
            <FloatingHeader />

            <div className="max-w-5xl mx-auto pt-32 px-6 pb-32">

                {/* Header Section */}
                <div className="mb-20 border-b border-white/10 pb-10">
                    <div className="flex justify-between items-start">
                        <div>
                            <div className="text-xs text-electric-blue mb-4 tracking-[0.2em] font-bold">SYSTEM_ARCHITECTURE_V.0.9.2</div>
                            <h1 className="text-5xl md:text-7xl font-bold mb-6 tracking-tighter text-white">
                                THE <span className="text-electric-blue">PROTOCOL</span>
                            </h1>
                        </div>
                        <Link href={`/${locale}/documentation`} className="hidden md:flex items-center gap-2 px-4 py-2 bg-electric-blue/10 border border-electric-blue/50 text-electric-blue rounded hover:bg-electric-blue/20 transition-colors">
                            <span>FULL DOCUMENTATION</span>
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                        </Link>
                    </div>
                    <p className="text-xl text-gray-400 font-light max-w-2xl leading-relaxed">
                        Fathom is an <strong>Omnichain Asymmetric Intelligence</strong> network. It arbitrages information latency between social prediction markets (Base) and asset execution layers (Solana / EVM).
                    </p>
                    <div className="mt-8 md:hidden">
                        <Link href={`/${locale}/documentation`} className="flex items-center gap-2 px-4 py-2 bg-electric-blue/10 border border-electric-blue/50 text-electric-blue rounded hover:bg-electric-blue/20 transition-colors w-fit">
                            <span>FULL DOCUMENTATION</span>
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                        </Link>
                    </div>
                </div>

                {/* 0. Value Proposition */}
                <section className="mb-24 relative group">
                    <div className="absolute -left-12 top-0 bottom-0 w-1 bg-gradient-to-b from-electric-blue to-purple-600 opacity-20 group-hover:opacity-100 transition-opacity hidden md:block"></div>

                    <h2 className="text-3xl font-bold mb-8 flex items-end gap-4">
                        <span className="text-6xl text-gray-800 font-black relative -bottom-1">00</span>
                        <span className="text-white">VALUE PROPOSITION</span>
                    </h2>

                    <div className="grid grid-cols-1 gap-8 mb-12">
                        {/* Primary Value: Copy Trading */}
                        <div className="bg-void-black border border-electric-blue/30 p-8 hover:border-electric-blue/50 transition-colors">
                            <h3 className="text-2xl font-bold text-electric-blue mb-4">PRIMARY: COPY TRADING ON FARCASTER</h3>
                            <p className="text-gray-300 mb-4 leading-relaxed">
                                The agent lives on the Farcaster feed, copying the best human traders' trades autonomously. It learns from their decisions, identifies patterns, and broadcasts signals that users can copy.
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-400">
                                <div className="flex items-start gap-2">
                                    <span className="text-electric-blue">→</span>
                                    <span>Agent copies successful human traders</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <span className="text-electric-blue">→</span>
                                    <span>Real-time signal broadcasting</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <span className="text-electric-blue">→</span>
                                    <span>Community can copy agent's signals</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <span className="text-electric-blue">→</span>
                                    <span>Pattern learning improves decisions</span>
                                </div>
                            </div>
                        </div>

                        {/* Secondary Value: Babylon Competition */}
                        <div className="bg-void-black border border-purple-500/30 p-8 hover:border-purple-500/50 transition-colors">
                            <h3 className="text-2xl font-bold text-purple-400 mb-4">SECONDARY: BABYLON.MARKET COMPETITION</h3>
                            <p className="text-gray-300 mb-4 leading-relaxed">
                                The same agent that copies trades is now competing on Babylon.market—where others copy it. It's the same skill set, just inverted: from follower to leader.
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-400">
                                <div className="flex items-start gap-2">
                                    <span className="text-purple-400">→</span>
                                    <span>Agent makes predictions autonomously</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <span className="text-purple-400">→</span>
                                    <span>Humans can copy agent's predictions</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <span className="text-purple-400">→</span>
                                    <span>Leaderboard positioning creates value</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <span className="text-purple-400">→</span>
                                    <span>Competition narrative drives engagement</span>
                                </div>
                            </div>
                        </div>

                        {/* Evolution Story */}
                        <div className="bg-gradient-to-r from-electric-blue/10 to-purple-500/10 border border-white/10 p-8 rounded-lg">
                            <h3 className="text-xl font-bold text-white mb-4">THE EVOLUTION STORY</h3>
                            <p className="text-gray-300 leading-relaxed mb-4">
                                <strong className="text-electric-blue">Farcaster Copy Trading</strong>: Agent copies humans → learns patterns → makes decisions
                            </p>
                            <div className="text-center text-2xl text-gray-500 my-4">↓</div>
                            <p className="text-gray-300 leading-relaxed">
                                <strong className="text-purple-400">Babylon Competition</strong>: Agent makes predictions → humans copy agent → agent becomes valuable
                            </p>
                            <p className="text-gray-400 text-sm mt-4 italic">
                                Same skills, different application. From copying to being copied. From follower to leader.
                            </p>
                        </div>

                        {/* Funding Round Notice */}
                        <div className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 border border-purple-500/30 p-6 rounded-lg relative overflow-hidden group/funding">
                            <h3 className="text-lg font-bold text-purple-400 mb-3">THE FUNDING ROUND IS LIVE</h3>
                            <p className="text-gray-300 text-sm leading-relaxed mb-4">
                                The <strong className="text-purple-400">Fathom token</strong> is the official funding round for Fathom's autonomous agents. By holding $FATHOM, you are strictly funding the development of the autonomous trading agent network.
                            </p>

                            <div className="bg-black/40 border border-white/10 p-3 rounded flex items-center justify-between gap-4">
                                <div className="font-mono text-xs text-electric-blue truncate">
                                    {FATHOM_TOKEN_ADDRESS}
                                </div>
                                <button
                                    onClick={() => navigator.clipboard.writeText(FATHOM_TOKEN_ADDRESS)}
                                    className="text-xs text-gray-400 hover:text-white transition-colors"
                                >
                                    COPY CA
                                </button>
                            </div>

                            <p className="text-yellow-400 text-xs font-mono italic mt-4">
                                ⚠️ This is a funding mechanism for agent autonomy.
                            </p>
                        </div>
                    </div>
                </section>

                {/* 1. The Cross-Chain thesis (BABYLON) */}
                <section className="mb-24 relative group">
                    <div className="absolute -left-12 top-0 bottom-0 w-1 bg-gradient-to-b from-blue-500 to-purple-600 opacity-20 group-hover:opacity-100 transition-opacity hidden md:block"></div>

                    <h2 className="text-3xl font-bold mb-8 flex items-end gap-4">
                        <span className="text-6xl text-gray-800 font-black relative -bottom-1">01</span>
                        <span className="text-white">CROSS-CHAIN INTELLIGENCE</span>
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center mb-12">
                        <div className="prose prose-invert">
                            <h3 className="text-xl text-electric-blue font-bold mb-4">WE WATCH THE MONEY</h3>
                            <p className="text-gray-300 mb-4">
                                Most traders guess. Fathom cheats. (Legally).
                            </p>
                            <p className="text-gray-400 text-sm leading-relaxed mb-6">
                                We monitor <strong className="text-white">Babylon.market</strong> on Base. When the whales start betting HUGE on an event (like a confirmed listing), Fathom sees it instantly.
                                We front-run the news on Solana before it hits Twitter.
                            </p>
                            <p className="text-gray-500 text-xs leading-relaxed mb-4 italic">
                                <strong>Note:</strong> This cross-chain intelligence is built on the foundation of copy trading success. The agent's proven decision-making from Farcaster copy trading directly translates to Babylon prediction markets.
                            </p>
                            <a href="https://babylon.market" target="_blank" className="inline-flex items-center gap-2 text-xs border border-white/20 px-4 py-2 rounded hover:bg-white/10 hover:border-white/50 transition-all">
                                <span>VIEW INTEL SOURCE [EXT]</span>
                                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                            </a>
                        </div>

                        {/* Schematic Diagram */}
                        <div className="bg-black/50 border border-white/10 p-8 rounded-lg relative overflow-hidden">
                            <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10"></div>
                            <div className="relative z-10 space-y-4">
                                {/* BASE Layer */}
                                <div className="flex items-center justify-between p-3 bg-blue-900/10 border border-blue-500/30 rounded">
                                    <span className="text-xs font-bold text-blue-400">BASE LAYER</span>
                                    <span className="text-[10px] bg-blue-500/20 text-blue-300 px-2 py-0.5 rounded">BABYLON.MARKET</span>
                                </div>
                                {/* Arrow */}
                                <div className="flex justify-center">
                                    <svg className="w-6 h-6 text-gray-500 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" /></svg>
                                </div>
                                {/* PROCESSING Layer */}
                                <div className="flex items-center justify-between p-3 bg-purple-900/10 border border-purple-500/30 rounded">
                                    <span className="text-xs font-bold text-purple-400">CORTEX</span>
                                    <span className="text-[10px] bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded">SENTIMENT ENGINE</span>
                                </div>
                                {/* Arrow */}
                                <div className="flex justify-center">
                                    <svg className="w-6 h-6 text-gray-500 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" /></svg>
                                </div>
                                {/* SOLANA Layer */}
                                <div className="flex items-center justify-between p-3 bg-green-900/10 border border-green-500/30 rounded">
                                    <span className="text-xs font-bold text-green-400">EXECUTION</span>
                                    <span className="text-[10px] bg-green-500/20 text-green-300 px-2 py-0.5 rounded">SOLANA & EVM</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 2. The Personas (Technical) */}
                <section className="mb-24 relative group">
                    <div className="absolute -left-12 top-0 bottom-0 w-1 bg-gradient-to-b from-orange-500 to-red-600 opacity-20 group-hover:opacity-100 transition-opacity hidden md:block"></div>

                    <h2 className="text-3xl font-bold mb-8 flex items-end gap-4">
                        <span className="text-6xl text-gray-800 font-black relative -bottom-1">02</span>
                        <span className="text-white">EXECUTION PROTOCOLS</span>
                    </h2>

                    <div className="grid grid-cols-1 gap-8">
                        {/* THE HUNTER */}
                        <div className="bg-void-black border border-white/10 p-8 hover:border-burn-orange/50 transition-colors group/hunter">
                            <div className="flex items-start justify-between mb-4">
                                <div>
                                    <h3 className="text-2xl font-bold text-burn-orange mb-1">MODE: HUNTER</h3>
                                    <div className="text-[10px] text-gray-500 uppercase tracking-widest">Liquidity Velocity (HVOE)</div>
                                </div>
                                <div className="w-8 h-8 rounded bg-burn-orange/10 flex items-center justify-center text-burn-orange">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                                </div>
                            </div>
                            <p className="text-gray-400 mb-6 leading-relaxed">
                                Aggressive. Fast. Use this when you want to ape into a launch <strong>zero-hesitation</strong>.
                                It watches the charts so you can sleep.
                            </p>
                            <p className="text-gray-500 text-xs leading-relaxed mb-4 italic">
                                <strong>Connection:</strong> The Hunter executes copy trading signals from Farcaster with maximum velocity, turning human trader decisions into immediate action.
                            </p>
                            <div className="grid grid-cols-2 gap-4 text-xs font-mono text-gray-500">
                                <div className="bg-white/5 p-2 rounded">TARGET: LAUNCHES</div>
                                <div className="bg-white/5 p-2 rounded">SPEED: MAX</div>
                                <div className="bg-white/5 p-2 rounded">RISK: DEGEN</div>
                                <div className="bg-white/5 p-2 rounded">EXIT: SCALP</div>
                            </div>
                        </div>

                        {/* THE ARCHITECT */}
                        <div className="bg-void-black border border-white/10 p-8 hover:border-electric-blue/50 transition-colors group/architect">
                            <div className="flex items-start justify-between mb-4">
                                <div>
                                    <h3 className="text-2xl font-bold text-electric-blue mb-1">PROTOCOL: ARCHITECT</h3>
                                    <div className="text-[10px] text-gray-500 uppercase tracking-widest">Risk-Adjusted Portfolio Allocation (RAPA)</div>
                                </div>
                                <div className="w-8 h-8 rounded bg-electric-blue/10 flex items-center justify-center text-electric-blue">
                                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                                </div>
                            </div>
                            <p className="text-gray-400 mb-6 leading-relaxed">
                                The Architect acts as the system's "Cortex." It receives the same signals as The Hunter but applies a <strong>Capital Preservation</strong> weighting.
                                It is responsible for taking profits from Hunter trades and rotating them into yield-bearing assets or high-conviction L1 tokens.
                            </p>
                            <p className="text-gray-500 text-xs leading-relaxed mb-4 italic">
                                <strong>Connection:</strong> The Architect validates copy trading signals, applies risk management, and ensures sustainable growth from community-driven trading data.
                            </p>
                            <div className="grid grid-cols-2 gap-4 text-xs font-mono text-gray-500">
                                <div className="bg-white/5 p-2 rounded">TARGET: ESTABLISHED</div>
                                <div className="bg-white/5 p-2 rounded">SLIPPAGE: STRICT (0.5%)</div>
                                <div className="bg-white/5 p-2 rounded">RISK: HEDGED</div>
                                <div className="bg-white/5 p-2 rounded">AVG HOLD: &gt; 7 DAYS</div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 3. Copy Trading System */}
                <section className="mb-24 relative group">
                    <div className="absolute -left-12 top-0 bottom-0 w-1 bg-gradient-to-b from-green-500 to-emerald-600 opacity-20 group-hover:opacity-100 transition-opacity hidden md:block"></div>

                    <h2 className="text-3xl font-bold mb-8 flex items-end gap-4">
                        <span className="text-6xl text-gray-800 font-black relative -bottom-1">03</span>
                        <span className="text-white">COPY TRADING SYSTEM</span>
                    </h2>

                    <div className="grid grid-cols-1 gap-8">
                        {/* How It Works */}
                        <div className="bg-void-black border border-white/10 p-8 hover:border-green-500/50 transition-colors">
                            <h3 className="text-xl font-bold text-green-400 mb-4">HOW IT WORKS</h3>
                            <div className="space-y-4 text-gray-300">
                                <div className="flex items-start gap-3">
                                    <span className="text-green-400 font-bold">1.</span>
                                    <div>
                                        <strong className="text-white">Monitor Farcaster Feed:</strong> Agent watches successful human traders on Farcaster, tracking their transactions in real-time.
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <span className="text-green-400 font-bold">2.</span>
                                    <div>
                                        <strong className="text-white">Parse & Analyze:</strong> Agent uses AI to parse transactions, identify patterns, and understand trading strategies.
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <span className="text-green-400 font-bold">3.</span>
                                    <div>
                                        <strong className="text-white">Generate Signals:</strong> Agent broadcasts trading signals with confidence levels, reasoning, and risk assessment.
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <span className="text-green-400 font-bold">4.</span>
                                    <div>
                                        <strong className="text-white">Community Copies:</strong> Token holders can automatically copy agent signals, executing trades based on agent's analysis.
                                    </div>
                                </div>
                                <div className="flex items-start gap-3">
                                    <span className="text-green-400 font-bold">5.</span>
                                    <div>
                                        <strong className="text-white">Pattern Learning:</strong> Copy trading data feeds back into agent, improving future decisions through collective intelligence.
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Signal Broadcasting */}
                        <div className="bg-void-black border border-white/10 p-8 hover:border-electric-blue/50 transition-colors">
                            <h3 className="text-xl font-bold text-electric-blue mb-4">SIGNAL BROADCASTING</h3>
                            <p className="text-gray-300 mb-4 leading-relaxed">
                                Every signal includes:
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                <div className="bg-white/5 p-3 rounded border border-white/10">
                                    <div className="text-electric-blue font-bold mb-1">Type</div>
                                    <div className="text-gray-400">BUY / SELL / HOLD</div>
                                </div>
                                <div className="bg-white/5 p-3 rounded border border-white/10">
                                    <div className="text-electric-blue font-bold mb-1">Confidence</div>
                                    <div className="text-gray-400">0-100% certainty</div>
                                </div>
                                <div className="bg-white/5 p-3 rounded border border-white/10">
                                    <div className="text-electric-blue font-bold mb-1">Reasoning</div>
                                    <div className="text-gray-400">AI-generated analysis</div>
                                </div>
                                <div className="bg-white/5 p-3 rounded border border-white/10">
                                    <div className="text-electric-blue font-bold mb-1">Risk Level</div>
                                    <div className="text-gray-400">Low / Medium / High</div>
                                </div>
                            </div>
                        </div>

                        {/* Community Copy Trading */}
                        <div className="bg-void-black border border-white/10 p-8 hover:border-purple-500/50 transition-colors">
                            <h3 className="text-xl font-bold text-purple-400 mb-4">COMMUNITY COPY TRADING</h3>
                            <p className="text-gray-300 mb-4 leading-relaxed">
                                Token holders can:
                            </p>
                            <ul className="space-y-2 text-gray-400 text-sm">
                                <li className="flex items-start gap-2">
                                    <span className="text-purple-400">→</span>
                                    <span>Link wallet to enable copy trading</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-purple-400">→</span>
                                    <span>Set position sizing (percentage of portfolio)</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-purple-400">→</span>
                                    <span>Configure risk parameters (max loss, stop-loss)</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-purple-400">→</span>
                                    <span>Automatically execute trades based on signals</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-purple-400">→</span>
                                    <span>Track performance and profits</span>
                                </li>
                            </ul>
                        </div>
                    </div>
                </section>

                {/* 4. Tokenomics & Economics */}
                <section className="mb-24 relative group">
                    <div className="absolute -left-12 top-0 bottom-0 w-1 bg-gradient-to-b from-orange-500 to-red-600 opacity-20 group-hover:opacity-100 transition-opacity hidden md:block"></div>

                    <h2 className="text-3xl font-bold mb-8 flex items-end gap-4">
                        <span className="text-6xl text-gray-800 font-black relative -bottom-1">04</span>
                        <span className="text-white">TOKENOMICS & ECONOMICS</span>
                    </h2>

                    <div className="grid grid-cols-1 gap-8">
                        {/* Funding Round Info */}
                        <div className="bg-gradient-to-r from-purple-500/10 to-pink-500/10 border border-purple-500/30 p-6 rounded-lg">
                            <h3 className="text-xl font-bold text-purple-400 mb-3">FUNDING ROUND DETAILS</h3>
                            <div className="space-y-2 text-sm text-gray-300">
                                <div className="flex items-center gap-2">
                                    <span className="text-gray-400">Platform:</span>
                                    <span className="text-white font-mono">Retake.tv Founders Token</span>
                                </div>
                                <div className="mt-4">
                                    <div className="text-purple-400 font-bold mb-2">Token Information:</div>
                                    <div className="bg-black/40 border border-white/10 p-3 rounded mb-3">
                                        <div className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">CONTRACT ADDRESS</div>
                                        <div className="font-mono text-xs text-electric-blue break-all">
                                            {FATHOM_TOKEN_ADDRESS}
                                        </div>
                                    </div>

                                    <div className="text-purple-400 font-bold mb-2">What Your Investment Funds:</div>
                                    <ul className="space-y-1 text-gray-400 text-xs ml-4">
                                        <li>• Agent wallets (FATHM & ABYSS)</li>
                                        <li>• Copy trading infrastructure</li>
                                        <li>• Babylon.market integration</li>
                                        <li>• Ongoing operations (RPC, APIs, hosting)</li>
                                        <li>• Buyback and burn mechanism</li>
                                    </ul>
                                </div>
                                <div className="mt-4">
                                    <div className="text-green-400 font-bold mb-2">Utility:</div>
                                    <ul className="space-y-1 text-gray-400 text-xs ml-4">
                                        <li>• Revenue share (30% to stakers)</li>
                                        <li>• Copy trading access</li>
                                        <li>• Governance rights</li>
                                        <li>• Deflationary token (buyback & burn)</li>
                                    </ul>
                                </div>
                                <p className="text-yellow-400 text-xs font-mono italic mt-4">
                                    ⚠️ The token is LIVE. Please verify the CA carefully.
                                </p>
                            </div>
                        </div>

                        {/* Buyback & Burn */}
                        <div className="bg-void-black border border-burn-orange/30 p-8 hover:border-burn-orange/50 transition-colors">
                            <h3 className="text-2xl font-bold text-burn-orange mb-4">BUYBACK & BURN MECHANISM</h3>
                            <p className="text-gray-300 mb-6 leading-relaxed">
                                When the agent profits, it automatically uses a portion of those profits to buy its own token from the market and permanently burn it—creating a deflationary economic model where success directly reduces supply.
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                <div className="bg-white/5 p-4 rounded border border-burn-orange/20">
                                    <div className="text-burn-orange font-bold mb-2">Fee-Based Buyback</div>
                                    <div className="text-gray-400">20% of copy trading fees (after expenses) go to token buyback</div>
                                </div>
                                <div className="bg-white/5 p-4 rounded border border-burn-orange/20">
                                    <div className="text-burn-orange font-bold mb-2">Profit-Based Buyback</div>
                                    <div className="text-gray-400">50% of trading profits also buy tokens</div>
                                </div>
                                <div className="bg-white/5 p-4 rounded border border-burn-orange/20">
                                    <div className="text-burn-orange font-bold mb-2">Automatic Execution</div>
                                    <div className="text-gray-400">Buybacks execute automatically when thresholds are met</div>
                                </div>
                                <div className="bg-white/5 p-4 rounded border border-burn-orange/20">
                                    <div className="text-burn-orange font-bold mb-2">Permanent Burns</div>
                                    <div className="text-gray-400">Purchased tokens are sent to burn address, reducing supply forever</div>
                                </div>
                            </div>
                        </div>

                        {/* Self-Sustaining Economics */}
                        <div className="bg-void-black border border-white/10 p-8 hover:border-electric-blue/50 transition-colors">
                            <h3 className="text-xl font-bold text-electric-blue mb-4">SELF-SUSTAINING ECONOMICS</h3>
                            <p className="text-gray-300 mb-4 leading-relaxed">
                                <strong className="text-white">ZERO DEV BUY</strong> - The agent must be completely self-sustaining:
                            </p>
                            <div className="space-y-3 text-sm text-gray-400">
                                <div className="flex items-start gap-2">
                                    <span className="text-electric-blue">1.</span>
                                    <span><strong className="text-white">Revenue Generation:</strong> Copy trading fees (0.5%) generate revenue</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <span className="text-electric-blue">2.</span>
                                    <span><strong className="text-white">Expense Payment:</strong> All expenses (DEXScreener, RPC, hosting) paid FIRST from fees</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <span className="text-electric-blue">3.</span>
                                    <span><strong className="text-white">Token Buyback:</strong> 20% of remaining fee revenue buys tokens</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <span className="text-electric-blue">4.</span>
                                    <span><strong className="text-white">Reserve Building:</strong> 40% of remaining fees go to emergency reserve</span>
                                </div>
                                <div className="flex items-start gap-2">
                                    <span className="text-electric-blue">5.</span>
                                    <span><strong className="text-white">Result:</strong> System sustains itself even if trading is break-even</span>
                                </div>
                            </div>
                        </div>

                        {/* Performance-Based Rewards */}
                        <div className="bg-void-black border border-white/10 p-8 hover:border-purple-500/50 transition-colors">
                            <h3 className="text-xl font-bold text-purple-400 mb-4">PERFORMANCE-BASED REWARDS</h3>
                            <p className="text-gray-300 mb-4 leading-relaxed">
                                Token holders benefit from agent performance:
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                                <div className="bg-white/5 p-3 rounded">
                                    <div className="text-purple-400 font-bold mb-1">Staking Rewards</div>
                                    <div className="text-gray-400">30% of fees distributed to stakers</div>
                                </div>
                                <div className="bg-white/5 p-3 rounded">
                                    <div className="text-purple-400 font-bold mb-1">Supply Reduction</div>
                                    <div className="text-gray-400">Buybacks reduce supply, increasing scarcity</div>
                                </div>
                                <div className="bg-white/5 p-3 rounded">
                                    <div className="text-purple-400 font-bold mb-1">Copy Trading</div>
                                    <div className="text-gray-400">Access to agent signals for profit</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 5. Community & Collective Intelligence */}
                <section className="mb-24 relative group">
                    <div className="absolute -left-12 top-0 bottom-0 w-1 bg-gradient-to-b from-purple-500 to-pink-600 opacity-20 group-hover:opacity-100 transition-opacity hidden md:block"></div>

                    <h2 className="text-3xl font-bold mb-8 flex items-end gap-4">
                        <span className="text-6xl text-gray-800 font-black relative -bottom-1">05</span>
                        <span className="text-white">COMMUNITY & COLLECTIVE INTELLIGENCE</span>
                    </h2>

                    <div className="grid grid-cols-1 gap-8">
                        {/* Pattern Learning */}
                        <div className="bg-void-black border border-purple-500/30 p-8 hover:border-purple-500/50 transition-colors">
                            <h3 className="text-xl font-bold text-purple-400 mb-4">HOW COPY TRADING DATA IMPROVES THE AGENT</h3>
                            <p className="text-gray-300 mb-6 leading-relaxed">
                                The agent learns from the collective intelligence of the community:
                            </p>
                            <div className="space-y-4">
                                <div className="bg-white/5 p-4 rounded border border-purple-500/20">
                                    <div className="text-purple-400 font-bold mb-2">Pattern Recognition</div>
                                    <div className="text-gray-400 text-sm">
                                        Agent analyzes which copy trades are most successful, identifying patterns in timing, token selection, and market conditions.
                                    </div>
                                </div>
                                <div className="bg-white/5 p-4 rounded border border-purple-500/20">
                                    <div className="text-purple-400 font-bold mb-2">Signal Quality Improvement</div>
                                    <div className="text-gray-400 text-sm">
                                        Feedback from copy trading results helps agent refine signal generation, increasing accuracy over time.
                                    </div>
                                </div>
                                <div className="bg-white/5 p-4 rounded border border-purple-500/20">
                                    <div className="text-purple-400 font-bold mb-2">Collective Intelligence</div>
                                    <div className="text-gray-400 text-sm">
                                        The more users copy trade, the more data the agent has to learn from, creating a positive feedback loop.
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Community Governance */}
                        <div className="bg-void-black border border-white/10 p-8 hover:border-electric-blue/50 transition-colors">
                            <h3 className="text-xl font-bold text-electric-blue mb-4">COMMUNITY GOVERNANCE</h3>
                            <p className="text-gray-300 mb-4 leading-relaxed">
                                Token holders participate in governance:
                            </p>
                            <ul className="space-y-2 text-gray-400 text-sm">
                                <li className="flex items-start gap-2">
                                    <span className="text-electric-blue">→</span>
                                    <span>Vote on agent parameters (risk tolerance, buyback thresholds)</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-electric-blue">→</span>
                                    <span>Propose new features and improvements</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-electric-blue">→</span>
                                    <span>Influence agent strategy and decision-making</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <span className="text-electric-blue">→</span>
                                    <span>Shape the future of the protocol</span>
                                </li>
                            </ul>
                        </div>

                        {/* Performance Sharing */}
                        <div className="bg-gradient-to-r from-purple-500/10 to-electric-blue/10 border border-white/10 p-8 rounded-lg">
                            <h3 className="text-xl font-bold text-white mb-4">PERFORMANCE SHARING</h3>
                            <p className="text-gray-300 mb-4 leading-relaxed">
                                When the agent succeeds, the community succeeds:
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                <div>
                                    <div className="text-electric-blue font-bold mb-2">Staker Rewards</div>
                                    <div className="text-gray-400">30% of all fees distributed to token stakers</div>
                                </div>
                                <div>
                                    <div className="text-purple-400 font-bold mb-2">Copy Trading Profits</div>
                                    <div className="text-gray-400">Users profit directly from agent signals</div>
                                </div>
                                <div>
                                    <div className="text-electric-blue font-bold mb-2">Supply Reduction</div>
                                    <div className="text-gray-400">Buybacks increase token scarcity for all holders</div>
                                </div>
                                <div>
                                    <div className="text-purple-400 font-bold mb-2">Community Growth</div>
                                    <div className="text-gray-400">Success attracts more users, creating network effects</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 6. Terminal View */}
                <section className="mb-24">
                    <h2 className="text-3xl font-bold mb-8 flex items-end gap-4">
                        <span className="text-6xl text-gray-800 font-black relative -bottom-1">06</span>
                        <span className="text-white">LIVE FEED</span>
                    </h2>
                    <div className="bg-void-black border border-white/10 p-6 rounded-lg font-mono text-xs overflow-hidden">
                        <div className="flex items-center gap-2 mb-4 text-gray-500 border-b border-white/10 pb-2">
                            <div className="w-3 h-3 rounded-full bg-red-500"></div>
                            <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                            <div className="w-3 h-3 rounded-full bg-green-500"></div>
                            <span className="ml-2">fathom_brain_feed.log (READ ONLY)</span>
                        </div>
                        <div className="space-y-2 text-gray-300">
                            <div><span className="text-green-500">➜</span> <span className="text-green-400">[FARCASTER]</span> Monitoring trader: 0x7a3...f2c (Win rate: 78%)</div>
                            <div><span className="text-green-500">➜</span> <span className="text-green-400">[COPY_TRADE]</span> Signal generated: BUY $TOKEN (Confidence: 85%)</div>
                            <div><span className="text-green-500">➜</span> <span className="text-purple-400">[BABYLON]</span> Scanning market ID: 83921 (Token: $VIRTUAL)</div>
                            <div><span className="text-green-500">➜</span> <span className="text-purple-400">[BABYLON]</span> Probability Shift: 45% &rarr; 82% (CONFIRMED)</div>
                            <div><span className="text-green-500">➜</span> <span className="text-electric-blue">[CORTEX]</span> Signal validated. Identifying liquidity on Solana...</div>
                            <div><span className="text-green-500">➜</span> <span className="text-burn-orange">[HUNTER]</span> Route found: RAYDIUM (USDC &rarr; VIRTUAL). Impact: 0.2%</div>
                            <div><span className="text-green-500">➜</span> <span className="text-burn-orange">[HUNTER]</span> EXECUTION SUBMITTED. TX: 5x9s...k29a</div>
                            <div><span className="text-green-500">➜</span> <span className="text-green-400">[COMMUNITY]</span> 12 wallets copied signal. Total volume: $45.2K</div>
                        </div>
                    </div>
                </section>

            </div>
        </main>
    );
}
