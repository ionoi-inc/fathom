"use client";

import FloatingHeader from "@/components/layout/FloatingHeader";
import CopyButton from "@/components/ui/CopyButton";
import { BASE_EXPLORER_URL, FATHOM_TOKEN_ADDRESS } from "@/lib/constants";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
// Register ScrollTrigger plugin
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export default function LandingPage() {
  const t = useTranslations("HomePage");
  const titleRef = useRef<HTMLDivElement>(null);
  const titleTextRef = useRef<HTMLHeadingElement>(null);
  const subtitleRef = useRef<HTMLParagraphElement>(null);
  const buttonsRef = useRef<HTMLDivElement>(null);
  const image1Ref = useRef<HTMLDivElement>(null);
  const image2Ref = useRef<HTMLDivElement>(null);
  const image3Ref = useRef<HTMLDivElement>(null);
  const valuePropRef = useRef<HTMLDivElement>(null);
  const locale = useLocale();

  useEffect(() => {
    if (!titleRef.current || !titleTextRef.current) return;

    const ctx = gsap.context(() => {
      // Initial reveal animation - everything visible immediately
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
        )
        .fromTo(
          buttonsRef.current?.children || [],
          { opacity: 0, y: 20 },
          { opacity: 1, y: 0, duration: 0.8, stagger: 0.2 },
          "-=0.5"
        );

      // Scroll-triggered parallax & fade for hero
      gsap.to(titleTextRef.current, {
        y: -100,
        opacity: 0,
        filter: "blur(20px)",
        scrollTrigger: {
          trigger: titleRef.current,
          start: "top top",
          end: "+=600",
          scrub: 1,
        },
      });

      // Image 1: Design Philosophy - Fade in + slide up
      if (image1Ref.current) {
        gsap.fromTo(
          image1Ref.current,
          { opacity: 0, y: 50 },
          {
            opacity: 1,
            y: 0,
            duration: 1.5,
            ease: "power3.out",
            scrollTrigger: {
              trigger: image1Ref.current,
              start: "top 80%",
              end: "top 20%",
              scrub: 1,
            },
          }
        );
      }

      // Image 2: Current Status - Fade in + scale
      if (image2Ref.current) {
        gsap.fromTo(
          image2Ref.current,
          { opacity: 0, scale: 0.9 },
          {
            opacity: 1,
            scale: 1,
            duration: 1.5,
            ease: "power3.out",
            scrollTrigger: {
              trigger: image2Ref.current,
              start: "top 80%",
              end: "top 20%",
              scrub: 1,
            },
          }
        );
      }

      // Image 3: Additional Visual - Parallax effect
      if (image3Ref.current) {
        gsap.to(image3Ref.current, {
          y: -50,
          scrollTrigger: {
            trigger: image3Ref.current,
            start: "top bottom",
            end: "bottom top",
            scrub: 1,
          },
        });
        gsap.fromTo(
          image3Ref.current,
          { opacity: 0 },
          {
            opacity: 1,
            duration: 1,
            scrollTrigger: {
              trigger: image3Ref.current,
              start: "top 80%",
              scrub: 1,
            },
          }
        );
      }

      // Value Proposition Section - Stagger fade in
      if (valuePropRef.current) {
        const cards = valuePropRef.current.querySelectorAll('.value-card');
        gsap.fromTo(
          cards,
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            stagger: 0.15,
            ease: "power3.out",
            scrollTrigger: {
              trigger: valuePropRef.current,
              start: "top 75%",
              end: "top 25%",
              scrub: false,
            },
          }
        );
      }
    });

    return () => ctx.revert();
  }, []);

  return (
    <main className="min-h-screen bg-void-black text-white relative overflow-hidden font-sans">

      {/* Background Ambience */}
      <div className="fixed inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-void-black to-void-black -z-10" />
      <div className="fixed inset-0 bg-[url('/grid.svg')] opacity-10 bg-center -z-10" />

      {/* Floating Header */}
      <FloatingHeader />

      {/* Hero Section - Centered */}
      <section className="min-h-screen flex flex-col items-center justify-center px-6 py-20 relative z-10">
        <div className="text-center max-w-5xl w-full">
          <div ref={titleRef} className="will-change-transform">
            <h1
              ref={titleTextRef}
              className="text-6xl md:text-[9rem] font-bold tracking-tighter mb-8 text-transparent bg-clip-text bg-gradient-to-b from-white to-white/50 will-change-[transform,opacity,filter]"
              style={{ willChange: "transform, opacity, filter" }}
            >
              {t('title')}
            </h1>
            <p
              ref={subtitleRef}
              className="text-electric-blue text-lg md:text-2xl font-mono mb-16 max-w-3xl mx-auto tracking-widest uppercase glow-text"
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
              className="px-8 py-4 rounded-full bg-electric-blue hover:bg-blue-600 text-black font-bold text-lg transition-all hover:scale-105 shadow-[0_0_20px_rgba(0,243,255,0.4)] will-change-transform"
              style={{ willChange: "transform" }}
            >
              ENTER TERMINAL
            </Link>

            <Link
              href={`/${locale}/docs`}
              className="px-8 py-4 rounded-full border border-white/20 hover:bg-white/10 text-white font-mono text-sm transition-all will-change-transform"
              style={{ willChange: "transform" }}
            >
              READ PROTOCOLS
            </Link>
          </div>

          {/* Contract Address */}
          <div className="mt-8 flex flex-col items-center gap-3">
            <p className="text-sm text-gray-500 font-mono uppercase tracking-wider">
              Contract Address (Base)
            </p>
            <div className="flex items-center gap-3">
              <CopyButton
                text={FATHOM_TOKEN_ADDRESS}
                address={FATHOM_TOKEN_ADDRESS}
                showAddress={true}
                className="px-6 py-3 text-base"
              />
              <a
                href={`${BASE_EXPLORER_URL}/address/${FATHOM_TOKEN_ADDRESS}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/20 hover:border-electric-blue/50 rounded-lg transition-all group"
                title="View on Basescan"
              >
                <svg
                    className="w-5 h-5 text-gray-400 group-hover:text-electric-blue transition-colors"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                    />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* What You Get Section - Token Value Proposition */}
      <section
        ref={valuePropRef}
        className="min-h-screen flex flex-col items-center justify-center px-6 py-20 relative z-10"
      >
        <div className="max-w-6xl w-full">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-6xl font-bold mb-6 text-white" dangerouslySetInnerHTML={{ __html: t.raw('get_title') }} />
            <p className="text-xl text-gray-400 max-w-3xl mx-auto mb-4" dangerouslySetInnerHTML={{ __html: t.raw('get_desc_1') }} />
            <p className="text-lg text-gray-500 max-w-2xl mx-auto">
              {t('get_desc_2')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
            {/* Revenue Share */}
            <div className="value-card bg-gradient-to-br from-electric-blue/10 to-purple-500/10 border border-electric-blue/30 p-8 rounded-lg hover:border-electric-blue/50 transition-all">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-electric-blue/20 flex items-center justify-center">
                  <svg className="w-8 h-8 text-electric-blue" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-electric-blue">{t('rev_share_title')}</h3>
              </div>
              <p className="text-gray-300 mb-4 leading-relaxed" dangerouslySetInnerHTML={{ __html: t.raw('rev_share_desc') }} />
              <div className="space-y-2 text-sm text-gray-400">
                <div className="flex items-start gap-2">
                  <span className="text-electric-blue">→</span>
                  <span>{t('rev_share_1')}</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-electric-blue">→</span>
                  <span>{t('rev_share_2')}</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-electric-blue">→</span>
                  <span>{t('rev_share_3')}</span>
                </div>
              </div>
            </div>

            {/* Deflationary Supply */}
            <div className="value-card bg-gradient-to-br from-burn-orange/10 to-red-500/10 border border-burn-orange/30 p-8 rounded-lg hover:border-burn-orange/50 transition-all">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-burn-orange/20 flex items-center justify-center">
                  <svg className="w-8 h-8 text-burn-orange" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.879 16.121A3 3 0 1012.015 11L11 14H9c0 .768.293 1.536.879 2.121z" />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-burn-orange">{t('deflation_title')}</h3>
              </div>
              <p className="text-gray-300 mb-4 leading-relaxed" dangerouslySetInnerHTML={{ __html: t.raw('deflation_desc') }} />
              <div className="space-y-2 text-sm text-gray-400">
                <div className="flex items-start gap-2">
                  <span className="text-burn-orange">→</span>
                  <span>{t('deflation_1')}</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-burn-orange">→</span>
                  <span>{t('deflation_2')}</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-burn-orange">→</span>
                  <span>{t('deflation_3')}</span>
                </div>
              </div>
            </div>

            {/* Copy Trading Access */}
            <div className="value-card bg-gradient-to-br from-green-500/10 to-emerald-500/10 border border-green-500/30 p-8 rounded-lg hover:border-green-500/50 transition-all">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center">
                  <svg className="w-8 h-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-green-400">{t('access_title')}</h3>
              </div>
              <p className="text-gray-300 mb-4 leading-relaxed" dangerouslySetInnerHTML={{ __html: t.raw('access_desc') }} />
              <div className="space-y-2 text-sm text-gray-400">
                <div className="flex items-start gap-2">
                  <span className="text-green-400">→</span>
                  <span>{t('access_1')}</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-green-400">→</span>
                  <span>{t('access_2')}</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-green-400">→</span>
                  <span>{t('access_3')}</span>
                </div>
              </div>
            </div>

            {/* Governance Rights */}
            <div className="value-card bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-purple-500/30 p-8 rounded-lg hover:border-purple-500/50 transition-all">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-purple-500/20 flex items-center justify-center">
                  <svg className="w-8 h-8 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-purple-400">{t('gov_title')}</h3>
              </div>
              <p className="text-gray-300 mb-4 leading-relaxed" dangerouslySetInnerHTML={{ __html: t.raw('gov_desc') }} />
              <div className="space-y-2 text-sm text-gray-400">
                <div className="flex items-start gap-2">
                  <span className="text-purple-400">→</span>
                  <span>{t('gov_1')}</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-purple-400">→</span>
                  <span>{t('gov_2')}</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-purple-400">→</span>
                  <span>{t('gov_3')}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Economic Model Summary */}
          <div className="bg-void-black border border-white/10 p-8 rounded-lg mt-8">
            <h3 className="text-2xl font-bold text-white mb-6 text-center">{t('value_accrues_title')}</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
              <div>
                <div className="text-3xl font-bold text-electric-blue mb-2">1</div>
                <h4 className="text-lg font-semibold text-white mb-2">{t('agent_revenue_title')}</h4>
                <p className="text-sm text-gray-400">
                  {t('agent_revenue_desc')}
                </p>
              </div>
              <div>
                <div className="text-3xl font-bold text-burn-orange mb-2">2</div>
                <h4 className="text-lg font-semibold text-white mb-2">{t('revenue_shared_title')}</h4>
                <p className="text-sm text-gray-400">
                  {t('revenue_shared_desc')}
                </p>
              </div>
              <div>
                <div className="text-3xl font-bold text-green-400 mb-2">3</div>
                <h4 className="text-lg font-semibold text-white mb-2">{t('token_value_title')}</h4>
                <p className="text-sm text-gray-400">
                  {t('token_value_desc')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Image Section 1: Design Philosophy */}
      <section
        ref={image1Ref}
        className="min-h-screen flex items-center justify-center px-6 py-20 relative z-10"
      >
        <div className="max-w-6xl w-full">
          <div className="relative w-full h-auto">
            <Image
              src="/images/babylon-fathom-explainer-1.png"
              alt="Fathom Design Philosophy - Autonomy, Efficiency, Premium Feel"
              width={1200}
              height={800}
              className="w-full h-auto rounded-lg border border-white/10 shadow-2xl"
              priority={false}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-void-black via-transparent to-transparent pointer-events-none rounded-lg" />
          </div>
        </div>
      </section>

      {/* Image Section 2: Current Status & Differentiators */}
      <section
        ref={image2Ref}
        className="min-h-screen flex items-center justify-center px-6 py-20 relative z-10"
      >
        <div className="max-w-6xl w-full">
          <div className="relative w-full h-auto">
            <Image
              src="/images/babylon-fathom-explainer-2.png"
              alt="Fathom Current Status and Key Differentiators"
              width={1200}
              height={800}
              className="w-full h-auto rounded-lg border border-white/10 shadow-2xl"
              priority={false}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-void-black via-transparent to-transparent pointer-events-none rounded-lg" />
          </div>
        </div>
      </section>

      {/* Image Section 3: Additional Visual */}
      <section
        ref={image3Ref}
        className="min-h-screen flex items-center justify-center px-6 py-20 relative z-10"
      >
        <div className="max-w-6xl w-full">
          <div className="relative w-full h-auto">
            <Image
              src="/images/babylon-fathom-1.png"
              alt="Fathom Autonomous Agent"
              width={1200}
              height={800}
              className="w-full h-auto rounded-lg border border-white/10 shadow-2xl"
              priority={false}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-void-black via-transparent to-transparent pointer-events-none rounded-lg" />
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="min-h-screen flex flex-col items-center justify-center px-6 py-20 relative z-10">
        <div className="text-center max-w-4xl w-full">
          <h2 className="text-4xl md:text-6xl font-bold mb-8 text-white">
            Ready to <span className="text-electric-blue">Enter</span> Fathom?
          </h2>
          <p className="text-xl text-gray-400 mb-12 max-w-2xl mx-auto">
            The autonomous agent works for you. Join the collective intelligence.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Link
              href={`/${locale}/dashboard`}
              className="px-8 py-4 rounded-full bg-electric-blue hover:bg-blue-600 text-black font-bold text-lg transition-all hover:scale-105 shadow-[0_0_20px_rgba(0,243,255,0.4)]"
            >
              ENTER TERMINAL
            </Link>
            <Link
              href={`/${locale}/docs`}
              className="px-8 py-4 rounded-full border border-white/20 hover:bg-white/10 text-white font-mono text-sm transition-all"
            >
              READ PROTOCOLS
            </Link>
          </div>
        </div>
      </section>

    </main>
  );
}
