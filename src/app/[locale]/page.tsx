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

  // Performance detection - reduce particles on low-end devices
  const particleCount = useMemo(() => {
    if (typeof window === 'undefined') return 75;
    // Detect low-end devices
    const isLowEnd = navigator.hardwareConcurrency <= 4 ||
                     (navigator as any).deviceMemory && (navigator as any).deviceMemory <= 4;
    return isLowEnd ? 50 : 75;
  }, []);

  // Pre-calculate color stops for performance
  const colorStops = useMemo(() => {
    const parseHex = (hex: string) => ({
      r: parseInt(hex.substring(1, 3), 16),
      g: parseInt(hex.substring(3, 5), 16),
      b: parseInt(hex.substring(5, 7), 16)
    });

    const interpolate = (c1: ReturnType<typeof parseHex>, c2: ReturnType<typeof parseHex>, factor: number) => {
      return `rgb(${Math.round(c1.r + factor * (c2.r - c1.r))}, ${Math.round(c1.g + factor * (c2.g - c1.g))}, ${Math.round(c1.b + factor * (c2.b - c1.b))})`;
    };

    return {
      depth: {
        c1: parseHex('#008080'),
        c2: parseHex('#004080'),
        c3: parseHex('#001a33'),
        c4: parseHex('#000814'),
        c5: parseHex('#000000')
      },
      bubble: {
        c1: parseHex('#b3fff0'),
        c2: parseHex('#00e5ff'),
        c3: parseHex('#3385ff'),
        c4: parseHex('#ffffff')
      },
      interpolate
    };
  }, []);

  const getDepthColors = (percent: number) => {
    const { depth, interpolate } = colorStops;
    if (percent < 0.2) return interpolate(depth.c1, depth.c2, percent / 0.2);
    if (percent < 0.5) return interpolate(depth.c2, depth.c3, (percent - 0.2) / 0.3);
    if (percent < 0.8) return interpolate(depth.c3, depth.c4, (percent - 0.5) / 0.3);
    return interpolate(depth.c4, depth.c5, (percent - 0.8) / 0.2);
  };

  const getBubbleColor = (percent: number) => {
    const { bubble, interpolate } = colorStops;
    if (percent < 0.3) return interpolate(bubble.c1, bubble.c2, percent / 0.3);
    if (percent < 0.7) return interpolate(bubble.c2, bubble.c3, (percent - 0.3) / 0.4);
    return interpolate(bubble.c3, bubble.c4, (percent - 0.7) / 0.3);
  };

  const particles = useMemo(() =>
    Array.from({ length: particleCount }, () => {
      const layer = Math.random();
      let sizeBase, speedYBase, parallax, blur;

      if (layer > 0.8) { // Foreground (Fast, Large, Blurry)
        sizeBase = Math.random() * 4 + 3;
        speedYBase = -(Math.random() * 0.8 + 0.5);
        parallax = 45;
        blur = 2;
      } else if (layer > 0.4) { // Midground
        sizeBase = Math.random() * 2 + 1;
        speedYBase = -(Math.random() * 0.4 + 0.3);
        parallax = 25;
        blur = 0.5;
      } else { // Background (Tiny, Slow, Sharp)
        sizeBase = Math.random() * 1 + 0.5;
        speedYBase = -(Math.random() * 0.2 + 0.1);
        parallax = 10;
        blur = 0;
      }

      return {
        baseX: Math.random() * 3000,
        baseY: Math.random() * 3000,
        size: sizeBase,
        speedY: speedYBase,
        wobbleSpeed: Math.random() * 0.01 + 0.005,
        wobbleAmount: Math.random() * 20 + 10,
        wobbleOffset: Math.random() * Math.PI * 2,
        pulseSpeed: Math.random() * 0.02 + 0.01,
        density: parallax,
        blur: blur
      };
    }), []);

  // Sunbeam positions - reduced complexity
  const sunbeams = useMemo(() =>
    Array.from({ length: 5 }, () => ({
      baseX: Math.random() * 3000,
      width: Math.random() * 150 + 150,
      swayOffset: Math.random() * Math.PI * 2,
      swaySpeed: Math.random() * 0.004 + 0.001,
      pulseOffset: Math.random() * Math.PI * 2,
      hueShift: Math.random() * 30 - 15,
      spread: (Math.random() - 0.5) * 400,
    })), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let frames = 0;
    let lastFrameTime = 0;
    const targetFPS = 60;
    const frameInterval = 1000 / targetFPS;
    let frameSkip = 0; // Frame skipping for performance

    // Debounced resize handler
    let resizeTimeout: NodeJS.Timeout;
    const resize = () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
      }, 150);
    };

    window.addEventListener('resize', resize, { passive: true });
    resize();

    const animate = (currentTime: number) => {
      // Frame skipping for performance - render every 2-3 frames on slower devices
      frameSkip++;
      const shouldSkip = frameSkip % 2 === 0 && navigator.hardwareConcurrency <= 4;

      if (!shouldSkip) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        frames++;

        const bgColor = getDepthColors(scrollPercent);

        // Draw background ocean gradient
        const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        gradient.addColorStop(0, '#000000');
        gradient.addColorStop(1, bgColor);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Draw Sunbeams - reduced complexity (3 lines instead of 5)
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        sunbeams.forEach((beam, i) => {
          const sway = Math.sin(frames * beam.swaySpeed + beam.swayOffset) * 100;
          const originWobble = Math.cos(frames * 0.005 + i) * 50;
          const pulse = Math.sin(frames * 0.01 + beam.pulseOffset) * 0.01 + 0.02;

          const posX = (beam.baseX + sway) % (canvas.width + 1000) - 500;
          const baseHue = 180 + (scrollPercent * 40);
          const shimmer = Math.sin(frames * 0.05 + i) * 10;

          ctx.strokeStyle = `hsla(${baseHue + beam.hueShift + shimmer}, 70%, 70%, ${pulse})`;

          // Reduced from 5 to 3 lines for better performance
          for (let j = 0; j < 3; j++) {
            ctx.lineWidth = beam.width * (0.4 + (j * 0.2));
            ctx.beginPath();
            ctx.moveTo(posX + originWobble, -200);
            ctx.lineTo(posX + beam.spread, canvas.height + 200);
            ctx.stroke();
          }
        });
        ctx.restore();

        // Draw particles - optimized batch rendering
        particles.forEach((p) => {
          // Upward Drift
          p.baseY += p.speedY;
          if (p.baseY < -100) p.baseY = canvas.height + 100;
          if (p.baseY > canvas.height + 100) p.baseY = -100;

          // Apply parallax based on scroll
          const scrollOffset = scrollPercent * 1500 * (p.density / 20);

          // Continuous Y coordinate with smooth wrapping
          let y = (p.baseY + scrollOffset) % canvas.height;
          if (y < 0) y += canvas.height;

          // Horizontal Wandering Logic
          const wobble = Math.sin(frames * p.wobbleSpeed + p.wobbleOffset) * p.wobbleAmount;
          const x = (p.baseX + wobble) % canvas.width;

          // Pulsing Logic
          const pulse = Math.sin(frames * p.pulseSpeed + p.wobbleOffset) * 0.2 + 0.8;

          // Optimized particle drawing - only draw visible particles
          const drawParticle = (yPos: number) => {
            // Skip if outside viewport with margin
            if (yPos < -50 || yPos > canvas.height + 50) return;

            const edgeDistance = 150;
            let edgeAlpha = 1;
            if (yPos < edgeDistance) edgeAlpha = yPos / edgeDistance;
            else if (yPos > canvas.height - edgeDistance) edgeAlpha = (canvas.height - yPos) / edgeDistance;

            if (edgeAlpha <= 0) return;

            ctx.save();
            if (p.blur > 0) ctx.filter = `blur(${p.blur}px)`;

            const baseHue = 180 + (scrollPercent * 40);
            ctx.fillStyle = `hsla(${baseHue + (p.density / 2)}, 60%, 80%, ${Math.max(0, (0.03 + (p.density / 60)) * edgeAlpha * pulse)})`;

            ctx.beginPath();
            ctx.arc(x, yPos, p.size * pulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          };

          drawParticle(y);
          // Only draw wrap-around if near edges
          if (y < 100) drawParticle(y + canvas.height);
          if (y > canvas.height - 100) drawParticle(y - canvas.height);
        });
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animate(0);
    return () => {
      window.removeEventListener('resize', resize);
      clearTimeout(resizeTimeout);
      cancelAnimationFrame(animationFrameId);
    };
  }, [particles, scrollPercent, sunbeams, colorStops]);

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

  // Calculate real depth based on scroll position - optimized single handler
  useEffect(() => {
    let rafId: number | null = null;
    let lastUpdate = 0;
    const throttleMs = 16; // ~60fps max update rate

    const calculateDepth = () => {
      const now = Date.now();
      if (now - lastUpdate < throttleMs) {
        rafId = requestAnimationFrame(calculateDepth);
        return;
      }
      lastUpdate = now;

      const scrollY = window.scrollY;
      const documentHeight = document.documentElement.scrollHeight - window.innerHeight;
      const scrollPercent = documentHeight > 0 ? Math.min(scrollY / documentHeight, 1) : 0;

      // Base depth from scroll (0-8000 fathoms)
      const scrollDepthValue = Math.floor(scrollPercent * 8000);

      // Add small time-based component for subtle movement (0-500 fathoms)
      const timeDepth = Math.floor((Date.now() % 3600000) / 3600000 * 500);

      // Total depth calculation
      const totalDepth = scrollDepthValue + timeDepth;
      setDepth(totalDepth);
      setScrollDepth(scrollDepthValue);

      rafId = null;
    };

    // Initial calculation
    calculateDepth();

    // Single scroll handler with RAF throttling
    const handleScroll = () => {
      if (rafId === null) {
        rafId = requestAnimationFrame(calculateDepth);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <main className="min-h-screen bg-transparent text-white relative overflow-hidden font-sans">
      <CanvasBackground scrollPercent={scrollDepth / 8000} />
      {/* Noise overlay removed - file missing */}
      <FloatingHeader />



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
              Autonomous agents that learn, adapt, and execute across multiple chains.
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
              What We're <span className="text-biolum-cyan">Capable Of</span>
            </h2>
            <p className="text-xl text-gray-400 max-w-3xl mx-auto leading-relaxed">
              During the hackathon, we built a live coding platform to test our infrastructure approach.
            </p>
          </div>

          <div className="glass-panel p-12 rounded-xl border-biolum-cyan/30 mb-8">
            <h3 className="text-2xl font-bold text-biolum-cyan mb-6 font-space">Hackathon Project</h3>
            <p className="text-gray-300 mb-6 leading-relaxed">
              We built a multi-tenant live coding platform during the hackathon. It includes infrastructure,
              deployment automation, and isolated environments for testing our approach to rapid development.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <div className="space-y-3">
                <h4 className="text-lg font-bold text-white font-space">Technical Capabilities</h4>
                <div className="space-y-2 text-sm text-gray-400 font-mono">
                  <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> <span>Multi-tenant systems with isolated environments</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> <span>AI-powered code generation and real-time execution</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> <span>Smart contract development and deployment</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> <span>Dynamic server management and process orchestration</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> <span>Deployment automation</span></div>
                  <div className="flex items-start gap-2"><span className="text-biolum-cyan">›</span> <span>Full-stack development workflows</span></div>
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
                  <div className="flex items-start gap-2"><span className="text-biolum-green">›</span> <span>Projects that need to move quickly</span></div>
                </div>
              </div>
            </div>

            <div className="mt-8 p-6 rounded-lg bg-biolum-cyan/5 border border-biolum-cyan/20">
              <p className="text-gray-300 font-mono text-sm leading-relaxed">
                We also built <Link href={`/${locale}/documentation/guide/staking`} className="text-biolum-cyan hover:text-sea-green-light underline transition-colors">staking contracts</Link> and <Link href={`/${locale}/documentation/guide/staking`} className="text-biolum-cyan hover:text-sea-green-light underline transition-colors">token faucets</Link> during the hackathon, packaging them for other projects.
                When you can build infrastructure quickly, it helps others get started.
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
