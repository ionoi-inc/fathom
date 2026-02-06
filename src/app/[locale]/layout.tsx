import { routing } from '@/i18n/routing';
import type { Metadata } from "next";
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { notFound } from 'next/navigation';
import "../globals.css";
// CRITICAL: Import RainbowKit CSS ONLY in website layout, never in miniapp layout
// This ensures RainbowKit styles are NOT bundled into miniapp routes
import '@rainbow-me/rainbowkit/styles.css';
import '@solana/wallet-adapter-react-ui/styles.css';

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://fathomtheabyss.xyz';

export const metadata: Metadata = {
  title: "Fathom | Autonomous AI Agent",
  description: "Autonomous AI trading agent with staking, token burns, and revenue sharing. Powered by advanced AI on Base.",
  keywords: ["trading", "crypto", "autonomous", "AI", "Base", "DeFi", "staking", "revenue sharing", "token burn"],
  authors: [{ name: "Fathom" }],
  creator: "Fathom",
  publisher: "Fathom",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "Fathom",
    title: "Fathom | Autonomous AI Agent",
    description: "Autonomous AI trading agent with staking, token burns, and revenue sharing. Powered by advanced AI on Base.",
    images: [
      {
        url: `${siteUrl}/og-image.png`,
        width: 1200,
        height: 1200,
        alt: "Fathom - Autonomous AI Agent",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Fathom | Autonomous AI Agent",
    description: "Autonomous AI trading agent with staking, token burns, and revenue sharing. Powered by advanced AI on Base.",
    images: [`${siteUrl}/og-image.png`],
    creator: "@fathomabyss",
    site: "@fathomabyss",
  },
  alternates: {
    canonical: siteUrl,
  },
  metadataBase: new URL(siteUrl),
  other: {
    // Base app verification meta tag (per Base docs: https://docs.base.org/mini-apps/core-concepts/notifications)
    // Renders as: <meta name="base:app_id" content="695c7cef94e9f41220e39a95" />
    'base:app_id': '695c7cef94e9f41220e39a95',
    // Virtual Protocol site verification
    'virtual-protocol-site-verification': '5a78fe0a00ddda265c4d2e5ac235d8a4',
  },
};

import ClientWalletProvider from '@/components/ClientWalletProvider';
import Footer from '@/components/layout/Footer';

export default async function RootLayout({
  children,
  params
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as any)) {
    notFound();
  }

  const messages = await getMessages();

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} font-sans antialiased text-white bg-gradient-to-b from-deep-ocean via-midnight-blue to-abyss-black min-h-screen selection:bg-biolum-cyan selection:text-deep-ocean overflow-x-hidden flex flex-col`}>
        <NextIntlClientProvider messages={messages}>
          <ClientWalletProvider>
            <div className="flex-1 flex flex-col relative z-10 w-full max-w-[1920px] mx-auto">
              {children}
            </div>
            <Footer />
          </ClientWalletProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
