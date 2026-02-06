import type { Metadata } from "next";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://fathomtheabyss.xyz';

export const metadata: Metadata = {
  title: "Copy Trading | Fathom",
  description: "Copy trade with Fathom's autonomous agents. Follow The Architect and The Hunter's trading strategies in real-time.",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: `${siteUrl}/copy-trade`,
    siteName: "Fathom",
    title: "Copy Trading | Fathom",
    description: "Copy trade with Fathom's autonomous agents. Follow The Architect and The Hunter's trading strategies in real-time.",
    images: [
      {
        url: `${siteUrl}/images/animated-fathom.png`,
        width: 1200,
        height: 1200,
        alt: "Fathom Copy Trading - Follow Autonomous Agents",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Copy Trading | Fathom",
    description: "Copy trade with Fathom's autonomous agents. Follow The Architect and The Hunter's trading strategies in real-time.",
    images: [`${siteUrl}/images/animated-fathom.png`],
    creator: "@fathom",
    site: "@fathom",
  },
  alternates: {
    canonical: `${siteUrl}/copy-trade`,
  },
  metadataBase: new URL(siteUrl),
};

export default function CopyTradeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}

