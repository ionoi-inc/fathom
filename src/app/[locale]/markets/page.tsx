'use client';

import { useState } from 'react';
import FloatingHeader from '@/components/layout/FloatingHeader';
import { useTranslations } from 'next-intl';
import { useAccount, useReadContract } from 'wagmi';
import { formatUnits, erc20Abi } from 'viem';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { FATHOM_TOKEN_ADDRESS } from '@/lib/constants';
import { base } from 'wagmi/chains';
import { useNFTOwnership } from '@/hooks/useNFTOwnership';
import BettingModal from '@/components/markets/BettingModal';

// Mock market data type
interface Market {
    id: string;
    title: string;
    category: string;
    endsIn: string;
    yesPercent: number;
    noPercent: number;
    volume: string;
}

export default function MarketsPage() {
    const { address, isConnected, chain } = useAccount();
    const { ownsNFT, canAccess, blockReason } = useNFTOwnership();
    const [selectedMarket, setSelectedMarket] = useState<Market | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // Check if chain is defined and matches Base mainnet (8453)
    const isMainnet = chain ? (chain.id === 8453 || chain.id === base.id) : false;
    const isWrongChain = chain && chain.id !== 8453 && chain.id !== base.id;

    // Read FTHM balance
    const { data: fthomBalance } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: address ? [address] : undefined,
        query: { enabled: !!address && isMainnet }
    });

    const handleMarketClick = (market: Market) => {
        setSelectedMarket(market);
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setSelectedMarket(null);
    };

    // Mock markets data
    const markets: Market[] = [
        {
            id: '1',
            title: 'Will there be more or less than 20 founders by the end of the hackathon?',
            category: 'CRYPTO',
            endsIn: '24h',
            yesPercent: 65,
            noPercent: 35,
            volume: '$125k'
        },
        {
            id: '2',
            title: 'Will the highest runner reach over 1 million by the end of the hackathon?',
            category: 'TECH',
            endsIn: '48h',
            yesPercent: 42,
            noPercent: 58,
            volume: '$50k'
        }
    ];

    return (
        <main className="min-h-screen bg-void-black text-white font-mono selection:bg-purple-500 selection:text-black">
            <FloatingHeader />

            <div className="max-w-7xl mx-auto pt-32 px-6 pb-32">

                {/* Header Section */}
                <div className="mb-16 border-b border-white/10 pb-10 text-center md:text-left">
                    <div className="text-xs text-electric-blue mb-4 tracking-[0.2em] font-bold">ALPHA_TEST_NET</div>
                    <h1 className="text-5xl md:text-7xl font-bold mb-6 tracking-tighter text-white">
                        PREDICTION <span className="text-electric-blue">MARKET</span>
                    </h1>
                    <p className="text-xl text-gray-400 font-light max-w-3xl leading-relaxed">
                        Participate in high-stakes prediction markets powered by Fathom intelligence.
                        Test your conviction against the swarm.
                    </p>
                </div>

                {/* Wallet Status Section */}
                <div className="mb-12">
                    {!isConnected ? (
                        <div className="bg-white/5 border border-white/10 rounded-xl p-6 text-center">
                            <p className="text-gray-400 mb-4">Connect your wallet to access prediction markets</p>
                            <div className="flex justify-center">
                                <ConnectButton />
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* FTHM Balance Card */}
                            <div className="bg-electric-blue/10 border border-electric-blue/20 rounded-xl p-6">
                                <div className="text-xs text-gray-400 mb-2">Your FATHOM Balance</div>
                                <div className="text-3xl font-bold text-electric-blue mb-1">
                                    {fthomBalance !== undefined
                                        ? Number(formatUnits(fthomBalance as bigint || BigInt(0), 18)).toLocaleString(undefined, { maximumFractionDigits: 2 })
                                        : 'Loading...'} FATHOM
                                </div>
                                {isWrongChain && (
                                    <div className="mt-2 text-xs text-yellow-400">
                                        ⚠️ Switch to Base Mainnet
                                    </div>
                                )}
                            </div>

                            {/* NFT Ownership Card */}
                            <div className={`border rounded-xl p-6 ${
                                ownsNFT
                                    ? 'bg-green-500/10 border-green-500/20'
                                    : 'bg-orange-500/10 border-orange-500/20'
                            }`}>
                                <div className="text-xs text-gray-400 mb-2">NFT Access Status</div>
                                <div className={`text-xl font-bold mb-1 ${ownsNFT ? 'text-green-400' : 'text-orange-400'}`}>
                                    {ownsNFT ? '✓ NFT Holder' : '⚠️ NFT Required'}
                                </div>
                                {!ownsNFT && (
                                    <a
                                        href="/mint"
                                        className="text-xs text-electric-blue hover:underline inline-block mt-2"
                                    >
                                        Mint NFT to access betting →
                                    </a>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Content Area */}
                <div className="min-h-[50vh] flex flex-col relative">

                    {/* Background Grid FX */}
                    <div className="absolute inset-0 grid grid-cols-[repeat(auto-fill,minmax(50px,1fr))] grid-rows-[repeat(auto-fill,minmax(50px,1fr))] opacity-[0.03] pointer-events-none">
                        {Array.from({ length: 100 }).map((_, i) => (
                            <div key={i} className="border border-white"></div>
                        ))}
                    </div>

                    <div className="w-full animate-in fade-in slide-in-from-bottom-8 duration-700">
                        {/* Market Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {markets.map((market) => (
                                <div
                                    key={market.id}
                                    onClick={() => handleMarketClick(market)}
                                    className="bg-white/5 border border-white/10 rounded-xl p-6 transition-colors group relative overflow-hidden hover:border-electric-blue/50 cursor-pointer"
                                >
                                    <div className="absolute top-0 right-0 p-3 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <span className="text-xs font-mono text-electric-blue">
                                            {canAccess ? 'CLICK TO TRADE' : 'NFT REQUIRED'}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-start mb-4">
                                        <span className={`text-xs font-bold px-2 py-1 rounded ${
                                            market.category === 'CRYPTO'
                                                ? 'bg-purple-500/20 text-purple-300'
                                                : 'bg-blue-500/20 text-blue-300'
                                        }`}>{market.category}</span>
                                        <span className="text-xs text-gray-500">Ends in {market.endsIn}</span>
                                    </div>
                                    <h3 className="text-lg font-bold mb-2 group-hover:text-electric-blue transition-colors">
                                        {market.title}
                                    </h3>
                                    <div className="h-2 bg-black/50 rounded-full overflow-hidden mb-4 flex">
                                        <div className="bg-green-500" style={{ width: `${market.yesPercent}%` }}></div>
                                        <div className="bg-red-500" style={{ width: `${market.noPercent}%` }}></div>
                                    </div>
                                    <div className="flex justify-between text-xs font-mono">
                                        <span className="text-green-400">YES {market.yesPercent}%</span>
                                        <span className="text-red-400">NO {market.noPercent}%</span>
                                    </div>
                                    <div className="mt-4 pt-4 border-t border-white/5 flex justify-between items-center text-xs text-gray-500">
                                        <span>Vol: {market.volume}</span>
                                        <span className="flex items-center gap-2">
                                            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                                            Live
                                        </span>
                                    </div>
                                </div>
                            ))}

                            {/* Coming Soon Card */}
                            <div className="bg-white/5 border border-white/10 border-dashed rounded-xl p-6 flex flex-col items-center justify-center text-center opacity-50">
                                <div className="text-4xl mb-2">➕</div>
                                <div className="font-bold">More Markets Loading</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Betting Modal */}
            <BettingModal
                market={selectedMarket}
                isOpen={isModalOpen}
                onClose={closeModal}
            />
        </main>
    );
}
