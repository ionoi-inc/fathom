"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import StarWarsCrawl from "@/components/StarWarsCrawl";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useMemo } from "react";

const CanvasBackground = ({ scrollPercent }: { scrollPercent: number }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particles = useMemo(() =>
    Array.from({ length: 150 }, () => ({
      baseX: Math.random() * 2000,
      baseY: Math.random() * 2000,
      size: Math.random() * 2 + 0.5,
      speedY: -(Math.random() * 0.8 + 0.4), // Constant upward drift
      wobbleSpeed: Math.random() * 0.02 + 0.01,
      wobbleAmount: Math.random() * 5 + 2,
      wobbleOffset: Math.random() * Math.PI * 2,
      density: Math.random() * 30 + 1,
      color: Math.random() > 0.5 ? '#00d9ff' : '#ffffff'
    })), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let frames = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    window.addEventListener('resize', resize);
    resize();

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      frames++;

      // Draw background ocean gradient
      const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
      gradient.addColorStop(0, '#000000');
      gradient.addColorStop(1, `rgba(0, 32, 64, ${0.1 + scrollPercent * 0.3})`);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      particles.forEach((p, i) => {
        // Upward Drift
        p.baseY += p.speedY;
        if (p.baseY < -50) p.baseY = canvas.height + 50;
        if (p.baseY > canvas.height + 50) p.baseY = -50;

        // Apply parallax based on scroll
        const scrollOffset = scrollPercent * 1000 * (p.density / 20);

        // Continuous Y coordinate with smooth wrapping
        let y = (p.baseY + scrollOffset) % canvas.height;
        if (y < 0) y += canvas.height;

        // Horizontal Wandering Logic
        const wobble = Math.sin(frames * p.wobbleSpeed + p.wobbleOffset) * p.wobbleAmount;
        const x = (p.baseX + wobble) % canvas.width;

        // SEAMLESS TILING: Draw the particle and its clones for wrap-around
        const drawParticle = (yPos: number) => {
          // Edge Fade: Alpha gradient at the top and bottom
          const edgeDistance = 150;
          let edgeAlpha = 1;
          if (yPos < edgeDistance) edgeAlpha = yPos / edgeDistance;
          else if (yPos > canvas.height - edgeDistance) edgeAlpha = (canvas.height - yPos) / edgeDistance;

          if (edgeAlpha <= 0) return;

          ctx.fillStyle = p.color;
          ctx.globalAlpha = Math.max(0, (0.05 + (p.density / 40)) * edgeAlpha);
          ctx.beginPath();
          ctx.arc(x, yPos, p.size, 0, Math.PI * 2);
          ctx.fill();
        };

        drawParticle(y);
        drawParticle(y - canvas.height);
        drawParticle(y + canvas.height);

        // Light rays/beams - refined with pulsing, swaying, and shape-shifting
        if (i < 5) {
          const rayEdgeAlpha = Math.min(1, scrollPercent * 5);
          const rayPulse = Math.sin(frames * 0.01 + i) * 0.005 + 0.015;
          const raySway = Math.sin(frames * 0.005 + i) * 50;
          const rayWidthPulse = Math.sin(frames * 0.008 + i) * 50 + 150;

          ctx.strokeStyle = '#00d9ff';
          ctx.globalAlpha = rayPulse * rayEdgeAlpha;
          ctx.lineWidth = rayWidthPulse;
          ctx.beginPath();
          ctx.moveTo(x - 300 + raySway, 0);
          ctx.lineTo(x + 300 - raySway, canvas.height);
          ctx.stroke();
        }
      });


      animationFrameId = requestAnimationFrame(animate);
    };


    animate();
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, [particles, scrollPercent]);

  return <canvas ref={canvasRef} className="fixed inset-0 z-0 pointer-events-none" />;
};


export default function Home() {
  const t = useTranslations('HomePage');
  const tCommon = useTranslations('Common');
  const tFooter = useTranslations('Footer');
  const locale = useLocale();
  const [depth, setDepth] = useState(0);
  const [showDepthTooltip, setShowDepthTooltip] = useState(false);
  const [scrollDepth, setScrollDepth] = useState(0);
  const [particlePositions] = useState(() =>
    Array.from({ length: 20 }, () => ({
      left: Math.random() * 100,
      top: Math.random() * 100,
      height: 20 + Math.random() * 60,
      duration: 3 + Math.random() * 4,
      delay: Math.random() * 2,
      rotation: Math.random() * 360
    }))
  );
  const [biolumPositions] = useState(() =>
    Array.from({ length: 15 }, () => ({
      left: Math.random() * 100,
      top: Math.random() * 100,
      duration: 2 + Math.random() * 3,
      delay: Math.random() * 2,
      size: 4 + Math.random() * 8
    }))
  );

  const titleRef = useRef(null);
  const titleTextRef = useRef(null);
  const subtitleRef = useRef(null);
  const valuePropRef = useRef(null);
  const image1Ref = useRef(null);
  const image2Ref = useRef(null);
  const image3Ref = useRef(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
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


    });
    return () => ctx.revert();
  }, []);

  // Calculate real depth based on scroll position
  useEffect(() => {
    const calculateDepth = () => {
      const scrollY = window.scrollY;
      const documentHeight = document.documentElement.scrollHeight - window.innerHeight;
      const scrollPercent = documentHeight > 0 ? Math.min(scrollY / documentHeight, 1) : 0;

      // Base depth from scroll (0-8000 fathoms) - more range for better visual effect
      const scrollDepthValue = Math.floor(scrollPercent * 8000);

      // Add small time-based component for subtle movement (0-500 fathoms)
      const timeDepth = Math.floor((Date.now() % 3600000) / 3600000 * 500);

      // Total depth calculation
      const totalDepth = scrollDepthValue + timeDepth;
      setDepth(totalDepth);
      setScrollDepth(scrollDepthValue);
    };

    calculateDepth();
    const handleScroll = () => {
      requestAnimationFrame(calculateDepth);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });

    const interval = setInterval(calculateDepth, 500);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      clearInterval(interval);
    };
  }, []);

  return (
    <main className="min-h-screen bg-transparent text-white relative overflow-hidden font-sans">
      {/* Noise overlay removed - file missing */}
      <FloatingHeader />

      {/* Generative Canvas Background */}
      <CanvasBackground scrollPercent={scrollDepth / 8000} />


      {/* Fixed Depth Counter - Always visible */}
      <div className="fixed top-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
        <div
          className="font-mono text-biolum-cyan text-sm md:text-base tracking-widest opacity-90 cursor-help relative inline-block px-4 py-2 bg-transparent backdrop-blur-md border border-biolum-cyan/30 rounded-lg pointer-events-auto"
          onMouseEnter={() => setShowDepthTooltip(true)}
          onMouseLeave={() => setShowDepthTooltip(false)}
        >
          CURRENT DEPTH: <span className="text-white font-bold text-lg">{depth.toLocaleString()}</span> FATHOMS
          {showDepthTooltip && (
            <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-4 py-2 bg-transparent border border-biolum-cyan/50 rounded-lg text-xs text-biolum-cyan whitespace-nowrap backdrop-blur-md z-50">
              Scroll: {scrollDepth.toLocaleString()} | Time: {(depth - scrollDepth).toLocaleString()}
            </div>
          )}
        </div>
      </div>

      {/* Hero Section */}
      <section className="flex flex-col items-center justify-center px-6 py-20 relative z-10">
        <div className="text-center max-w-6xl w-full relative z-10">

          <div ref={titleRef} className="will-change-transform">
            <h1
              ref={titleTextRef}
              className="text-6xl md:text-[9rem] lg:text-[11rem] font-bold tracking-tighter mb-8 text-white drop-shadow-[0_0_50px_rgba(0,217,255,0.4)] will-change-[transform,opacity,filter] bg-gradient-to-b from-white via-biolum-cyan/90 to-white bg-clip-text text-transparent"
              style={{ willChange: "transform, opacity, filter" }}
            >
              {t('title')}
            </h1>
            <p
              ref={subtitleRef}
              className="text-biolum-cyan text-xl md:text-3xl lg:text-4xl font-mono mb-8 max-w-4xl mx-auto tracking-widest uppercase text-glow leading-relaxed font-light"
            >
              {t('subtitle')}
            </p>
          </div>

        </div>
      </section>

      {/* Fathom System Section - Focus on founder token and system */}
      <section
        ref={valuePropRef}
        className="flex flex-col items-center px-6 py-12 relative z-10 bg-transparent"
      >
        <div className="max-w-6xl w-full">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold mb-6 font-space text-white">
              The <span className="text-biolum-cyan">Fathom</span> System
            </h2>
            <p className="text-xl text-gray-400 max-w-3xl mx-auto leading-relaxed">
              Autonomous agents that learn, adapt, and execute across multiple chains. Built by founders who code.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-16">
            <div className="glass-panel p-8 rounded-xl border-white/10 hover:border-biolum-cyan/30 transition-all duration-500">
              <h3 className="text-xl font-bold text-white mb-4 font-space">Multi-Agent Intelligence</h3>
              <p className="text-gray-400 text-sm leading-relaxed">
                Fathom and Abyss work together—one executes, one learns. They adapt to market conditions without hardcoded rules.
              </p>
            </div>

            <div className="glass-panel p-8 rounded-xl border-white/10 hover:border-biolum-cyan/30 transition-all duration-500">
              <h3 className="text-xl font-bold text-white mb-4 font-space">Cross-Chain Operations</h3>
              <p className="text-gray-400 text-sm leading-relaxed">
                Agents operate on Solana for copy trading and Base for token operations, creating a seamless multi-chain ecosystem.
              </p>
            </div>

            <div className="glass-panel p-8 rounded-xl border-white/10 hover:border-biolum-cyan/30 transition-all duration-500">
              <h3 className="text-xl font-bold text-white mb-4 font-space">Self-Improving Network</h3>
              <p className="text-gray-400 text-sm leading-relaxed">
                Agents learn optimal risk parameters from historical performance and community patterns, continuously evolving.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Hackathon Achievement Section */}
      <section className="min-h-screen flex flex-col items-center justify-center px-6 py-20 relative z-10 bg-transparent">
        <div className="max-w-6xl w-full">
          <div className="text-center mb-16">
            <div className="mb-4 font-mono text-biolum-cyan text-sm tracking-widest opacity-80 uppercase">
              Hackathon Build
            </div>
            <h2 className="text-4xl md:text-5xl font-bold mb-6 font-space text-white">
              From Concept to <span className="text-biolum-cyan">Production</span> in One Day
            </h2>
            <p className="text-xl text-gray-400 max-w-3xl mx-auto leading-relaxed">
              During the hackathon, we built an entire live coding platform—because that's what founders who code do.
            </p>
          </div>

          <div className="glass-panel p-12 rounded-xl border-biolum-cyan/30 mb-8">
            <h3 className="text-2xl font-bold text-biolum-cyan mb-6 font-space">What We're Capable Of</h3>
            <p className="text-gray-300 mb-6 leading-relaxed">
              During the hackathon, we built a complete multi-tenant live coding platform from scratch in one day.
              This demonstrates our ability to ship production systems quickly—not just features, but entire platforms with
              real infrastructure, deployment automation, and scalable architecture.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div className="space-y-3">
                <h4 className="text-lg font-bold text-white font-space">Technical Capabilities</h4>
                <div className="space-y-2 text-sm text-gray-400 font-mono">
                  <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> <span>Multi-tenant systems with isolated environments</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> <span>AI-powered code generation and real-time execution</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> <span>Smart contract development and deployment</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> <span>Dynamic server management and process orchestration</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> <span>Production deployment automation</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> <span>Full-stack development from architecture to deployment</span></div>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-lg font-bold text-white font-space">Who This Benefits</h4>
                <div className="space-y-2 text-sm text-gray-400 font-mono">
                  <div className="flex items-start gap-2"><span className="text-biolum-green">›</span> <span>Content creators who want to build while streaming</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-green">›</span> <span>Developers who need rapid prototyping tools</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-green">›</span> <span>Teams that need isolated development environments</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-green">›</span> <span>Projects launching tokens who need infrastructure</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-green">›</span> <span>Anyone who benefits from AI-assisted development</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-green">›</span> <span>Projects that need to ship fast without cutting corners</span></div>
                </div>
              </div>
            </div>

            <div className="mt-8 p-6 rounded-lg bg-biolum-cyan/5 border border-biolum-cyan/20">
              <p className="text-gray-300 font-mono text-sm leading-relaxed">
                We also built production-ready <Link href={`/${locale}/documentation/guide/staking`} className="text-biolum-cyan hover:text-cyan-400 underline transition-colors">staking contracts</Link> and <Link href={`/${locale}/documentation/guide/staking`} className="text-biolum-cyan hover:text-cyan-400 underline transition-colors">token faucets</Link> during the hackathon, packaging them for other projects.
                When you can ship infrastructure quickly, you help others get started—no big deal, just what developers do.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Star Wars Crawl Sections */}
      <section ref={image1Ref} className="min-h-screen relative z-10 bg-transparent">
        <StarWarsCrawl
          title="FATHOM"
          text={[
            "Fathom is an autonomous agent system for copy trading and prediction markets.",
            "The system uses multiple agents that learn from market data and community behavior rather than hardcoded rules.",
            "Agents operate across Solana and Base, managing risk, executing trades, and continuously improving their strategies.",
            "Token holders stake FATHOM to receive a share of agent trading profits and participate in governance.",
            "Revenue from agent operations flows back to stakers, while LP fees are automatically burned to reduce supply.",
            "This is a self-funding system where agent success directly benefits token holders."
          ]}
        />
      </section>

      <section ref={image3Ref} className="min-h-screen flex items-center justify-center px-6 py-20 relative z-10">
        <div className="max-w-6xl w-full">
          <div className="relative w-full h-auto">
            <Image src="/images/babylon-fathom-2.png" alt="Fathom Autonomous Agent" width={1200} height={800} className="w-full h-auto rounded-lg border border-white/10 shadow-2xl" priority={false} />
            <div className="absolute inset-0 bg-gradient-to-t from-transparent via-transparent to-transparent pointer-events-none rounded-lg" />
          </div>
        </div>
      </section>

      {/* Tokenomics Section - Moved lower */}
      <section className="min-h-screen flex flex-col items-center justify-center px-6 py-20 relative z-10 bg-transparent">
        <div className="max-w-6xl w-full">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-bold mb-6 font-space text-white">
              Token <span className="text-biolum-cyan">Economics</span>
            </h2>
            <p className="text-xl text-gray-400 max-w-3xl mx-auto leading-relaxed">
              The FATHOM token powers the entire ecosystem through staking, governance, and deflationary mechanics.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
            <div className="glass-panel p-8 rounded-xl border-white/10 hover:border-biolum-cyan/30 transition-all duration-500">
              <h3 className="text-2xl font-bold text-white mb-4 font-space">{t('rev_share_title')}</h3>
              <p className="text-gray-300 mb-4 leading-relaxed font-light" dangerouslySetInnerHTML={{ __html: t.raw('rev_share_desc') }} />
              <div className="space-y-2 text-sm text-gray-400 font-mono">
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('rev_share_1')}</div>
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('rev_share_2')}</div>
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('rev_share_3')}</div>
              </div>
            </div>

            <div className="glass-panel p-8 rounded-xl border-white/10 hover:border-biolum-cyan/30 transition-all duration-500">
              <h3 className="text-2xl font-bold text-white mb-4 font-space">{t('deflation_title')}</h3>
              <p className="text-gray-300 mb-4 leading-relaxed font-light" dangerouslySetInnerHTML={{ __html: t.raw('deflation_desc') }} />
              <div className="space-y-2 text-sm text-gray-400 font-mono">
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('deflation_1')}</div>
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('deflation_2')}</div>
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('deflation_3')}</div>
              </div>
            </div>

            <div className="glass-panel p-8 rounded-xl border-white/10 hover:border-biolum-cyan/30 transition-all duration-500">
              <h3 className="text-2xl font-bold text-white mb-4 font-space">{t('access_title')}</h3>
              <p className="text-gray-300 mb-4 leading-relaxed font-light" dangerouslySetInnerHTML={{ __html: t.raw('access_desc') }} />
              <div className="space-y-2 text-sm text-gray-400 font-mono">
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('access_1')}</div>
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('access_2')}</div>
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('access_3')}</div>
              </div>
            </div>

            <div className="glass-panel p-8 rounded-xl border-white/10 hover:border-biolum-cyan/30 transition-all duration-500">
              <h3 className="text-2xl font-bold text-white mb-4 font-space">{t('gov_title')}</h3>
              <p className="text-gray-300 mb-4 leading-relaxed font-light" dangerouslySetInnerHTML={{ __html: t.raw('gov_desc') }} />
              <div className="space-y-2 text-sm text-gray-400 font-mono">
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('gov_1')}</div>
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('gov_2')}</div>
                <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> {t('gov_3')}</div>
              </div>
            </div>
          </div>

          {/* Economic Model */}
          <div className="glass-panel p-12 rounded-xl text-center border-white/10 bg-transparent">
            <h3 className="text-3xl font-bold mb-8 font-space text-white">{t('value_accrues_title')}</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="p-4 border border-white/5 rounded-lg">
                <h4 className="text-xl font-bold text-biolum-cyan mb-2">{t('agent_revenue_title')}</h4>
                <p className="text-sm text-gray-400">{t('agent_revenue_desc')}</p>
              </div>
              <div className="p-4 border border-white/5 rounded-lg relative">
                <div className="absolute -left-4 top-1/2 -translate-y-1/2 hidden md:block text-white opacity-20">→</div>
                <h4 className="text-xl font-bold text-biolum-cyan mb-2">{t('revenue_shared_title')}</h4>
                <p className="text-sm text-gray-400">{t('revenue_shared_desc')}</p>
                <div className="absolute -right-4 top-1/2 -translate-y-1/2 hidden md:block text-white opacity-20">→</div>
              </div>
              <div className="p-4 border border-white/5 rounded-lg">
                <h4 className="text-xl font-bold text-biolum-cyan mb-2">{t('token_value_title')}</h4>
                <p className="text-sm text-gray-400">{t('token_value_desc')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Join the Collective Section */}
      <section className="min-h-screen flex flex-col items-center justify-center px-6 py-20 relative z-10 bg-transparent">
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

    </main>
  );
}
