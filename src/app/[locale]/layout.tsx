import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "../globals.css";
import { NextIntlClientProvider } from 'next-intl';
import dynamic from 'next/dynamic';
import { getMessages } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://fathom.ai';

export const metadata: Metadata = {
  title: "Fathom | Sister System",
  description: "Autonomous Launch Controller with dual-persona AI engine. Advanced trading system powered by The Architect and The Hunter.",
  keywords: ["trading", "crypto", "autonomous", "AI", "Solana", "DeFi", "trading bot", "algorithmic trading"],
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
    title: "Fathom | Autonomous Launch Controller",
    description: "Autonomous Launch Controller with dual-persona AI engine. Advanced trading system powered by The Architect and The Hunter.",
    images: [
      {
        url: `${siteUrl}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "Fathom - Autonomous Launch Controller",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Fathom | Autonomous Launch Controller",
    description: "Autonomous Launch Controller with dual-persona AI engine. Advanced trading system powered by The Architect and The Hunter.",
    images: [`${siteUrl}/og-image.png`],
    creator: "@fathom",
    site: "@fathom",
  },
  alternates: {
    canonical: siteUrl,
  },
  metadataBase: new URL(siteUrl),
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
      <body className="font-sans antialiased text-white bg-void-black selection:bg-electric-blue selection:text-void-black overflow-x-hidden flex flex-col min-h-screen">
        <NextIntlClientProvider messages={messages}>
          <ClientWalletProvider>
            <div className="flex-1 flex flex-col">
              {children}
            </div>
            <Footer />
          </ClientWalletProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
