"use client";

import { useState } from "react";

interface CopyButtonProps {
    text: string;
    label?: string;
    className?: string;
    showAddress?: boolean;
    address?: string;
}

export default function CopyButton({
    text,
    label,
    className = "",
    showAddress = true,
    address
}: CopyButtonProps) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error("Failed to copy:", err);
        }
    };

    const displayText = address || text;
    const shortenedAddress = displayText.length > 20
        ? `${displayText.slice(0, 6)}...${displayText.slice(-4)}`
        : displayText;

    return (
        <button
            onClick={handleCopy}
            className={`inline-flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/20 hover:border-electric-blue/50 rounded-lg transition-all group ${className}`}
            title={`Click to copy: ${text}`}
        >
            {label && (
                <span className="text-sm font-mono text-gray-400">{label}:</span>
            )}
            {showAddress && (
                <span className="text-sm font-mono text-white select-all">
                    {shortenedAddress}
                </span>
            )}
            {copied ? (
                <svg
                    className="w-4 h-4 text-electric-blue"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M5 13l4 4L19 7"
                    />
                </svg>
            ) : (
                <svg
                    className="w-4 h-4 text-gray-400 group-hover:text-electric-blue transition-colors"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                >
                    <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                    />
                </svg>
            )}
        </button>
    );
}

