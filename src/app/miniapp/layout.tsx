import type { Metadata } from "next";
import { JetBrains_Mono, Space_Grotesk } from "next/font/google";
import MiniAppProviders from '@/components/miniapp/MiniAppProviders';
// CRITICAL: Import globals.css but it contains RainbowKit overrides that won't affect miniapp
// since RainbowKit is never loaded in miniapp routes
import "../globals.css";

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
  title: "Fathom Mint | Mini App",
  description: "Mint your Fathom Collective NFT - An early adopter badge for the Fathom autonomous trading network",
  keywords: ["Fathom", "NFT", "mint", "Farcaster", "miniapp", "Base", "FATHOM"],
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
    url: `${siteUrl}/miniapp/mint`,
    siteName: "Fathom",
    title: "Fathom NFT Mint | Mini App",
    description: "Mint your Fathom Collective NFT - An early adopter badge for the Fathom autonomous trading network",
    images: [
      {
        url: `${siteUrl}/images/fathom-thinking-nft.png`,
        width: 1200,
        height: 1200,
        alt: "Fathom Thinking NFT",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Fathom NFT Mint | Mini App",
    description: "Mint your Fathom Collective NFT - An early adopter badge for the Fathom autonomous trading network",
    images: [`${siteUrl}/images/fathom-thinking-nft.png`],
    creator: "@fathom",
    site: "@fathom",
  },
  alternates: {
    canonical: `${siteUrl}/miniapp/mint`,
  },
  metadataBase: new URL(siteUrl),
  other: {
    'fc:miniapp': JSON.stringify({
      version: "1",
      imageUrl: `${siteUrl}/images/fathom-thinking-nft.png`,
      button: {
        title: "Mint NFT",
        action: {
          type: "launch_miniapp",
          name: "Fathom NFT Mint",
          url: `${siteUrl}/miniapp/mint`,
        },
      },
    }),
    // Base app verification meta tag (per Base docs: https://docs.base.org/mini-apps/core-concepts/notifications)
    // Renders as: <meta name="base:app_id" content="695c7cef94e9f41220e39a95" />
    'base:app_id': '695c7cef94e9f41220e39a95',
    // Virtual Protocol site verification
    'virtual-protocol-site-verification': '5a78fe0a00ddda265c4d2e5ac235d8a4',
  },
};

export default function MiniAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} font-sans antialiased text-white bg-void-black min-h-screen`}>
        <MiniAppProviders>
          {children}
        </MiniAppProviders>
      </body>
    </html>
  );
}

