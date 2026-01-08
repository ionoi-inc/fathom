"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import CopyButton from "@/components/ui/CopyButton";
import StarWarsCrawl from "@/components/StarWarsCrawl";
import { FATHOM_TOKEN_ADDRESS, API_BASE_URL } from "@/lib/constants";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAccount } from 'wagmi';
import { base } from 'wagmi/chains';

export default function Home() {
  const t = useTranslations('HomePage');
  const tCommon = useTranslations('Common');
  const tFooter = useTranslations('Footer');
  const locale = useLocale();
  const [depth, setDepth] = useState(0);

  // Wallet connection for test post button
  const { address, isConnected, chain } = useAccount();
  const isMainnet = chain?.id === 8453 || chain?.id === base.id;
  const [isPosting, setIsPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);
  const [postSuccess, setPostSuccess] = useState<string | null>(null);

  const WHITELISTED_WALLET = '0x8DFBdEEC8c5d4970BB5F481C6ec7f73fa1C65be5';
  const isWhitelisted = address?.toLowerCase() === WHITELISTED_WALLET.toLowerCase();

  const titleRef = useRef(null);
  const titleTextRef = useRef(null);
  const subtitleRef = useRef(null);
  const buttonsRef = useRef(null);
  const valuePropRef = useRef(null);
  const image1Ref = useRef(null);
  const image2Ref = useRef(null);
  const image3Ref = useRef(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
  }, []);

  useEffect(() => {
    let start = 0;
    const end = 10000;
    const duration = 3000;
    const stepTime = 20;

    const timer = setInterval(() => {
      start += (end / (duration / stepTime));
      if (start >= end) {
        setDepth(end);
        clearInterval(timer);
      } else {
        setDepth(Math.floor(start));
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!titleRef.current || !titleTextRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

      tl.fromTo(
        titleTextRef.current,
        { opacity: 0, y: 50, scale: 0.9, filter: "blur(10px)" },
        { opacity: 1, y: 0, scale: 1, filter: "blur(0px)", duration: 1.5, delay: 0.2 }
      )
        .fromTo(
          subtitleRef.current,
          { opacity: 0, letterSpacing: "0px" },
          { opacity: 1, letterSpacing: "2px", duration: 1 },
          "-=1.0"
        );

      if (buttonsRef.current) {
        gsap.fromTo(buttonsRef.current,
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 1, delay: 1 }
        );
      }

    });
    return () => ctx.revert();
  }, []);

  const handleTestPost = async () => {
    if (!isConnected) {
      setPostError('Please connect your wallet first');
      return;
    }

    if (!isMainnet) {
      setPostError('Please connect to Base network');
      return;
    }

    if (!isWhitelisted) {
      setPostError('This wallet is not whitelisted for test posting');
      return;
    }

    setIsPosting(true);
    setPostError(null);
    setPostSuccess(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/farcaster/test-post`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          walletAddress: address,
          text: `🧪 Test cast from Fathom Agent - ${new Date().toLocaleString()}`
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to post cast');
      }

      setPostSuccess(`Cast posted successfully! Hash: ${data.hash}`);
      setTimeout(() => setPostSuccess(null), 10000);
    } catch (error: any) {
      setPostError(error.message || 'Failed to post cast');
      setTimeout(() => setPostError(null), 10000);
    } finally {
      setIsPosting(false);
    }
  };

  return (
    <main className="min-h-screen bg-transparent text-white relative overflow-hidden font-sans">
      {/* Noise overlay removed - file missing */}
      <FloatingHeader />

      {/* Hero Section */}
      <section className="min-h-screen flex flex-col items-center justify-center px-6 py-20 relative z-10">
        <div className="text-center max-w-5xl w-full">
          <div className="mb-4 font-mono text-biolum-cyan text-sm tracking-widest opacity-80">
            CURRENT DEPTH: <span className="text-white font-bold">{depth >= 10000 ? "∞" : depth}</span> FATHOMS
          </div>

          <div ref={titleRef} className="will-change-transform">
            <h1
              ref={titleTextRef}
              className="text-6xl md:text-[9rem] font-bold tracking-tighter mb-8 text-white drop-shadow-[0_0_30px_rgba(0,217,255,0.2)] will-change-[transform,opacity,filter]"
              style={{ willChange: "transform, opacity, filter" }}
            >
              {t('title')}
            </h1>
            <p
              ref={subtitleRef}
              className="text-biolum-cyan text-lg md:text-2xl font-mono mb-16 max-w-3xl mx-auto tracking-widest uppercase text-glow"
            >
              {t('subtitle')}
            </p>
          </div>

          <div
            ref={buttonsRef}
            className="flex flex-col sm:flex-row gap-4 justify-center items-center"
          >
            <Link
              href={`/${locale}/dashboard`}
              className="px-8 py-4 rounded-full bg-biolum-cyan hover:bg-cyan-400 text-deep-ocean font-bold text-lg transition-all hover:scale-105 shadow-[0_0_20px_rgba(0,217,255,0.4)] will-change-transform tracking-wider"
              style={{ willChange: "transform" }}
            >
              {tCommon('enter_terminal')}
            </Link>

            <Link
              href={`/${locale}/docs`}
              className="px-8 py-4 rounded-full border border-biolum-cyan/30 hover:bg-biolum-cyan/10 text-biolum-cyan font-mono text-sm transition-all will-change-transform backdrop-blur-sm"
              style={{ willChange: "transform" }}
            >
              {tCommon('read_protocols')}
            </Link>

            {/* Test Post Button - Only visible to whitelisted wallet */}
            {isConnected && isWhitelisted && (
              <button
                onClick={handleTestPost}
                disabled={isPosting || !isMainnet}
                className="px-8 py-4 rounded-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold text-sm transition-all hover:scale-105 shadow-[0_0_20px_rgba(147,51,234,0.4)] tracking-wider"
              >
                {isPosting ? 'Posting...' : '🧪 Test Farcaster Post'}
              </button>
            )}
          </div>

          {/* Post Status Messages */}
          {postError && (
            <div className="mt-4 px-6 py-3 rounded-lg bg-red-500/20 border border-red-500/50 text-red-400 text-sm font-mono max-w-2xl mx-auto">
              {postError}
            </div>
          )}
          {postSuccess && (
            <div className="mt-4 px-6 py-3 rounded-lg bg-green-500/20 border border-green-500/50 text-green-400 text-sm font-mono max-w-2xl mx-auto break-all">
              {postSuccess}
            </div>
          )}

          {/* Connect Wallet Prompt for Whitelisted User */}
          {!isConnected && (
            <div className="mt-4 text-center">
              <p className="text-purple-400 font-mono text-xs mb-2">
                Connect your wallet to test post
              </p>
            </div>
          )}

          <div className="mt-8 flex flex-col items-center gap-3">
            <p className="text-xs text-biolum-cyan/60 font-mono uppercase tracking-widest">
              {tFooter('contract_address')}
            </p>
            <div className="flex items-center gap-3">
              <CopyButton
                text={FATHOM_TOKEN_ADDRESS}
                address={FATHOM_TOKEN_ADDRESS}
                showAddress={true}
                className="px-6 py-3 text-base glass-panel border-biolum-cyan/30 hover:border-biolum-cyan/80 text-biolum-green"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Value Props Section */}
      <section
        ref={valuePropRef}
        className="min-h-screen flex flex-col items-center justify-center px-6 py-20 relative z-10"
      >
        <div className="max-w-6xl w-full">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4 font-space" dangerouslySetInnerHTML={{ __html: t.raw('get_title') }} />
            <p className="text-gray-400 max-w-2xl mx-auto">{t('return_title')}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
            {/* Revenue Share */}
            <div className="value-card glass-panel p-8 rounded-xl hover:border-biolum-cyan/60 transition-all duration-500 group">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-biolum-cyan/10 flex items-center justify-center group-hover:bg-biolum-cyan/20 transition-colors">
                  <svg className="w-8 h-8 text-biolum-cyan" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-biolum-cyan font-space">{t('rev_share_title')}</h3>
              </div>
              <p className="text-gray-300 mb-4 leading-relaxed font-light" dangerouslySetInnerHTML={{ __html: t.raw('rev_share_desc') }} />
              <div className="space-y-2 text-sm text-gray-400 font-mono">
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('rev_share_1')}</div>
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('rev_share_2')}</div>
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('rev_share_3')}</div>
              </div>
            </div>

            {/* Deflationary Supply */}
            <div className="value-card glass-panel p-8 rounded-xl border-danger-red/30 hover:border-danger-red/60 transition-all duration-500 group">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-danger-red/10 flex items-center justify-center group-hover:bg-danger-red/20 transition-colors">
                  <svg className="w-8 h-8 text-danger-red" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z" />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-danger-red font-space">{t('deflation_title')}</h3>
              </div>
              <p className="text-gray-300 mb-4 leading-relaxed font-light" dangerouslySetInnerHTML={{ __html: t.raw('deflation_desc') }} />
              <div className="space-y-2 text-sm text-gray-400 font-mono">
                <div className="flex items-start gap-2"><span className="text-danger-red">›</span> {t('deflation_1')}</div>
                <div className="flex items-start gap-2"><span className="text-danger-red">›</span> {t('deflation_2')}</div>
                <div className="flex items-start gap-2"><span className="text-danger-red">›</span> {t('deflation_3')}</div>
              </div>
            </div>

            {/* Copy Trading */}
            <div className="value-card glass-panel p-8 rounded-xl border-biolum-green/30 hover:border-biolum-green/60 transition-all duration-500 group">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-biolum-green/10 flex items-center justify-center group-hover:bg-biolum-green/20 transition-colors">
                  <svg className="w-8 h-8 text-biolum-green" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-biolum-green font-space">{t('access_title')}</h3>
              </div>
              <p className="text-gray-300 mb-4 leading-relaxed font-light" dangerouslySetInnerHTML={{ __html: t.raw('access_desc') }} />
              <div className="space-y-2 text-sm text-gray-400 font-mono">
                <div className="flex items-start gap-2"><span className="text-biolum-green">›</span> {t('access_1')}</div>
                <div className="flex items-start gap-2"><span className="text-biolum-green">›</span> {t('access_2')}</div>
                <div className="flex items-start gap-2"><span className="text-biolum-green">›</span> {t('access_3')}</div>
              </div>
            </div>

            {/* Governance */}
            <div className="value-card glass-panel p-8 rounded-xl border-purple-500/30 hover:border-purple-500/60 transition-all duration-500 group">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-purple-500/10 flex items-center justify-center group-hover:bg-purple-500/20 transition-colors">
                  <svg className="w-8 h-8 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-purple-400 font-space">{t('gov_title')}</h3>
              </div>
              <p className="text-gray-300 mb-4 leading-relaxed font-light" dangerouslySetInnerHTML={{ __html: t.raw('gov_desc') }} />
              <div className="space-y-2 text-sm text-gray-400 font-mono">
                <div className="flex items-start gap-2"><span className="text-purple-400">›</span> {t('gov_1')}</div>
                <div className="flex items-start gap-2"><span className="text-purple-400">›</span> {t('gov_2')}</div>
                <div className="flex items-start gap-2"><span className="text-purple-400">›</span> {t('gov_3')}</div>
              </div>
            </div>
          </div>

          {/* Economic Model */}
          <div className="glass-panel p-12 rounded-xl mt-8 text-center border-white/5 bg-void-black/40">
            <h3 className="text-3xl font-bold mb-8 font-space text-white">{t('value_accrues_title')}</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="p-4 border border-white/5 rounded-lg">
                <h4 className="text-xl font-bold text-biolum-cyan mb-2">{t('agent_revenue_title')}</h4>
                <p className="text-sm text-gray-400">{t('agent_revenue_desc')}</p>
              </div>
              <div className="p-4 border border-white/5 rounded-lg relative">
                <div className="absolute -left-4 top-1/2 -translate-y-1/2 hidden md:block text-white opacity-20">→</div>
                <h4 className="text-xl font-bold text-danger-red mb-2">{t('revenue_shared_title')}</h4>
                <p className="text-sm text-gray-400">{t('revenue_shared_desc')}</p>
                <div className="absolute -right-4 top-1/2 -translate-y-1/2 hidden md:block text-white opacity-20">→</div>
              </div>
              <div className="p-4 border border-white/5 rounded-lg">
                <h4 className="text-xl font-bold text-purple-400 mb-2">{t('token_value_title')}</h4>
                <p className="text-sm text-gray-400">{t('token_value_desc')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Star Wars Crawl Sections */}
      <section ref={image1Ref} className="min-h-screen relative z-10 bg-black">
        <StarWarsCrawl
          title="FATHOM"
          text={[
            "In the depths of the digital ocean, autonomous agents navigate the infinite currents of blockchain liquidity.",
            "Fathom is not just a trading system—it is a collective intelligence. A swarm of agents that learn, adapt, and evolve together.",
            "The Architect maintains system integrity, managing risk and governance with precision. The Hunter scans for opportunity, executing trades with speed and efficiency.",
            "Together, they form a dual-persona engine that operates across all chains—Base, Solana, Arbitrum, and beyond.",
            "Token holders don't just invest. They become part of the swarm. Revenue flows back through staking. The supply deflates through buybacks. Value accrues to those who hold.",
            "This is not the future of trading. This is the present. Welcome to Fathom."
          ]}
        />
      </section>

      <section ref={image3Ref} className="min-h-screen flex items-center justify-center px-6 py-20 relative z-10">
        <div className="max-w-6xl w-full">
          <div className="relative w-full h-auto">
            <Image src="/images/babylon-fathom-1.png" alt="Fathom Autonomous Agent" width={1200} height={800} className="w-full h-auto rounded-lg border border-white/10 shadow-2xl" priority={false} />
            <div className="absolute inset-0 bg-gradient-to-t from-void-black via-transparent to-transparent pointer-events-none rounded-lg" />
          </div>
        </div>
      </section>

      {/* Join the Collective Section */}
      <section className="min-h-screen flex flex-col items-center justify-center px-6 py-20 relative z-10 bg-void-black/30">
        <div className="max-w-4xl w-full text-center">
          <h2 className="text-4xl md:text-5xl font-bold mb-6 font-space text-white" dangerouslySetInnerHTML={{ __html: t.raw('invite_title') }} />
          <p className="text-xl text-gray-400 mb-12 max-w-2xl mx-auto leading-relaxed">{t('invite_desc')}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-lg mx-auto">
            <a href="https://discord.gg/RV37Hqxp" target="_blank" rel="noopener noreferrer" className="group glass-panel p-6 rounded-xl flex items-center justify-center gap-4 hover:bg-white/5 transition-all duration-300 hover:scale-[1.02] border-indigo-500/30">
              <div className="w-12 h-12 bg-indigo-500/10 rounded-full flex items-center justify-center group-hover:bg-indigo-500/20 transition-colors">
                <svg width="28" height="28" viewBox="0 0 127.14 96.36" fill="currentColor" xmlns="http://www.w3.org/2000/svg" className="text-indigo-400">
                  <path d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.11,77.11,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.89,105.89,0,0,0,126.6,80.22c1.24-23.28-5.83-49.05-18.9-72.15ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.25,60,73.25,53s5-12.74,11.44-12.74S96.23,46,96.12,53,91.08,65.69,84.69,65.69Z" />
                </svg>
              </div>
              <span className="text-xl font-bold text-white tracking-wide">{t('social_discord')}</span>
            </a>

            <a href="https://x.com/_fathom_abyss_" target="_blank" rel="noopener noreferrer" className="group glass-panel p-6 rounded-xl flex items-center justify-center gap-4 hover:bg-white/5 transition-all duration-300 hover:scale-[1.02] border-white/10">
              <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center group-hover:bg-white/10 transition-colors">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" className="text-white">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </div>
              <span className="text-xl font-bold text-white tracking-wide">{t('social_x')}</span>
            </a>
          </div>
        </div>
      </section>

      <section className="min-h-screen flex flex-col items-center justify-center px-6 py-20 relative z-10">
        <div className="text-center max-w-4xl w-full">
          <h2 className="text-4xl md:text-6xl font-bold mb-8 text-white">
            Ready to <span className="text-electric-blue">Enter</span> Fathom?
          </h2>
          <p className="text-xl text-gray-400 mb-12 max-w-2xl mx-auto">{t('ready_desc')}</p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Link href={`/${locale}/dashboard`} className="px-8 py-4 rounded-full bg-electric-blue hover:bg-blue-600 text-black font-bold text-lg transition-all hover:scale-105 shadow-[0_0_20px_rgba(0,243,255,0.4)]">
              {t('enter_terminal')}
            </Link>
            <Link href={`/${locale}/docs`} className="px-8 py-4 rounded-full border border-white/20 hover:bg-white/10 text-white font-mono text-sm transition-all">
              {t('read_protocols')}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
