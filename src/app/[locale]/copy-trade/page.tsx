"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import AgentTabs from "@/components/agents/AgentTabs";
import { useTranslations } from 'next-intl';
import { useState, useEffect } from "react";
import { useCopyTrading, CopyTarget } from "@/hooks/useCopyTrading";
import DualPersonaChat from "@/components/chat/DualPersonaChat";
import { useWallet, useConnection } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL } from "@solana/web3.js";
import { useAccount, useReadContract } from 'wagmi';
import { formatUnits, erc20Abi } from 'viem';
import { base } from 'wagmi/chains';
import AgentWallets from "@/components/wallets/AgentWallets";
import { FATHOM_TOKEN_ADDRESS } from "@/lib/constants";
import { useNFTOwnership } from "@/hooks/useNFTOwnership";
import { useStakingEVM } from "@/hooks/useStakingEVM";
import Link from "next/link";

export default function CopyTradePage() {
    const t = useTranslations('HomePage');
    const {
        targets,
        walletCache,
        isLoading,
        lookupUser,
        addTarget,
        removeTarget,
        toggleTarget,
        toggleWalletVisibility,
        resetStrategies
    } = useCopyTrading();

    // Wallet Connection (Solana)
    const { connected: solConnected, publicKey } = useWallet();
    const { connection } = useConnection();
    const [solBalance, setSolBalance] = useState<number>(0);
    const [balanceLoading, setBalanceLoading] = useState(false);

    // Wallet Connection (Base/EVM)
    const { address: evmAddress, isConnected: evmConnected, chain } = useAccount();
    const isMainnet = chain?.id === 8453 || chain?.id === base.id;

    // Check NFT ownership
    const { ownsNFT, canAccess: canAccessNFT } = useNFTOwnership();

    // Check FATHOM token balance (wallet)
    const { data: fthomBalance, isLoading: tokenBalanceLoading } = useReadContract({
        address: FATHOM_TOKEN_ADDRESS as `0x${string}`,
        abi: erc20Abi,
        functionName: 'balanceOf',
        args: evmAddress ? [evmAddress] : undefined,
        query: { enabled: !!evmAddress && isMainnet }
    });

    // Check FATHOM staked tokens
    const { totalStaked, isLoading: stakingLoading } = useStakingEVM();
    const stakedAmount = totalStaked ? Number(totalStaked) : 0;

    // Fetch SOL Balance
    useEffect(() => {
        if (solConnected && publicKey) {
            setBalanceLoading(true);
            connection.getBalance(publicKey).then((lamports) => {
                setSolBalance(lamports / LAMPORTS_PER_SOL);
                setBalanceLoading(false);
            }).catch(e => {
                console.error("Failed to fetch SOL balance", e);
                setBalanceLoading(false);
            });
        }
    }, [solConnected, publicKey, connection]);

    // Token gating: Require 50 Million FATHOM tokens (wallet + staked) AND NFT
    const REQUIRED_FTHM = 50_000_000; // 50 Million tokens
    const fthomWalletBalance = fthomBalance ? Number(formatUnits(fthomBalance as bigint, 18)) : 0;
    const fthomTotalBalance = fthomWalletBalance + stakedAmount; // Wallet + Staked
    const hasRequiredTokens = fthomTotalBalance >= REQUIRED_FTHM && ownsNFT;
    const connected = solConnected || evmConnected;

    // Form State
    const [address, setAddress] = useState("");
    const [label, setLabel] = useState("");
    const [allocation, setAllocation] = useState("");
    const [isResolving, setIsResolving] = useState(false);
    const [tokenGateError, setTokenGateError] = useState<string | null>(null);

    // Derived Chain for Form
    const detectedChain = address.startsWith("0x") ? "BASE" : (address.length > 30 ? "SOL" : null);

    const [discoveryResult, setDiscoveryResult] = useState<{
        username: string;
        pfpUrl?: string;
        addresses: { address: string; chain: 'SOL' | 'BASE' }[];
    } | null>(null);
    const [selectedDiscovery, setSelectedDiscovery] = useState<Set<string>>(new Set());



    const handleScan = async () => {
        if (!address) return;
        setIsResolving(true);
        setTokenGateError(null);

        // Direct addresses are not supported in user-centric model
        // User must provide a username/FID to lookup
        if (address.startsWith('0x') || address.length > 30) {
            setTokenGateError('Please enter a username or FID to add a user. Direct wallet addresses are not supported.');
            setIsResolving(false);
            return;
        }

        // Token gating for username lookup - requires 50M FTHM tokens AND NFT
        if (!connected) {
            setTokenGateError('Please connect your Base wallet to lookup usernames');
            setIsResolving(false);
            return;
        }

        if (!evmConnected || !isMainnet) {
            setTokenGateError('Please connect your Base wallet (EVM) to access this feature');
            setIsResolving(false);
            return;
        }

        if (tokenBalanceLoading || balanceLoading || stakingLoading) {
            setTokenGateError('Checking token balance, staking, and NFT ownership...');
            setIsResolving(false);
            return;
        }

        if (!hasRequiredTokens) {
            const requiredFTHM = (REQUIRED_FTHM / 1_000_000).toFixed(0);
            let errorMsg = '';

            if (!ownsNFT && fthomTotalBalance < REQUIRED_FTHM) {
                const needed = REQUIRED_FTHM - fthomTotalBalance;
                const neededM = (needed / 1_000_000).toFixed(2);
                const walletM = (fthomWalletBalance / 1_000_000).toFixed(2);
                const stakedM = (stakedAmount / 1_000_000).toFixed(2);
                const totalM = (fthomTotalBalance / 1_000_000).toFixed(2);
                errorMsg = `🔒 Access Locked: To add users, you need:\n\n• Fathom NFT (you don't have one)\n• ${requiredFTHM}M FATHOM tokens (wallet: ${walletM}M + staked: ${stakedM}M = ${totalM}M total, need ${neededM}M more)\n\nVisit the MINT page to get your NFT and acquire tokens.`;
            } else if (!ownsNFT) {
                const totalM = (fthomTotalBalance / 1_000_000).toFixed(2);
                errorMsg = `🔒 Access Locked: You have ${totalM}M FATHOM tokens (wallet + staked) but need a Fathom NFT.\n\nVisit the MINT page to mint your NFT.`;
            } else if (fthomTotalBalance < REQUIRED_FTHM) {
                const needed = REQUIRED_FTHM - fthomTotalBalance;
                const neededM = (needed / 1_000_000).toFixed(2);
                const walletM = (fthomWalletBalance / 1_000_000).toFixed(2);
                const stakedM = (stakedAmount / 1_000_000).toFixed(2);
                const totalM = (fthomTotalBalance / 1_000_000).toFixed(2);
                errorMsg = `🔒 Access Locked: You have ${totalM}M FATHOM (wallet: ${walletM}M + staked: ${stakedM}M) but need ${requiredFTHM}M total.\n\nYou need ${neededM}M more FATHOM tokens to add users.`;
            } else {
                errorMsg = `🔒 Access Locked: You must hold a Fathom NFT AND ${requiredFTHM}M FATHOM tokens to add users.`;
            }

            setTokenGateError(errorMsg);
            setIsResolving(false);
            return;
        }

        // Otherwise lookup (user has required tokens)
        const data = await lookupUser(address);
        setIsResolving(false);

        if (data) {
            const addresses: { address: string; chain: 'SOL' | 'BASE' }[] = [];

            // Add custody address
            if (data.custody_address) {
                addresses.push({
                    address: data.custody_address,
                    chain: data.custody_address.startsWith('0x') ? 'BASE' : 'SOL'
                });
            }

            // Add verifications
            if (data.verifications) {
                data.verifications.forEach((ver: string) => {
                    if (ver !== data.custody_address) { // Dedup
                        addresses.push({
                            address: ver,
                            chain: ver.startsWith('0x') ? 'BASE' : 'SOL'
                        });
                    }
                });
            }

            setDiscoveryResult({
                username: data.username,
                pfpUrl: data.pfp_url,
                addresses
            });
            // Select all by default
            setSelectedDiscovery(new Set(addresses.map(a => a.address)));
        } else {
            // Lookup failed - still add the user (might be a FID or username not in Neynar)
            await addTarget(address, label || address, allocation ? parseFloat(allocation) : undefined);
            setAddress('');
            setLabel('');
            setAllocation('');
        }
    };

    const confirmDiscovery = async () => {
        if (!discoveryResult) return;

        // Add the user (not individual wallets - wallets are auto-discovered)
        await addTarget(
            discoveryResult.username,
            label || discoveryResult.username,
            allocation ? parseFloat(allocation) : undefined,
            discoveryResult.pfpUrl
        );

        setDiscoveryResult(null);
        setAddress('');
        setLabel('');
        setAllocation('');
        setSelectedDiscovery(new Set());
    };

    return (
        <main className="min-h-screen bg-void-black text-white selection:bg-electric-blue selection:text-black font-sans overflow-x-hidden relative">
            <div className="fixed inset-0 z-0 pointer-events-none">
                <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10" />
                <div className="absolute top-0 right-0 w-[50%] h-[50%] bg-purple-900/10 rounded-full blur-[150px]" />
            </div>

            <FloatingHeader />

            <div className="relative z-10 pt-24 px-6 w-full max-w-[1800px] mx-auto flex flex-col gap-8">
                {/* Tab Navigation */}
                <AgentTabs />

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-[calc(100vh-140px)]">

                    {/* Left Panel: Copy Trade Controls (7 cols) */}
                    <div className="lg:col-span-7 flex flex-col gap-6 overflow-y-auto pr-2 custom-scrollbar">
                        {/* Header */}
                        <div className="flex flex-col md:flex-row justify-between items-end gap-4 border-b border-white/10 pb-6 shrink-0">
                            <div>
                                <h1 className="text-4xl md:text-5xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-electric-blue to-white mb-2">
                                    COPY TRADE
                                </h1>
                                <p className="text-gray-400 font-mono text-sm">
                                    SISTER SYSTEM // SOLANA + BASE
                                </p>
                            </div>
                        </div>

                        {/* Agent Wallets */}
                        <div className="shrink-0">
                            <AgentWallets />
                        </div>


                        {/* Input Area */}
                        <div className="bg-[#0A0A0A] border border-white/5 rounded-xl p-6 mb-8 relative">
                            <div className="flex justify-between items-center mb-4 relative z-10">
                                <h2 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-gray-500">
                                    + NEW TARGET
                                </h2>
                                <button
                                    onClick={resetStrategies}
                                    className="text-[10px] font-mono text-gray-600 hover:text-red-500 flex items-center gap-1 transition-colors uppercase tracking-widest"
                                    title="Clear local cache and re-sync from brain"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" /><path d="M16 16h5v5" /></svg>
                                    RESYNC SYSTEM
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 relative z-10">
                                <div className="md:col-span-5">
                                    <label className="block text-xs font-mono text-gray-500 mb-2">TARGET ADDRESS</label>
                                    <div className="relative">
                                        <input
                                            value={address}
                                            onChange={(e) => setAddress(e.target.value)}
                                            className="w-full bg-white/5 border border-white/10 rounded p-3 pl-3 pr-16 font-mono text-white text-sm focus:border-electric-blue outline-none transition-colors"
                                            placeholder="Address (0x...) OR Username"
                                        />
                                        {detectedChain && (
                                            <div className={`absolute right-2 top-2 px-2 py-1 rounded text-[10px] font-bold ${detectedChain === 'BASE' ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400'}`}>
                                                {detectedChain}
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div className="md:col-span-3">
                                    <label className="block text-xs font-mono text-gray-500 mb-2">LABEL (OPTIONAL)</label>
                                    <input
                                        value={label}
                                        onChange={(e) => setLabel(e.target.value)}
                                        className="w-full bg-white/5 border border-white/10 rounded p-3 font-mono text-white text-sm focus:border-electric-blue outline-none transition-colors"
                                        placeholder="e.g. Whale 1"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-mono text-gray-500 mb-2">MAX ALLOCATION (OPTIONAL)</label>
                                    <input
                                        type="number"
                                        value={allocation}
                                        onChange={(e) => setAllocation(e.target.value)}
                                        className="w-full bg-white/5 border border-white/10 rounded p-3 font-mono text-white text-sm focus:border-electric-blue outline-none transition-colors"
                                        placeholder="Leave empty to Watch"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    {!discoveryResult ? (
                                        <button
                                            onClick={handleScan}
                                            disabled={!address || isResolving}
                                            className="w-full py-3 bg-electric-blue text-black font-bold rounded font-mono text-xs hover:bg-cyan-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                        >
                                            {isResolving ? 'SCANNING...' : 'SCAN TARGET'}
                                        </button>
                                    ) : (
                                        <button
                                            onClick={confirmDiscovery}
                                            className="w-full py-3 bg-green-500 text-black font-bold rounded font-mono text-xs hover:bg-green-400 transition-colors animate-pulse"
                                        >
                                            TRACK SELECTED ({selectedDiscovery.size})
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Token Gate Error */}
                            {tokenGateError && (
                                <div className="mt-4 p-4 bg-red-500/10 border border-red-500/30 rounded-lg">
                                    <p className="text-red-400 text-sm font-mono whitespace-pre-line">{tokenGateError}</p>
                                    <Link
                                        href="/mint"
                                        className="mt-3 inline-block px-4 py-2 bg-electric-blue/20 text-electric-blue border border-electric-blue/50 rounded-lg font-mono text-xs hover:bg-electric-blue/30 transition-colors"
                                    >
                                        GO TO MINT PAGE →
                                    </Link>
                                </div>
                            )}

                            {/* Discovery Panel */}
                            {discoveryResult && (
                                <div className="mt-4 border-t border-white/10 pt-4 animate-in fade-in slide-in-from-top-2">
                                    <div className="flex items-center gap-3 mb-3">
                                        {discoveryResult.pfpUrl && (
                                            <img src={discoveryResult.pfpUrl} className="w-8 h-8 rounded-full border border-white/20" />
                                        )}
                                        <div className="text-sm font-bold text-white">
                                            Found <span className="text-electric-blue">{discoveryResult.addresses.length}</span> wallets for @{discoveryResult.username}
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto custom-scrollbar p-1">
                                        {discoveryResult.addresses.map((addr) => (
                                            <div
                                                key={addr.address}
                                                onClick={() => {
                                                    const newSet = new Set(selectedDiscovery);
                                                    if (newSet.has(addr.address)) newSet.delete(addr.address);
                                                    else newSet.add(addr.address);
                                                    setSelectedDiscovery(newSet);
                                                }}
                                                className={`p-3 rounded border cursor-pointer transition-all flex items-center gap-3 ${selectedDiscovery.has(addr.address) ? 'bg-electric-blue/10 border-electric-blue/50' : 'bg-black/40 border-white/5 hover:border-white/20'}`}
                                            >
                                                <div className={`w-4 h-4 rounded border flex items-center justify-center ${selectedDiscovery.has(addr.address) ? 'bg-electric-blue border-electric-blue' : 'border-gray-600'}`}>
                                                    {selectedDiscovery.has(addr.address) && <div className="w-2 h-2 bg-black rounded-sm" />}
                                                </div>
                                                <div className="flex-1 overflow-hidden">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`text-[10px] font-bold px-1.5 rounded ${addr.chain === 'BASE' ? 'bg-blue-500/20 text-blue-400' : 'bg-purple-500/20 text-purple-400'}`}>
                                                            {addr.chain}
                                                        </span>
                                                        <span className="font-mono text-xs text-gray-300 truncate">{addr.address}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Active Users (User-Centric Model) */}
                        <div className="flex flex-col gap-6 pb-20">
                            {targets.length > 0 ? (
                                targets.map((target) => {
                                    const wallets = walletCache[target.username] || [];
                                    const visibleWallets = wallets.filter(w => !w.hidden);
                                    const solWallets = visibleWallets.filter(w => w.chain === 'SOL');
                                    const evmWallets = visibleWallets.filter(w => w.chain === 'BASE');

                                    return (
                                        <div key={target.id} className="bg-[#0A0A0A] border border-white/10 rounded-xl p-6 relative overflow-hidden group hover:border-white/20 transition-all">
                                            {/* User Header */}
                                            <div className="flex items-center justify-between mb-6 relative z-10">
                                                <div className="flex items-center gap-4">
                                                    {target.pfpUrl ? (
                                                        <img src={target.pfpUrl} alt={target.label} className="w-14 h-14 rounded-full border-2 border-electric-blue/20" />
                                                    ) : (
                                                        <div className="w-14 h-14 rounded-full bg-electric-blue/10 border-2 border-electric-blue/20 flex items-center justify-center text-2xl">
                                                            👤
                                                        </div>
                                                    )}
                                                    <div>
                                                        <h3 className="text-xl font-bold text-white tracking-tight">{target.label}</h3>
                                                        <div className="flex items-center gap-2 mt-1">
                                                            <span className="text-xs font-mono text-gray-500 bg-white/5 px-2 py-0.5 rounded">
                                                                @{target.username}
                                                            </span>
                                                            <span className="text-xs font-mono text-gray-500 bg-white/5 px-2 py-0.5 rounded">
                                                                {visibleWallets.length} WALLETS
                                                            </span>
                                                            {solWallets.length > 0 && <span className="text-[10px] font-bold text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded">SOL</span>}
                                                            {evmWallets.length > 0 && <span className="text-[10px] font-bold text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">BASE</span>}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {wallets[0]?.address && (
                                                        <Link
                                                            href={`/copy-trade/curators?wallet=${wallets[0].address}`}
                                                            className="px-3 py-1.5 rounded text-[10px] font-bold tracking-wider uppercase bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-colors border border-white/10 mr-2"
                                                        >
                                                            Profile
                                                        </Link>
                                                    )}
                                                    <button
                                                        onClick={() => toggleTarget(target.id)}
                                                        className={`px-4 py-2 rounded text-xs font-bold tracking-wider uppercase transition-colors ${target.active ? 'bg-green-500/10 text-green-400 border border-green-500/20 hover:bg-green-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20'}`}
                                                    >
                                                        {target.active ? 'ACTIVE' : 'PAUSED'}
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            if (confirm(`Remove user @${target.username}? This will stop tracking all their wallets.`)) {
                                                                removeTarget(target.id);
                                                            }
                                                        }}
                                                        className="p-2 text-gray-600 hover:text-red-500 transition-colors"
                                                        title="Remove User"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Wallets List */}
                                            {visibleWallets.length > 0 ? (
                                                <div className="grid grid-cols-1 gap-4 relative z-10">
                                                    {/* SOLANA WALLETS */}
                                                    {solWallets.length > 0 && (
                                                        <div className="space-y-2">
                                                            <h4 className="text-xs font-bold text-purple-400/70 font-mono mb-2 uppercase tracking-wider">Solana Network</h4>
                                                            {solWallets.map((wallet) => (
                                                                <div key={wallet.address} className="flex items-center justify-between p-3 bg-white/5 rounded border border-white/5 hover:border-purple-500/30 transition-colors">
                                                                    <div className="flex items-center gap-3 overflow-hidden">
                                                                        <div className="w-1 h-8 bg-purple-500 rounded-full shrink-0" />
                                                                        <div className="flex flex-col min-w-0">
                                                                            <span className="font-mono text-xs text-gray-300 truncate">{wallet.address}</span>
                                                                            <span className="text-[10px] text-gray-600 font-mono">
                                                                                {target.maxAllocation ? `MAX: ${target.maxAllocation} SOL` : 'WATCH ONLY'}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                    <button
                                                                        onClick={() => toggleWalletVisibility(target.username, wallet.address)}
                                                                        className="p-2 text-gray-600 hover:text-yellow-500 transition-colors"
                                                                        title="Hide Wallet"
                                                                    >
                                                                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                                                                    </button>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}

                                                    {/* SEPARATOR if both exist */}
                                                    {solWallets.length > 0 && evmWallets.length > 0 && (
                                                        <div className="h-px bg-white/5 my-2" />
                                                    )}

                                                    {/* BASE WALLETS */}
                                                    {evmWallets.length > 0 && (
                                                        <div className="space-y-2">
                                                            <h4 className="text-xs font-bold text-blue-400/70 font-mono mb-2 uppercase tracking-wider">Base Network (EVM)</h4>
                                                            {evmWallets.map((wallet) => (
                                                                <div key={wallet.address} className="flex items-center justify-between p-3 bg-white/5 rounded border border-white/5 hover:border-blue-500/30 transition-colors">
                                                                    <div className="flex items-center gap-3 overflow-hidden">
                                                                        <div className="w-1 h-8 bg-blue-500 rounded-full shrink-0" />
                                                                        <div className="flex flex-col min-w-0">
                                                                            <span className="font-mono text-xs text-gray-300 truncate">{wallet.address}</span>
                                                                            <span className="text-[10px] text-gray-600 font-mono">
                                                                                {target.maxAllocation ? `MAX: ${target.maxAllocation} ETH` : 'WATCH ONLY'}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                    <button
                                                                        onClick={() => toggleWalletVisibility(target.username, wallet.address)}
                                                                        className="p-2 text-gray-600 hover:text-yellow-500 transition-colors"
                                                                        title="Hide Wallet"
                                                                    >
                                                                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
                                                                    </button>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="text-center py-8 text-gray-500 text-sm">
                                                    {wallets.length > 0 ? 'All wallets hidden' : 'No wallets discovered yet'}
                                                </div>
                                            )}

                                            {/* Background Decoration */}
                                            <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-white/5 to-transparent rounded-full blur-3xl -z-0 pointer-events-none opacity-20" />
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="py-20 text-center border border-dashed border-white/10 rounded-xl bg-white/5">
                                    <p className="text-gray-500 text-sm font-mono tracking-widest uppercase">No Active Users</p>
                                    <p className="text-gray-700 text-xs mt-2">Add a user to begin tracking</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Panel: Agent Chat (5 cols) */}
                    <div className="hidden lg:flex lg:col-span-5 flex-col gap-6 h-full pb-20 overflow-y-auto pr-2 custom-scrollbar">
                        {/* Agent Chat */}
                        <div className="flex-1 min-h-0">
                            <DualPersonaChat />
                        </div>
                    </div>

                </div>
            </div>
        </main>
    );
}
