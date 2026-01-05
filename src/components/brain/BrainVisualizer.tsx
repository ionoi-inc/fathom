"use client";

import { useRef, useEffect } from "react";
import gsap from "gsap";

interface BrainVisualizerProps {
    isBurning: boolean;
}

export default function BrainVisualizer({ isBurning }: BrainVisualizerProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const coreRef = useRef<HTMLDivElement>(null);
    const pulseRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        // Idle animation
        const ctx = gsap.context(() => {
            gsap.to(coreRef.current, {
                scale: 1.1,
                duration: 2,
                repeat: -1,
                yoyo: true,
                ease: "sine.inOut",
            });

            gsap.to(pulseRef.current, {
                opacity: 0.5,
                scale: 1.5,
                duration: 2,
                repeat: -1,
                ease: "power1.out",
            });
        }, containerRef);

        return () => ctx.revert();
    }, []);

    useEffect(() => {
        if (isBurning) {
            gsap.to(coreRef.current, {
                boxShadow: "0 0 50px 20px rgba(255, 62, 0, 0.8)",
                backgroundColor: "#ff3e00",
                duration: 0.5,
            });
        } else {
            gsap.to(coreRef.current, {
                boxShadow: "0 0 30px 10px rgba(0, 243, 255, 0.3)",
                backgroundColor: "#00f3ff",
                duration: 1,
            });
        }
    }, [isBurning]);

    return (
        <div
            ref={containerRef}
            className="relative w-48 h-48 flex items-center justify-center"
        >
            {/* Pulse Effect */}
            <div
                ref={pulseRef}
                className="absolute w-24 h-24 rounded-full bg-electric-blue/20 blur-xl"
            />

            {/* Core Brain */}
            <div
                ref={coreRef}
                className="relative w-24 h-24 rounded-full bg-electric-blue shadow-[0_0_30px_10px_rgba(0,243,255,0.3)] z-10 flex items-center justify-center"
            >
                <span className="font-mono text-void-black font-bold text-[10px] tracking-widest">
                    AI-CORE
                </span>
            </div>

            {/* Orbital Rings (CSS only for perf) */}
            <div className="absolute w-36 h-36 border border-electric-blue/30 rounded-full animate-[spin_10s_linear_infinite]" />
            <div className="absolute w-44 h-44 border border-white/10 rounded-full animate-[spin_15s_linear_infinite_reverse]" />
        </div>
    );
}
