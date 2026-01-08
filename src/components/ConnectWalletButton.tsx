"use client";

import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { useEffect, useState } from "react";

export default function ConnectWalletButton() {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) {
        return (
            <div className="z-50 relative">
                <div style={{
                    backgroundColor: '#050505',
                    border: '1px solid #333',
                    color: '#ededed',
                    fontFamily: 'var(--font-geist-mono)',
                    height: '48px',
                    width: '140px',
                    borderRadius: '4px'
                }} />
            </div>
        );
    }

    return (
        <div className="z-50 relative">
            <WalletMultiButton style={{
                backgroundColor: '#00D9FF',
                border: '1px solid #00D9FF',
                color: '#000000',
                fontFamily: 'var(--font-geist-mono)',
                fontWeight: 600
            }} />
        </div>
    );
}
