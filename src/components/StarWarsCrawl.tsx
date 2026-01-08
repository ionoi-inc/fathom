"use client";

import { useEffect, useRef } from "react";

interface StarWarsCrawlProps {
  title: string;
  text: string[];
  className?: string;
}

export default function StarWarsCrawl({ title, text, className = "" }: StarWarsCrawlProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const container = containerRef.current;
    const fade = container.querySelector('.fade') as HTMLElement;
    const crawl = container.querySelector('.crawl') as HTMLElement;

    // Reset animation
    if (crawl) {
      crawl.style.animation = 'none';
      setTimeout(() => {
        crawl.style.animation = '';
      }, 10);
    }
  }, [text]);

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-screen overflow-hidden perspective-1000 ${className}`}
      style={{
        perspective: '400px',
        background: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 100%)'
      }}
    >
      <div className="fade absolute top-0 left-0 w-full h-1/3 z-10 pointer-events-none"
        style={{
          background: 'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)'
        }}
      />

      <div
        className="crawl absolute left-1/2 top-0 w-4/5 max-w-2xl text-center text-biolum-cyan font-mono text-lg leading-relaxed"
        style={{
          transform: 'translateX(-50%)',
          animation: 'crawl 60s linear infinite',
          transformOrigin: '50% 100%'
        }}
      >
        <div className="mb-8">
          <h2 className="text-4xl font-bold mb-4 text-electric-blue tracking-wider">
            {title}
          </h2>
        </div>

        <div className="space-y-6">
          {text.map((paragraph, index) => (
            <p key={index} className="text-justify">
              {paragraph}
            </p>
          ))}
        </div>
      </div>

    </div>
  );
}

